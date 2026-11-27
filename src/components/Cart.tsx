"use client";

import { formatPriceShort } from "@/lib/utils";
import { Minus, Plus, Trash2 } from "lucide-react";

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

interface CartProps {
  items: CartItem[];
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onCheckout: (paymentMethod: "CASH" | "UPI") => void;
  loading?: boolean;
}

export default function Cart({
  items,
  onUpdateQuantity,
  onRemove,
  onClear,
  onCheckout,
  loading,
}: CartProps) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + tax;

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center">
        <p className="text-slate-400 text-sm">
          Cart is empty. Add items by tapping products or using voice.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <h3 className="font-semibold text-slate-900">
          Cart ({items.reduce((s, i) => s + i.quantity, 0)})
        </h3>
        <button
          onClick={onClear}
          className="text-xs text-red-500 hover:text-red-600 font-medium"
        >
          Clear all
        </button>
      </div>

      {/* Items */}
      <div className="max-h-64 overflow-y-auto divide-y divide-slate-50">
        {items.map((item) => (
          <div
            key={item.productId}
            className="flex items-center gap-3 px-4 py-3"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {item.name}
              </p>
              <p className="text-xs text-slate-400">
                {formatPriceShort(item.price)} each
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onUpdateQuantity(item.productId, -1)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center text-sm font-medium">
                {item.quantity}
              </span>
              <button
                onClick={() => onUpdateQuantity(item.productId, 1)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onRemove(item.productId)}
                className="w-7 h-7 rounded-full text-red-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center ml-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-sm font-semibold text-slate-900 w-16 text-right">
              {formatPriceShort(item.price * item.quantity)}
            </p>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="border-t border-slate-100 px-4 py-3 space-y-1">
        <div className="flex justify-between text-sm text-slate-500">
          <span>Subtotal</span>
          <span>{formatPriceShort(subtotal)}</span>
        </div>
        <div className="flex justify-between text-sm text-slate-500">
          <span>GST (5%)</span>
          <span>{formatPriceShort(tax)}</span>
        </div>
        <div className="flex justify-between text-base font-bold text-slate-900 pt-1 border-t border-slate-100">
          <span>Total</span>
          <span>{formatPriceShort(total)}</span>
        </div>
      </div>

      {/* Checkout buttons */}
      <div className="px-4 pb-4 flex gap-2">
        <button
          onClick={() => onCheckout("CASH")}
          disabled={loading}
          className="flex-1 py-3 bg-slate-800 text-white rounded-lg font-medium text-sm hover:bg-slate-700 disabled:opacity-50 transition-colors"
        >
          Pay Cash
        </button>
        <button
          onClick={() => onCheckout("UPI")}
          disabled={loading}
          className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          Pay UPI
        </button>
      </div>
    </div>
  );
}
