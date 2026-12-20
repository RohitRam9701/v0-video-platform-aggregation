import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateAddress } from "../lib/master-player-security.ts";

test("blocks private and special-use IPv4 destinations", () => {
  for (const address of [
    "0.0.0.1", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254",
    "172.16.0.1", "192.0.0.8", "192.0.2.1", "192.88.99.1", "192.168.1.1",
    "198.18.0.1", "198.51.100.1", "203.0.113.1", "224.0.0.1", "240.0.0.1",
  ]) assert.equal(isPrivateAddress(address), true, address);
  for (const address of ["1.1.1.1", "8.8.8.8", "142.250.72.14"]) {
    assert.equal(isPrivateAddress(address), false, address);
  }
});

test("blocks non-global and special-use IPv6 destinations", () => {
  for (const address of [
    "::", "::1", "::ffff:127.0.0.1", "fc00::1", "fd00::1", "fe80::1",
    "ff02::1", "2001:db8::1", "2001::1", "2002::1", "3fff::1",
  ]) assert.equal(isPrivateAddress(address), true, address);
  for (const address of ["2001:4860:4860::8888", "2606:4700:4700::1111"]) {
    assert.equal(isPrivateAddress(address), false, address);
  }
});

test("rejects malformed IP address strings", () => {
  assert.equal(isPrivateAddress("not-an-ip"), true);
});
