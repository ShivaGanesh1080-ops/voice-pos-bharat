import Anthropic from "@anthropic-ai/sdk";
import {
  hasRemoveIntent,
  parseAmount,
  parseVoiceCommand,
  rankCatalogCandidates,
  transliterateToLatin,
  type CartContextItem,
  type CatalogProduct,
} from "@/lib/voice-parser";

export interface BharatVoiceRequest {
  transcript: string;
  products: CatalogProduct[];
  cart?: CartContextItem[];
  lang?: "hi" | "en" | "te";
  phase?: "items" | "payment";
  cartTotal?: number;
}

export interface BharatVoiceResponse {
  transcript: string;
  items: { productId: string; name: string; quantity: number }[];
  removeItems?: { productId: string; name: string; quantity: number; all?: boolean }[];
  command: "checkout" | "cash" | "upi" | "clear" | "complete_order" | "cancel" | null;
  cashAmount: number | null;
  unmatched: string[];
  mode: "fast-local" | "groq" | "anthropic" | "offline-fallback";
  keyConfigured: boolean;
}

function mapCmd(
  t: ReturnType<typeof parseVoiceCommand>["type"],
): BharatVoiceResponse["command"] {
  switch (t) {
    case "checkout": return "checkout";
    case "payment_cash": return "cash";
    case "payment_upi": return "upi";
    case "clear": return "clear";
    case "complete_order": return "complete_order";
    case "cancel": return "cancel";
    default: return null;
  }
}

function sanitizeNluResult(
  rawObj: Record<string, unknown> | null,
  transcript: string,
  products: CatalogProduct[],
  mode: BharatVoiceResponse["mode"],
  keyConfigured: boolean,
): BharatVoiceResponse {
  const validIds = new Set(products.map((p) => p.id));
  const rawItems = Array.isArray(rawObj?.items) ? rawObj.items : [];
  const rawRemovals = Array.isArray(rawObj?.removeItems) ? rawObj.removeItems : [];

  let items = rawItems
    .filter((i): i is { productId: string; name?: string; quantity?: number } =>
      Boolean(i && typeof i === "object" && typeof (i as { productId?: string }).productId === "string" && validIds.has((i as { productId: string }).productId)),
    )
    .map((i) => ({
      productId: i.productId,
      name: i.name ?? products.find((p) => p.id === i.productId)?.name ?? "",
      quantity: Math.max(1, Math.min(100, Number(i.quantity) || 1)),
    }));

  let removeItems = rawRemovals
    .filter((i): i is { productId: string; name?: string; quantity?: number; all?: boolean } =>
      Boolean(i && typeof i === "object" && typeof (i as { productId?: string }).productId === "string" && validIds.has((i as { productId: string }).productId)),
    )
    .map((i) => ({
      productId: i.productId,
      name: i.name ?? products.find((p) => p.id === i.productId)?.name ?? "",
      quantity: Math.max(1, Math.min(100, Number(i.quantity) || 1)),
      ...(i.all ? { all: true } : {}),
    }));

  if (hasRemoveIntent(transcript)) {
    if (removeItems.length === 0 && items.length > 0) {
      removeItems = items.map((i) => ({ ...i, all: true }));
    }
    items = [];
  }

  const allowedCmds = new Set(["checkout", "cash", "upi", "clear", "complete_order", "cancel"]);
  const cmd = typeof rawObj?.command === "string" && allowedCmds.has(rawObj.command)
    ? (rawObj.command as BharatVoiceResponse["command"])
    : null;

  const cashAmt = typeof rawObj?.cashAmount === "number" && rawObj.cashAmount > 0 ? rawObj.cashAmount : null;
  const unmatched = Array.isArray(rawObj?.unmatched)
    ? rawObj.unmatched.filter((u): u is string => typeof u === "string")
    : [];

  return {
    transcript,
    items,
    ...(removeItems.length > 0 ? { removeItems } : {}),
    command: cmd,
    cashAmount: cashAmt,
    unmatched,
    mode,
    keyConfigured,
  };
}

function buildPrompt(
  products: CatalogProduct[],
  cart: CartContextItem[] | undefined,
  lang: string,
  phase: string,
): string {
  const ranked = products;
  const catalogLines = ranked
    .map((p) => `- id:"${p.id}" name:"${p.name}"${p.nameHi ? ` regional:"${p.nameHi}"` : ""}`)
    .join("\n");
  const cartLines = cart && cart.length > 0
    ? `\nCURRENT CART:\n${cart.map((c) => `- id:"${c.productId}" name:"${c.name}" qty:${c.quantity}`).join("\n")}\n`
    : "";

  return `You are a voice-first POS order parser for an Indian shop (${lang}, phase=${phase}).${cartLines}

CATALOG:
${catalogLines}

RULES:
1. Extract added items into "items". Ignore weights/packaging unless needed ("milk packet" -> "Milk Packet 500ml", "salt" -> "Tata Salt 1kg").
2. REMOVE/DELETE ("delete milk", "remove 1 chai", "hatao", "తీసేయి"): put ONLY into "removeItems" (with all: true if no count given, else quantity & all: false). NEVER add deleted items to "items"!
3. Commands: "checkout" ("bill", "total"), "upi" ("pay upi", "gpay", "phonepe"), "cash" ("pay cash"), "complete_order" ("place order"), "clear" ("clear cart"), "cancel".
4. Understand Hindi (ek, do, teen, char, paanch), Telugu (oka, rendu, moodu, naalugu, aidu), Hinglish, Tenglish, and English.

Return ONLY valid JSON:
{"items":[{"productId":"...","name":"...","quantity":1}],"removeItems":[],"command":null,"cashAmount":null,"unmatched":[]}`;
}

/**
 * 3-Tier Bharat Voice Resolution:
 *   1) <2ms zero-key local deterministic parser (if high confidence)
 *   2) Groq LPU (GROQ_API_KEY) or Anthropic Claude (ANTHROPIC_API_KEY) for ambiguous speech
 *   3) Graceful offline Bharat fallback when NO secret keys exist (required for Docker startup)
 */
export async function resolveBharatVoiceOrder(req: BharatVoiceRequest): Promise<BharatVoiceResponse> {
  const groqKey = process.env.GROQ_API_KEY ?? "";
  const anthropicKey = process.env.ANTHROPIC_API_KEY ?? "";
  const deepgramKey = process.env.DEEPGRAM_API_KEY ?? "";
  const keyConfigured = Boolean(groqKey || anthropicKey || deepgramKey);

  const products = req.products ?? [];
  const cart = req.cart;
  const lang = req.lang ?? "hi";
  const phase = req.phase ?? "items";

  const localCmd = parseVoiceCommand(req.transcript, phase === "items" ? products : [], cart);
  const localItems = localCmd.items ?? [];
  const localRem = localCmd.removeItems ?? [];
  const localUnmatched = localCmd.unmatched ?? [];

  const isHighConfItem = localCmd.type === "items" && localItems.length > 0 && localUnmatched.length === 0 && localItems.every((i) => i.confidence >= 0.78);
  const isHighConfRemove = localCmd.type === "remove_items" && localRem.length > 0 && localUnmatched.length === 0 && localRem.every((r) => r.confidence >= 0.75);
  const mappedCmd = mapCmd(localCmd.type);
  const isClearCmd = mappedCmd !== null && localUnmatched.length === 0;

  if (isHighConfItem || isHighConfRemove || isClearCmd) {
    return {
      transcript: req.transcript,
      items: phase === "items" && !isHighConfRemove
        ? localItems.map((i) => ({ productId: i.productId, name: i.name, quantity: i.quantity }))
        : [],
      ...(isHighConfRemove
        ? {
            removeItems: localRem.map((r) => ({
              productId: r.productId,
              name: r.name,
              quantity: r.quantity,
              ...(r.all ? { all: true } : {}),
            })),
          }
        : {}),
      command: mapCmd(localCmd.type),
      cashAmount: phase === "payment" ? (localCmd.amount ?? parseAmount(req.transcript)) : null,
      unmatched: [],
      mode: "fast-local",
      keyConfigured,
    };
  }

  const ranked = rankCatalogCandidates(req.transcript, products, 40);
  const prompt = buildPrompt(ranked, cart, lang, phase);
  const phoneticHint = transliterateToLatin(req.transcript);
  const userText = phoneticHint !== req.transcript.toLowerCase()
    ? `Spoken: "${req.transcript}" (phonetic: "${phoneticHint}")`
    : `Spoken: "${req.transcript}"`;

  if (groqKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: prompt },
            { role: "user", content: userText },
          ],
          response_format: { type: "json_object" },
          max_tokens: 280,
          temperature: 0.1,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) {
          const obj = JSON.parse(raw) as Record<string, unknown>;
          return sanitizeNluResult(obj, req.transcript, products, "groq", keyConfigured);
        }
      }
    } catch {
      // fall through cleanly to Anthropic / offline fallback
    }
  }

  if (anthropicKey) {
    try {
      const anthropic = new Anthropic({ apiKey: anthropicKey });
      const msg = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 350,
        messages: [{ role: "user", content: `${prompt}\n\n${userText}` }],
      });
      const textBlock = msg.content[0]?.type === "text" ? msg.content[0].text : "";
      const match = textBlock.match(/\{[\s\S]*\}/);
      if (match) {
        const obj = JSON.parse(match[0]) as Record<string, unknown>;
        return sanitizeNluResult(obj, req.transcript, products, "anthropic", keyConfigured);
      }
    } catch {
      // fall through cleanly to offline fallback
    }
  }

  return {
    transcript: req.transcript,
    items: phase === "items"
      ? localItems.map((i) => ({ productId: i.productId, name: i.name, quantity: i.quantity }))
      : [],
    ...(localRem.length > 0
      ? {
          removeItems: localRem.map((r) => ({
            productId: r.productId,
            name: r.name,
            quantity: r.quantity,
            ...(r.all ? { all: true } : {}),
          })),
        }
      : {}),
    command: mapCmd(localCmd.type),
    cashAmount: phase === "payment" ? (localCmd.amount ?? parseAmount(req.transcript)) : null,
    unmatched: localUnmatched,
    mode: "offline-fallback",
    keyConfigured,
  };
}
