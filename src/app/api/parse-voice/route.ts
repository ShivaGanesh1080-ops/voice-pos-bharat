import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureProductsSeeded } from "@/lib/seed-data";
import { resolveBharatVoiceOrder } from "@/lib/voice-ai-nlu";
import type { CartContextItem } from "@/lib/voice-parser";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      transcript?: unknown;
      cart?: unknown;
      lang?: "hi" | "en" | "te";
      phase?: "items" | "payment";
      cartTotal?: number;
    };
    const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
    if (!transcript) {
      return NextResponse.json({ error: "transcript is required" }, { status: 400 });
    }

    await ensureProductsSeeded();
    const products = await prisma.product.findMany({
      where: { available: true },
      select: { id: true, name: true, nameHi: true, price: true },
    });

    const cart: CartContextItem[] | undefined = Array.isArray(body.cart)
      ? body.cart.filter(
          (c): c is CartContextItem =>
            Boolean(c && typeof c === "object" && typeof (c as CartContextItem).productId === "string"),
        )
      : undefined;

    const result = await resolveBharatVoiceOrder({
      transcript,
      products,
      cart,
      lang: body.lang,
      phase: body.phase,
      cartTotal: body.cartTotal,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("Voice parse error:", err);
    return NextResponse.json(
      { error: "Failed to parse voice command" },
      { status: 500 },
    );
  }
}
