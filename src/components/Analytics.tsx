"use client";

import { formatPriceShort } from "@/lib/utils";
import { TrendingUp, ShoppingBag, IndianRupee, BarChart3 } from "lucide-react";

interface AnalyticsData {
  today: { revenue: number; orders: number };
  allTime: { revenue: number; orders: number; avgOrderValue: number };
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
}

interface AnalyticsProps {
  data: AnalyticsData | null;
}

export default function Analytics({ data }: AnalyticsProps) {
  if (!data) {
    return (
      <div className="text-center py-8 text-slate-400 text-sm">
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Today stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <IndianRupee className="w-4 h-4" /> Today&apos;s Revenue
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatPriceShort(data.today.revenue)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <ShoppingBag className="w-4 h-4" /> Today&apos;s Orders
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {data.today.orders}
          </p>
        </div>
      </div>

      {/* All time stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <TrendingUp className="w-4 h-4" /> Total Revenue
          </div>
          <p className="text-xl font-bold text-slate-900">
            {formatPriceShort(data.allTime.revenue)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <BarChart3 className="w-4 h-4" /> Avg Order
          </div>
          <p className="text-xl font-bold text-slate-900">
            {formatPriceShort(data.allTime.avgOrderValue)}
          </p>
        </div>
      </div>

      {/* Top products */}
      {data.topProducts.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold text-slate-900 mb-3">Top Products</h3>
          <div className="space-y-2.5">
            {data.topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center gap-3">
                <span className="w-6 h-6 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">
                  {i + 1}
                </span>
                <span className="flex-1 text-sm text-slate-700">{p.name}</span>
                <span className="text-xs text-slate-400">
                  {p.quantity} sold
                </span>
                <span className="text-sm font-medium text-slate-900">
                  {formatPriceShort(p.revenue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
