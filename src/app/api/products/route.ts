import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureProductsSeeded } from "@/lib/seed-data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureProductsSeeded();
    const products = await prisma.product.findMany({
      where: { available: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    return NextResponse.json(products);
  } catch (err) {
    console.error("Products fetch error:", err);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 },
    );
  }
}
