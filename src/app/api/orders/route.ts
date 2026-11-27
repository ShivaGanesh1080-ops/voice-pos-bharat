import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json(orders);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { items, paymentMethod, customerName, customerPhone } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Order must have at least one item" },
        { status: 400 },
      );
    }

    const productIds = items.map((i: { productId: string }) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, available: true },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    const orderItems: Array<{
      productId: string;
      name: string;
      quantity: number;
      price: number;
      total: number;
    }> = [];

    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) continue;

      const qty = Math.max(1, Math.min(100, Number(item.quantity) || 1));
      orderItems.push({
        productId: product.id,
        name: product.name,
        quantity: qty,
        price: product.price,
        total: product.price * qty,
      });
    }

    if (orderItems.length === 0) {
      return NextResponse.json(
        { error: "No valid products in order" },
        { status: 400 },
      );
    }

    const subtotal = orderItems.reduce((sum, i) => sum + i.total, 0);
    const tax = Math.round(subtotal * 0.05); // 5% GST
    const total = subtotal + tax;

    const order = await prisma.order.create({
      data: {
        subtotal,
        tax,
        total,
        status: "PENDING",
        paymentMethod: paymentMethod || "CASH",
        customerName: customerName || null,
        customerPhone: customerPhone || null,
        items: {
          create: orderItems,
        },
      },
      include: { items: true },
    });

    return NextResponse.json(order, { status: 201 });
  } catch (e) {
    console.error("Order creation error:", e);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 },
    );
  }
}
