"use client";

import { formatPriceShort } from "@/lib/utils";
import UpiQr from "./UpiQr";
import { CheckCircle, Clock, X } from "lucide-react";

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
  total: number;
}

interface Order {
  id: string;
  orderNumber: number;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
}

interface OrderReceiptProps {
  order: Order;
  onClose: () => void;
}

export default function OrderReceipt({ order, onClose }: OrderReceiptProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <h2 className="font-semibold text-slate-900">Order Placed</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Order number */}
          <div className="text-center">
            <p className="text-sm text-slate-500">Order Number</p>
            <p className="text-3xl font-bold text-slate-900">
              #{order.orderNumber}
            </p>
            <div className="flex items-center justify-center gap-1.5 mt-1">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-sm text-amber-600 font-medium">
                {order.status}
              </span>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-slate-600">
                  {item.quantity}x {item.name}
                </span>
                <span className="text-slate-900 font-medium">
                  {formatPriceShort(item.total)}
                </span>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="border-t border-slate-100 pt-2 space-y-1">
            <div className="flex justify-between text-sm text-slate-500">
              <span>Subtotal</span>
              <span>{formatPriceShort(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-500">
              <span>GST</span>
              <span>{formatPriceShort(order.tax)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 text-lg pt-1 border-t border-slate-100">
              <span>Total</span>
              <span>{formatPriceShort(order.total)}</span>
            </div>
          </div>

          {/* UPI QR if UPI payment */}
          {order.paymentMethod === "UPI" && (
            <div className="border-t border-slate-100 pt-4">
              <UpiQr amount={order.total} orderId={order.id} />
            </div>
          )}

          {order.paymentMethod === "CASH" && (
            <div className="bg-amber-50 rounded-lg p-3 text-center">
              <p className="text-sm font-medium text-amber-800">
                Please pay {formatPriceShort(order.total)} at the counter
              </p>
            </div>
          )}

          {/* Branding */}
          <p className="text-center text-xs text-slate-400 pt-2">
            Powered by qordrz
          </p>
        </div>
      </div>
    </div>
  );
}
