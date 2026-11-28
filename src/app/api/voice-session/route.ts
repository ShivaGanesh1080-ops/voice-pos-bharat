import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function resolveCapabilities() {
  const deepgramKey = process.env.DEEPGRAM_API_KEY ?? "";
  const groqKey = process.env.GROQ_API_KEY ?? "";
  const anthropicKey = process.env.ANTHROPIC_API_KEY ?? "";

  const streamingAvailable = Boolean(deepgramKey);
  const nluProvider = groqKey
    ? "groq"
    : anthropicKey
      ? "anthropic"
      : "offline-bharat-parser";

  return {
    streamingAvailable,
    nluProvider,
    mode: streamingAvailable ? "streaming" : "offline",
    keyConfigured: Boolean(deepgramKey || groqKey || anthropicKey),
    message: Boolean(deepgramKey || groqKey || anthropicKey)
      ? "Cloud AI keys configured"
      : "Cloud AI keys not set — running Offline Bharat Parser + Browser Voice Mode",
  };
}

export async function GET() {
  return NextResponse.json(resolveCapabilities(), { status: 200 });
}

export async function POST() {
  const caps = resolveCapabilities();
  const deepgramKey = process.env.DEEPGRAM_API_KEY ?? "";
  if (!deepgramKey) {
    return NextResponse.json({
      ...caps,
      deepgramToken: null,
      expiresIn: 0,
    });
  }

  try {
    const res = await fetch("https://api.deepgram.com/v1/auth/grant", {
      method: "POST",
      headers: {
        Authorization: `Token ${deepgramKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl_seconds: 30 }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return NextResponse.json({
        ...caps,
        streamingAvailable: false,
        mode: "offline",
        deepgramToken: null,
        expiresIn: 0,
      });
    }
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) {
      return NextResponse.json({
        ...caps,
        streamingAvailable: false,
        mode: "offline",
        deepgramToken: null,
        expiresIn: 0,
      });
    }
    return NextResponse.json({
      ...caps,
      deepgramToken: data.access_token,
      expiresIn: data.expires_in ?? 30,
    });
  } catch {
    return NextResponse.json({
      ...caps,
      streamingAvailable: false,
      mode: "offline",
      deepgramToken: null,
      expiresIn: 0,
    });
  }
}
