/**
 * Telegram storage provider (MTProto, user-account) — the Teledisco approach.
 *
 * Like the Xerife TeleDisco app (github.com/XerifeTech-code/xerife-teledisco),
 * this logs into the user's OWN Telegram account (QR code or phone, using an
 * apiId/apiHash from my.telegram.org) and stores each uploaded video as a
 * document message in a private channel. That gives the real Telegram storage
 * deal:
 *   - effectively unlimited TOTAL storage (your own account, no hard cap), and
 *   - 2 GB PER FILE (vs the 50 MB Bot-API limit).
 *
 * Teledisco shows "1 PB" because it mounts Telegram as a drive and reports a
 * fake total so the OS shows it as "infinite" — the underlying storage is the
 * same: your Telegram account's unlimited total + 2 GB/file.
 *
 * GramJS (`telegram`) runs in the browser (it polyfills fs/buffer and uses
 * websocket), and its `fileToBuffer` accepts a browser `File` directly, so
 * uploads/downloads work client-side. The heavy `telegram` module is
 * dynamically imported so it only loads when this provider is used.
 */

import type { ProviderConfig, StorageProvider, StorageTestResult, StoredAsset } from "./types";

const CHANNEL_TITLE = "OmniVid Storage";
const CHANNEL_MARK = "#omnvid-storage-v1";
const CHUNK = 1024 * 1024; // 1 MiB per upload.GetFile request.
const CHANNEL_STORE_KEY = "omnvid.storage.telegram-mtproto.channel";

/* eslint-disable @typescript-eslint/no-explicit-any */

/* ----------------------------- client cache --------------------------------- */

interface CachedClient {
  session: string;
  client: any;
}
let cached: CachedClient | null = null;

async function loadGram(): Promise<any> {
  return import("telegram");
}

async function getClient(config: ProviderConfig): Promise<any> {
  const session = config.session ?? "";
  if (!session) throw new Error("Log in to Telegram first (QR or phone).");
  if (cached && cached.session === session) {
    if (!cached.client.isConnected()) await cached.client.connect();
    return cached.client;
  }
  const gram = await loadGram();
  const client = new gram.TelegramClient(
    new gram.StringSession(session),
    Number(config.apiId),
    config.apiHash,
    {
      connectionRetries: 10,
      autoReconnect: true,
      deviceModel: "OmniVid",
      appVersion: "1.0.0",
      systemVersion: "Web",
    },
  );
  await client.connect();
  cached = { session, client };
  return client;
}

/** Disconnect/clear the cached client (e.g. on logout). */
export async function clearMtprotoClient(): Promise<void> {
  if (cached) {
    try {
      await cached.client.disconnect();
    } catch {
      // ignore
    }
    cached = null;
  }
}

/* ----------------------------- base64url ----------------------------------- */

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function channelRef(): { id: string; hash: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CHANNEL_STORE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { id: string; hash: string };
  } catch {
    return null;
  }
}

function saveChannelRef(ref: { id: string; hash: string }): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CHANNEL_STORE_KEY, JSON.stringify(ref));
}

/* ------------------------------- channel ---------------------------------- */

async function ensureChannel(client: any, gram: any): Promise<{ id: string; hash: string }> {
  const bigInt = (await import("big-integer")).default;
  const saved = channelRef();
  if (saved?.id && saved.hash) {
    try {
      await client.invoke(
        new gram.Api.channels.GetChannels({
          id: [new gram.Api.InputChannel({ channelId: bigInt(saved.id), accessHash: bigInt(saved.hash) })],
        }),
      );
      return saved;
    } catch {
      // saved channel invalid — fall through to search/create
    }
  }
  // Search dialogs for an existing channel created by this app.
  for await (const dialog of client.iterDialogs({ limit: 500 })) {
    const entity = dialog.entity;
    if (entity instanceof gram.Api.Channel && entity.creator && entity.title === CHANNEL_TITLE) {
      try {
        const full = await client.invoke(new gram.Api.channels.GetFullChannel({ channel: entity }));
        if ((full.fullChat?.about ?? "").includes(CHANNEL_MARK)) {
          const ref = { id: entity.id.toString(), hash: entity.accessHash.toString() };
          saveChannelRef(ref);
          return ref;
        }
      } catch {
        // keep searching
      }
    }
  }
  // Create a new private channel.
  const res = await client.invoke(
    new gram.Api.channels.CreateChannel({
      title: CHANNEL_TITLE,
      about: `OmniVid video storage. Do not delete messages here. ${CHANNEL_MARK}`,
      broadcast: true,
    }),
  );
  const channel = res.chats.find((c: any) => c instanceof gram.Api.Channel);
  if (!channel) throw new Error("Could not create the Telegram storage channel.");
  const ref = { id: channel.id.toString(), hash: channel.accessHash.toString() };
  saveChannelRef(ref);
  return ref;
}

/* ------------------------------- provider --------------------------------- */

function parseAssetId(assetId: string): { channelId: string; msgId: number } {
  const sep = assetId.lastIndexOf(":");
  if (sep === -1) throw new Error("Invalid asset id.");
  return { channelId: assetId.slice(0, sep), msgId: Number(assetId.slice(sep + 1)) };
}

export const telegramMtprotoProvider: StorageProvider = {
  id: "telegram-mtproto",
  displayName: "Telegram (your account)",
  description:
    "Log into your own Telegram account and store videos in a private channel — the Teledisco approach. Effectively unlimited total storage, 2 GB per file. Needs an apiId/apiHash from my.telegram.org.",
  requiresConfig: true,
  configFields: [
    {
      key: "apiId",
      label: "API ID",
      type: "text",
      placeholder: "e.g. 1234567",
      help: "From https://my.telegram.org → Tools → API development tools.",
      required: true,
    },
    {
      key: "apiHash",
      label: "API HASH",
      type: "password",
      placeholder: "e.g. abcdef…",
      help: "From the same my.telegram.org page.",
      required: true,
    },
    {
      key: "session",
      label: "Session (auto after login)",
      type: "password",
      help: "Saved automatically when you log in via QR code or phone.",
    },
  ],

  async save(file: File, config: ProviderConfig): Promise<StoredAsset> {
    const gram = await loadGram();
    const bigIntMod = await import("big-integer");
    const bigInt = bigIntMod.default;
    const client = await getClient(config);
    const channel = await ensureChannel(client, gram);
    const peer = new gram.Api.InputPeerChannel({
      channelId: bigInt(channel.id),
      accessHash: bigInt(channel.hash),
    });
    const msg = await client.sendFile(peer, {
      file,
      caption: file.name.slice(0, 1000),
      forceDocument: true,
      workers: 4,
    });
    const assetId = `${channel.id}:${msg.id}`;
    return { assetId, url: undefined, size: file.size, providerId: "telegram-mtproto" };
  },

  async resolveUrl(asset: StoredAsset, config: ProviderConfig): Promise<string | null> {
    const gram = await loadGram();
    const bigIntMod = await import("big-integer");
    const bigInt = bigIntMod.default;
    const client = await getClient(config);
    const { channelId, msgId } = parseAssetId(asset.assetId);
    const peer = new gram.Api.InputPeerChannel({
      channelId: bigInt(channelId),
      accessHash: bigInt(channelRef()?.hash ?? "0"),
    });
    const [msg] = await client.getMessages(peer, { ids: [msgId] });
    const doc = msg?.media?.document;
    if (!doc) throw new Error("Message not found on Telegram (was it deleted?).");

    const loc = new gram.Api.InputDocumentFileLocation({
      id: bigInt(doc.id.toString()),
      accessHash: bigInt(doc.accessHash.toString()),
      fileReference: doc.fileReference,
      thumbSize: "",
    });
    const size = Number(doc.size.toString());
    const sender = await client.getSender(client.session.dcId);

    const parts: Uint8Array[] = [];
    let offset = 0;
    while (offset < size) {
      const r = await client.invokeWithSender(
        new gram.Api.upload.GetFile({
          location: loc,
          offset: bigInt(offset),
          limit: CHUNK,
          precise: false,
          cdnSupported: false,
        }),
        sender,
      );
      const bytes = new Uint8Array(r.bytes);
      if (bytes.length === 0) break;
      parts.push(bytes);
      offset += bytes.length;
    }
    const blob = new Blob(parts, { type: fileTypeOf(asset) });
    return URL.createObjectURL(blob);
  },

  async delete(asset: StoredAsset, config: ProviderConfig): Promise<void> {
    const gram = await loadGram();
    const bigIntMod = await import("big-integer");
    const bigInt = bigIntMod.default;
    const client = await getClient(config);
    const { channelId, msgId } = parseAssetId(asset.assetId);
    const ref = channelRef();
    await client.invoke(
      new gram.Api.channels.DeleteMessages({
        channel: new gram.Api.InputChannel({
          channelId: bigInt(channelId),
          accessHash: bigInt(ref?.hash ?? "0"),
        }),
        id: [msgId],
      }),
    );
  },

  async test(config: ProviderConfig): Promise<StorageTestResult> {
    try {
      if (!config.session) {
        return { ok: false, message: "Log in to Telegram first (QR code or phone)." };
      }
      if (!config.apiId || !config.apiHash) {
        return { ok: false, message: "Enter the API ID and API HASH from my.telegram.org." };
      }
      const client = await getClient(config);
      const me = await client.getMe();
      return { ok: true, message: `Connected as ${me?.firstName ?? "you"}.` };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Could not connect to Telegram.",
      };
    }
  },
};

function fileTypeOf(asset: StoredAsset): string {
  // We don't store the mime on the asset; default to mp4 (videos).
  return asset.url?.endsWith(".webm") ? "video/webm" : "video/mp4";
}

/* ------------------------------- login ----------------------------------- */

export interface QrLoginController {
  cancelled: boolean;
  wake: (() => void) | null;
}

export interface QrLoginResult {
  session: string;
  needPassword?: boolean;
}

/**
 * QR-code login (the same flow as Teledisco / Telegram Desktop). Calls
 * `onQr(url, expiresMs)` with a `tg://login?token=…` URL the user scans in
 * their Telegram app. Returns the saved session string.
 */
export async function loginWithQr(
  apiId: string,
  apiHash: string,
  onQr: (url: string, expiresMs: number) => void,
  controller: QrLoginController,
): Promise<QrLoginResult> {
  const gram = await loadGram();
  const client = new gram.TelegramClient(
    new gram.StringSession(""),
    Number(apiId),
    apiHash,
    { deviceModel: "OmniVid", appVersion: "1.0.0", systemVersion: "Web" },
  );
  await client.connect();

  const creds = { apiId: Number(apiId), apiHash };
  let scanned = false;
  const handler = (u: any) => {
    if (u instanceof gram.Api.UpdateLoginToken) {
      scanned = true;
      if (controller.wake) controller.wake();
    }
  };
  client.addEventHandler(handler);

  const exportToken = () =>
    client.invoke(new gram.Api.auth.ExportLoginToken({ apiId: creds.apiId, apiHash: creds.apiHash, exceptIds: [] }));

  const treat = async (r: any): Promise<{ done: boolean; token?: any }> => {
    if (r instanceof gram.Api.auth.LoginTokenMigrateTo) {
      await client._switchDC(r.dcId);
      r = await client.invoke(new gram.Api.auth.ImportLoginToken({ token: r.token }));
    }
    if (r instanceof gram.Api.auth.LoginTokenSuccess) return { done: true };
    return { done: false, token: r };
  };

  try {
    while (!controller.cancelled) {
      let r: any;
      try {
        r = await exportToken();
      } catch (e: any) {
        if (e?.errorMessage === "SESSION_PASSWORD_NEEDED") return { session: "", needPassword: true };
        throw e;
      }
      const t = await treat(r);
      if (t.done) return { session: client.session.save() };
      const tok = t.token;
      const url = "tg://login?token=" + toBase64Url(new Uint8Array(tok.token));
      onQr(url, tok.expires * 1000);
      const ms = Math.max(5000, Math.min(tok.expires * 1000 - Date.now() - 2000, 30000));
      await new Promise<void>((res) => {
        controller.wake = res;
        setTimeout(res, ms);
      });
      controller.wake = null;
      if (scanned) {
        scanned = false;
        try {
          const t2 = await treat(await exportToken());
          if (t2.done) return { session: client.session.save() };
        } catch (e: any) {
          if (e?.errorMessage === "SESSION_PASSWORD_NEEDED") return { session: "", needPassword: true };
          throw e;
        }
      }
    }
    throw Object.assign(new Error("QR login cancelled"), { cancelled: true });
  } finally {
    client.removeEventHandler(handler);
  }
}

export interface PhoneLoginResult {
  session: string;
  needPassword?: boolean;
}

/**
 * Phone-code login. `onSendCode(phone)` returns the phone; `onSubmitCode(code)`
 * returns the code; `onSubmitPassword(password)` returns the 2FA password if
 * needed. Returns the saved session string.
 */
export async function loginWithPhone(
  apiId: string,
  apiHash: string,
  onSendCode: (phone: string) => Promise<string>,
  onSubmitCode: (code: string) => Promise<string>,
  onSubmitPassword: (password: string) => Promise<string>,
): Promise<PhoneLoginResult> {
  const gram = await loadGram();
  const client = new gram.TelegramClient(
    new gram.StringSession(""),
    Number(apiId),
    apiHash,
    { deviceModel: "OmniVid", appVersion: "1.0.0", systemVersion: "Web" },
  );
  await client.connect();

  const phone = await onSendCode("");
  const sent = await client.sendCode({ apiId: Number(apiId), apiHash }, phone);
  const code = await onSubmitCode("");
  try {
    await client.invoke(
      new gram.Api.auth.SignIn({
        phoneNumber: phone,
        phoneCodeHash: sent.phoneCodeHash,
        phoneCode: code,
      }),
    );
  } catch (e: any) {
    if (e?.errorMessage === "SESSION_PASSWORD_NEEDED") {
      const pwd = await onSubmitPassword("");
      const { computeCheck } = await import("telegram/Password");
      const accountPassword = await client.invoke(new gram.Api.account.GetPassword());
      const srp = computeCheck(accountPassword, pwd);
      await client.invoke(new gram.Api.auth.CheckPassword({ password: srp }));
    } else {
      throw e;
    }
  }
  return { session: client.session.save() };
}
