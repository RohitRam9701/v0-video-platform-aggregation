import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Engine = "deepl" | "google" | "microsoft";
interface Body {
  engine?: Engine;
  apiKey?: string;
  region?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  texts?: string[];
}

const LANG: Record<string, { deepl: string; google: string; microsoft: string }> = {
  "English": { deepl: "EN", google: "en", microsoft: "en" },
  "Hindi": { deepl: "HI", google: "hi", microsoft: "hi" },
  "Bengali": { deepl: "BN", google: "bn", microsoft: "bn" },
  "Urdu": { deepl: "UR", google: "ur", microsoft: "ur" },
  "Spanish": { deepl: "ES", google: "es", microsoft: "es" },
  "French": { deepl: "FR", google: "fr", microsoft: "fr" },
  "German": { deepl: "DE", google: "de", microsoft: "de" },
  "Arabic": { deepl: "AR", google: "ar", microsoft: "ar" },
  "Chinese (Simplified)": { deepl: "ZH", google: "zh-CN", microsoft: "zh-Hans" },
  "Japanese": { deepl: "JA", google: "ja", microsoft: "ja" },
  "Korean": { deepl: "KO", google: "ko", microsoft: "ko" },
  "Tamil": { deepl: "TA", google: "ta", microsoft: "ta" },
  "Telugu": { deepl: "TE", google: "te", microsoft: "te" },
  "Marathi": { deepl: "MR", google: "mr", microsoft: "mr" },
  "Gujarati": { deepl: "GU", google: "gu", microsoft: "gu" },
  "Punjabi": { deepl: "PA", google: "pa", microsoft: "pa" },
};

function lang(name: string, engine: Engine): string {
  const entry = LANG[name];
  if (!entry) throw new Error(`Language "${name}" is not configured for this translation engine.`);
  return entry[engine];
}

async function providerError(response: Response, provider: string): Promise<never> {
  const data = await response.json().catch(() => ({})) as { error?: { message?: string }; message?: string };
  const message = data.error?.message || data.message || `${provider} request failed (${response.status}).`;
  throw new Error(message.slice(0, 500));
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Body;
    const engine = body.engine;
    const apiKey = (body.apiKey ?? "").trim();
    const sourceLanguage = (body.sourceLanguage ?? "Auto-detect").trim();
    const targetLanguage = (body.targetLanguage ?? "").trim();
    const texts = body.texts;
    if (!engine || !["deepl", "google", "microsoft"].includes(engine)) {
      return NextResponse.json({ error: "Choose DeepL, Google Cloud Translation, or Microsoft Translator." }, { status: 400 });
    }
    if (!apiKey) return NextResponse.json({ error: `Add your ${engine === "deepl" ? "DeepL" : engine === "google" ? "Google Cloud Translation" : "Microsoft Translator"} API key in Transcript settings.` }, { status: 400 });
    if (!targetLanguage || !Array.isArray(texts) || texts.length < 1 || texts.length > 10 ||
        texts.some(t => typeof t !== "string" || !t.trim() || t.length > 5000) ||
        texts.reduce((sum, t) => sum + t.length, 0) > 20000) {
      return NextResponse.json({ error: "Send 1 to 10 subtitle lines with a maximum combined length of 20,000 characters." }, { status: 400 });
    }
    const target = engine === "deepl" && targetLanguage === "English" ? "EN-US" : lang(targetLanguage, engine);
    const source = sourceLanguage === "Auto-detect" ? undefined : lang(sourceLanguage, engine);
    let translated: string[];

    if (engine === "deepl") {
      const host = apiKey.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
      const response = await fetch(host + "/v2/translate", {
        method: "POST",
        headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: texts,
          target_lang: target,
          ...(source ? { source_lang: source } : {}),
          model_type: "quality_optimized",
          context: "These are consecutive subtitles from a video. Translate naturally and faithfully, preserve speaker intent, names and terminology, and keep each subtitle concise. Do not add explanations.",
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) await providerError(response, "DeepL");
      const data = await response.json() as { translations?: Array<{ text?: string; model_type_used?: string }> };
      translated = (data.translations ?? []).map(item => item.text ?? "");
    } else if (engine === "google") {
      const url = new URL("https://translation.googleapis.com/language/translate/v2");
      url.searchParams.set("key", apiKey);
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: texts,
          target,
          ...(source ? { source } : {}),
          format: "text",
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) await providerError(response, "Google Cloud Translation");
      const data = await response.json() as { data?: { translations?: Array<{ translatedText?: string }> } };
      translated = (data.data?.translations ?? []).map(item => item.translatedText ?? "");
    } else {
      const region = (body.region ?? "").trim();
      if (!region) return NextResponse.json({ error: "Microsoft Translator requires the Azure resource region. Enter it in Transcript settings." }, { status: 400 });
      const url = new URL("https://api.cognitive.microsofttranslator.com/translate");
      url.searchParams.set("api-version", "3.0");
      url.searchParams.set("to", target);
      if (source) url.searchParams.set("from", source);
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": apiKey,
          "Ocp-Apim-Subscription-Region": region,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(texts.map(Text => ({ Text }))),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) await providerError(response, "Microsoft Translator");
      const data = await response.json() as Array<{ translations?: Array<{ text?: string }> }>;
      translated = data.map(item => item.translations?.[0]?.text ?? "");
    }

    if (translated.length !== texts.length || translated.some(text => !text.trim())) {
      return NextResponse.json({ error: "The translation provider returned an incomplete subtitle batch. Retry this batch." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, engine, translations: translated });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Subtitle translation failed." }, { status: 400 });
  }
}
