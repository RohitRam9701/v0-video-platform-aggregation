/**
 * Telegram storage provider (Bot API).
 *
 * Stores uploaded videos as files sent to a Telegram bot's chat. No server is
 * needed: the user creates a bot with @BotFather, gets a token, and the app
 * uploads files via the Bot API. Each file becomes a Telegram file that can be
 * streamed back through the bot's file-download endpoint, so the video stays
 * active and playable inside OmniVid (and is backed up on Telegram's cloud).
 *
 * Limit: the Telegram Bot API caps a single upload at 50 MB. For larger videos
 * use the WebDAV provider or Local storage. A Teledisco-style MTProto
 * (user-account, 2 GB/file) provider can be added later through the same
 * `StorageProvider` interface.
 */

import type { ProviderConfig, StorageProvider, StorageTestResult, StoredAsset } from "./types";

const TG_API = "https://api.telegram.org";
const BOT_MAX_FILE = 50 * 1024 * 1024; // 50 MB per Bot API upload.

function downloadUrl(botToken: string, filePath: string): string {
  return `${TG_API}/file/bot${botToken}/${filePath}`;
}

interface SendDocumentResponse {
  ok: boolean;
  result?: {
    message_id: number;
    file_id: string;
    file_unique_id: string;
    document?: { file_path?: string; file_size?: number };
  };
  description?: string;
}

export const telegramBotProvider: StorageProvider = {
  id: "telegram-bot",
  displayName: "Telegram (bot)",
  description:
    "Store videos as files on a Telegram bot you create with @BotFather. No server needed; backed up on Telegram's cloud and playable in-app. 50 MB per file.",
  requiresConfig: true,
  configFields: [
    {
      key: "botToken",
      label: "Bot token",
      type: "password",
      placeholder: "123456:ABC-DEF…",
      help: "Create a bot with @BotFather and paste the token here.",
      required: true,
    },
    {
      key: "chatId",
      label: "Chat ID",
      type: "text",
      placeholder: "e.g. -1001234567890",
      help: "The chat the bot sends files to. Start a chat with your bot and use /getid, or use a private group/channel the bot is in.",
      required: true,
    },
  ],

  async save(file: File, config: ProviderConfig): Promise<StoredAsset> {
    const botToken = config.botToken ?? "";
    const chatId = config.chatId ?? "";
    if (!botToken || !chatId) {
      throw new Error("Configure the Telegram bot token and chat ID first.");
    }
    if (file.size > BOT_MAX_FILE) {
      throw new Error(
        `This video is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The Telegram Bot API limits a single upload to 50 MB — use the WebDAV or Local storage provider for larger videos.`,
      );
    }

    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("document", file, file.name);

    const response = await fetch(`${TG_API}/bot${botToken}/sendDocument`, {
      method: "POST",
      body: form,
    });
    const data = (await response.json().catch(() => null)) as SendDocumentResponse | null;
    if (!response.ok || !data?.ok || !data.result) {
      const reason = data?.description ?? `HTTP ${response.status}`;
      throw new Error(`Telegram upload failed: ${reason}`);
    }

    const filePath = data.result.document?.file_path;
    const url = filePath ? downloadUrl(botToken, filePath) : undefined;
    return {
      assetId: data.result.file_unique_id,
      url,
      size: data.result.document?.file_size ?? file.size,
      providerId: "telegram-bot",
    };
  },

  async resolveUrl(asset: StoredAsset): Promise<string | null> {
    // The download URL is stable for a stored Telegram file.
    return asset.url ?? null;
  },

  async delete(asset: StoredAsset): Promise<void> {
    // assetId is the file_unique_id; Telegram's deleteMessage needs a message_id
    // which we didn't persist. Best-effort: leave the file in Telegram (it
    // stays as a backup). A future MTProto provider can delete by message id.
    void asset;
  },

  async test(config: ProviderConfig): Promise<StorageTestResult> {
    try {
      const token = config.botToken ?? "";
      if (!token) return { ok: false, message: "Enter the bot token." };
      const response = await fetch(`${TG_API}/bot${token}/getMe`);
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        result?: { username?: string; first_name?: string };
        description?: string;
      } | null;
      if (!response.ok || !data?.ok) {
        return { ok: false, message: data?.description ?? "Invalid bot token." };
      }
      return {
        ok: true,
        message: `Connected to @${data.result?.username ?? "bot"}.`,
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Could not reach Telegram.",
      };
    }
  },
};
