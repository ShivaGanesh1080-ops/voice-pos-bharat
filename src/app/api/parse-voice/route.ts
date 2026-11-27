import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";

const anthropic = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { transcript } = await req.json();

    if (!transcript || typeof transcript !== "string") {
      return NextResponse.json(
        { error: "transcript is required" },
        { status: 400 },
      );
    }

    const products = await prisma.product.findMany({
      where: { available: true },
      select: { id: true, name: true, nameHi: true, price: true, category: true },
    });

    const productList = products
      .map((p) => `- "${p.name}" (Hindi: "${p.nameHi}"), ₹${(p.price / 100).toFixed(0)}, category: ${p.category}, id: ${p.id}`)
      .join("\n");

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 512,
      messages: [
        {
          role: "user",
          content: `You are a POS voice assistant for a small Indian shop. Parse the customer's spoken order and match items to the product catalog.

PRODUCT CATALOG:
${productList}

CUSTOMER SAID: "${transcript}"

Instructions:
- Match spoken items (Hindi or English) to catalog products. Be fuzzy — "chai" matches "Masala Chai", "samose" matches "Samosa", "do chai" means 2 Masala Chai.
- Hindi numbers: ek=1, do=2, teen=3, char=4, paanch=5, chhe=6, saat=7, aath=8, nau=9, das=10
- If quantity isn't mentioned, default to 1.
- If an item cannot be matched, skip it and add it to unmatched.
- Respond ONLY with valid JSON, no markdown:
{"items": [{"productId": "...", "name": "...", "quantity": 1}], "unmatched": ["..."]}`,
        },
      ],
    });

    const text =
      message.content[0].type === "text" ? message.content[0].text : "";

    const parsed = JSON.parse(text);

    return NextResponse.json(parsed);
  } catch (e) {
    console.error("Voice parse error:", e);
    return NextResponse.json(
      { error: "Failed to parse voice command" },
      { status: 500 },
    );
  }
}
