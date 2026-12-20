import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { Readable } from "node:stream";

export interface PublicUrlTarget {
  url: URL;
  address: string;
  family: 4 | 6;
}

function inIpv4Range(address: string, network: string, prefix: number): boolean {
  const toNumber = (value: string) => value.split(".").reduce((total, part) => total * 256 + Number(part), 0);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((toNumber(address) >>> 0) & mask) === ((toNumber(network) >>> 0) & mask);
}

function ipv6Value(address: string): bigint {
  let value = address.toLowerCase().split("%")[0];
  const embeddedIpv4 = value.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (embeddedIpv4) {
    const octets = embeddedIpv4[1].split(".").map(Number);
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    value = value.slice(0, -embeddedIpv4[1].length) + high + ":" + low;
  }
  const halves = value.split("::");
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length > 1 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  const groups = halves.length > 1 ? [...left, ...Array(Math.max(0, missing)).fill("0"), ...right] : value.split(":");
  if (groups.length !== 8) throw new Error("Invalid IPv6 address.");
  return BigInt("0x" + groups.map((group) => group.padStart(4, "0")).join(""));
}

function inIpv6Range(address: string, network: string, prefix: number): boolean {
  const mask = ((BigInt(1) << BigInt(prefix)) - BigInt(1)) << BigInt(128 - prefix);
  return (ipv6Value(address) & mask) === (ipv6Value(network) & mask);
}

/** Returns true for non-public, special-use, private, loopback, and reserved IP ranges. */
export function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    const blocked: Array<[string, number]> = [
      ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
      ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24],
      ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
      ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
      ["224.0.0.0", 4], ["240.0.0.0", 4],
    ];
    return blocked.some(([network, prefix]) => inIpv4Range(address, network, prefix));
  }
  if (family === 6) {
    try {
      const globalUnicast = inIpv6Range(address, "2000::", 3);
      const blocked: Array<[string, number]> = [
        ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20],
      ];
      return !globalUnicast || blocked.some(([network, prefix]) => inIpv6Range(address, network, prefix));
    } catch {
      return true;
    }
  }
  return true;
}

export async function resolvePublicUrl(value: string): Promise<PublicUrlTarget> {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Only public HTTP or HTTPS URLs are supported.");
  }
  if (url.port && !["80", "443"].includes(url.port)) {
    throw new Error("Non-standard ports are not supported.");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "metadata.google.internal") {
    throw new Error("Private network addresses are not supported.");
  }
  const literalFamily = isIP(host);
  const addresses = literalFamily
    ? [{ address: host, family: literalFamily }]
    : await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new Error("The URL must resolve only to public internet addresses.");
  }
  const selected = addresses[0];
  return { url, address: selected.address, family: selected.family as 4 | 6 };
}

/**
 * Connects to the exact IP address validated by resolvePublicUrl while retaining
 * the original Host header and TLS SNI/certificate hostname. This prevents a
 * second DNS lookup from rebinding the hostname to a private address.
 */
export async function requestPinnedPublicUrl(target: PublicUrlTarget): Promise<Response> {
  return new Promise((resolve, reject) => {
    const { url, address, family } = target;
    const secure = url.protocol === "https:";
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const options = {
      protocol: url.protocol,
      hostname: address,
      family,
      port: url.port ? Number(url.port) : secure ? 443 : 80,
      path: `${url.pathname}${url.search}`,
      method: "GET" as const,
      headers: {
        Host: url.host,
        "User-Agent": "OmniVid-MasterPlayer/1.0",
        Accept: "text/html,video/*,application/vnd.apple.mpegurl,application/dash+xml;q=0.9,*/*;q=0.5",
      },
      timeout: 12_000,
      maxHeaderSize: 16 * 1024,
    };
    const onResponse = (incoming: import("node:http").IncomingMessage) => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (typeof value === "string") headers.set(name, value);
        else if (Array.isArray(value)) for (const entry of value) headers.append(name, entry);
      }
      resolve(new Response(Readable.toWeb(incoming) as ReadableStream, {
        status: incoming.statusCode ?? 502,
        headers,
      }));
    };
    const request = secure
      ? httpsRequest({ ...options, ...(isIP(hostname) === 0 ? { servername: hostname } : {}) }, onResponse)
      : httpRequest(options, onResponse);
    request.on("timeout", () => request.destroy(new Error("The website request timed out.")));
    request.on("error", reject);
    request.end();
  });
}
