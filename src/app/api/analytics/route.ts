import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [todayOrders, allOrders, topProducts] = await Promise.all([
      prisma.order.findMany({
        where: {
          createdAt: { gte: today },
          status: { not: "CANCELLED" },
        },
      }),
      prisma.order.aggregate({
        where: { status: { not: "CANCELLED" } },
        _sum: { total: true },
        _count: true,
      }),
      prisma.orderItem.groupBy({
        by: ["name"],
        _sum: { quantity: true, total: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
    ]);

    const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total, 0);
    const todayCount = todayOrders.length;
    const avgOrderValue =
      allOrders._count > 0
        ? Math.round((allOrders._sum.total || 0) / allOrders._count)
        : 0;

    return NextResponse.json({
      today: {
        revenue: todayRevenue,
        orders: todayCount,
      },
      allTime: {
        revenue: allOrders._sum.total || 0,
        orders: allOrders._count,
        avgOrderValue,
      },
      topProducts: topProducts.map((p) => ({
        name: p.name,
        quantity: p._sum.quantity || 0,
        revenue: p._sum.total || 0,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}
