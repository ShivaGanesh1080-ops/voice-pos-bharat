"use client";

import { formatPriceShort } from "@/lib/utils";
import { Clock, CheckCircle, XCircle } from "lucide-react";

interface Order {
  id: string;
  orderNumber: number;
  total: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
  items: Array<{ name: string; quantity: number }>;
}

interface OrderHistoryProps {
  orders: Order[];
  onUpdateStatus: (orderId: string, status: string) => void;
}

const STATUS_CONFIG: Record<string, { color: string; label: string }> = {
  PENDING: { color: "bg-amber-100 text-amber-700", label: "Pending" },
  CONFIRMED: { color: "bg-blue-100 text-blue-700", label: "Confirmed" },
  PREPARING: { color: "bg-purple-100 text-purple-700", label: "Preparing" },
  READY: { color: "bg-green-100 text-green-700", label: "Ready" },
  COMPLETED: { color: "bg-slate-100 text-slate-600", label: "Completed" },
  CANCELLED: { color: "bg-red-100 text-red-700", label: "Cancelled" },
};

export default function OrderHistory({
  orders,
  onUpdateStatus,
}: OrderHistoryProps) {
  if (orders.length === 0) {
    return (
      <div className="text-center py-8 text-slate-400 text-sm">
        No orders yet
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => {
        const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING;
        const isActive = !["COMPLETED", "CANCELLED"].includes(order.status);

        return (
          <div
            key={order.id}
            className="bg-white rounded-xl border border-slate-200 p-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    #{order.orderNumber}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}
                  >
                    {cfg.label}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {new Date(order.createdAt).toLocaleString("en-IN")} ·{" "}
                  {order.paymentMethod}
                </p>
              </div>
              <p className="font-semibold text-slate-900">
                {formatPriceShort(order.total)}
              </p>
            </div>

            <p className="text-sm text-slate-500 mt-2">
              {order.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
            </p>

            {/* Action buttons for active orders */}
            {isActive && (
              <div className="flex gap-2 mt-3">
                {order.status === "PENDING" && (
                  <>
                    <button
                      onClick={() => onUpdateStatus(order.id, "CONFIRMED")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Confirm
                    </button>
                    <button
                      onClick={() => onUpdateStatus(order.id, "CANCELLED")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 text-xs font-medium rounded-lg hover:bg-red-100"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </>
                )}
                {order.status === "CONFIRMED" && (
                  <button
                    onClick={() => onUpdateStatus(order.id, "PREPARING")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white text-xs font-medium rounded-lg hover:bg-purple-700"
                  >
                    <Clock className="w-3.5 h-3.5" /> Start Preparing
                  </button>
                )}
                {order.status === "PREPARING" && (
                  <button
                    onClick={() => onUpdateStatus(order.id, "READY")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Mark Ready
                  </button>
                )}
                {order.status === "READY" && (
                  <button
                    onClick={() => onUpdateStatus(order.id, "COMPLETED")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-white text-xs font-medium rounded-lg hover:bg-slate-700"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Complete
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
