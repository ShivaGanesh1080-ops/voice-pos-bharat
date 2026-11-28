import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GOOGLE_LANG_MAP: Record<string, string> = {
  en: "en-IN",
  te: "te",
  hi: "hi",
};

const audioCache = new Map<string, Buffer>();
const MAX_CACHE_SIZE = 150;

function sanitizeTextForSpeech(text: string, lang: string): string {
  let cleaned = text
    .slice(0, 300)
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/[<>]/g, " ")
    .replace(/\//g, lang === "te" ? " లేదా " : lang === "hi" ? " या " : " or ")
    .replace(/\n+/g, ". ")
    .replace(/\s{2,}/g, " ");

  if (lang === "te") {
    cleaned = cleaned
      .replace(/₹\s*([0-9,]+)/g, "$1 రూపాయలు")
      .replace(/\bUPI\b/gi, "యూపీఐ")
      .replace(/\bCash\b/gi, "క్యాష్")
      .replace(/\bOrder\b/gi, "ఆర్డర్");
  } else if (lang === "hi") {
    cleaned = cleaned
      .replace(/₹\s*([0-9,]+)/g, "$1 रुपये")
      .replace(/\bUPI\b/gi, "यूपीआई")
      .replace(/\bCash\b/gi, "कैश")
      .replace(/\bOrder\b/gi, "ऑर्डर");
  } else {
    cleaned = cleaned
      .replace(/₹\s*([0-9,]+)/g, "$1 rupees")
      .replace(/\bUPI\b/g, "U P I")
      .replace(/&/g, " and ");
  }

  return cleaned.trim();
}

function splitSpeechChunks(text: string, maxChars = 170): string[] {
  const sentences = text.match(/[^.!?\n]+[.!?\n]+|[^.!?\n]+$/g) || [text];
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    const t = s.trim();
    if (!t) continue;
    if ((current ? `${current} ${t}` : t).length <= maxChars) {
      current = current ? `${current} ${t}` : t;
    } else {
      if (current) chunks.push(current);
      current = t.slice(0, maxChars);
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

async function synthesizeGoogleTTS(text: string, lang: string): Promise<Buffer> {
  const tl = GOOGLE_LANG_MAP[lang] ?? "en-IN";
  const chunks = splitSpeechChunks(text, 170);
  const buffers = await Promise.all(
    chunks.map(async (chunk) => {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${tl}&client=tw-ob`;
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/",
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    }),
  );
  return Buffer.concat(buffers);
}

async function handleTTS(rawText: string, rawLang: string) {
  const text = rawText.trim();
  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  const lang = rawLang === "te" || rawLang === "hi" || rawLang === "en" ? rawLang : "en";
  const cleanText = sanitizeTextForSpeech(text, lang);
  const cacheKey = `${lang}:::${cleanText}`;

  const cached = audioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(new Uint8Array(cached), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(cached.length),
        "X-TTS-Cache": "HIT",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  try {
    const buffer = await synthesizeGoogleTTS(cleanText, lang);
    if (buffer.length === 0) throw new Error("Empty TTS buffer");

    if (audioCache.size >= MAX_CACHE_SIZE) {
      const oldest = audioCache.keys().next().value;
      if (oldest) audioCache.delete(oldest);
    }
    audioCache.set(cacheKey, buffer);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(buffer.length),
        "X-TTS-Cache": "MISS",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS unavailable";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { text?: string; lang?: string };
  return handleTTS(typeof body.text === "string" ? body.text : "", String(body.lang ?? "en").toLowerCase());
}
