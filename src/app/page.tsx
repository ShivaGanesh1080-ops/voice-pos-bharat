"use client";

import { useState, useEffect, useCallback } from "react";
import VoiceInput from "@/components/VoiceInput";
import ProductGrid, { type Product } from "@/components/ProductGrid";
import Cart, { type CartItem } from "@/components/Cart";
import OrderReceipt from "@/components/OrderReceipt";
import OrderHistory from "@/components/OrderHistory";
import Analytics from "@/components/Analytics";
import {
  Mic,
  LayoutGrid,
  ClipboardList,
  BarChart3,
  Volume2,
} from "lucide-react";

type Tab = "pos" | "orders" | "analytics";

interface OrderData {
  id: string;
  orderNumber: number;
  items: Array<{
    name: string;
    quantity: number;
    price: number;
    total: number;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
}

interface AnalyticsData {
  today: { revenue: number; orders: number };
  allTime: { revenue: number; orders: number; avgOrderValue: number };
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("pos");
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [category, setCategory] = useState("All");
  const [receipt, setReceipt] = useState<OrderData | null>(null);
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Load products
  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then(setProducts)
      .catch(() => showToast("Failed to load products"));
  }, []);

  // Load orders when tab changes
  useEffect(() => {
    if (tab === "orders") {
      fetch("/api/orders")
        .then((r) => r.json())
        .then(setOrders);
    }
    if (tab === "analytics") {
      fetch("/api/analytics")
        .then((r) => r.json())
        .then(setAnalytics);
    }
  }, [tab]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const addToCart = useCallback(
    (product: Product) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, quantity: i.quantity + 1 }
              : i,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
          },
        ];
      });
    },
    [],
  );

  const handleVoiceResult = useCallback(
    (items: Array<{ productId: string; name: string; quantity: number }>) => {
      setCart((prev) => {
        const updated = [...prev];
        for (const item of items) {
          const existing = updated.find((i) => i.productId === item.productId);
          if (existing) {
            existing.quantity += item.quantity;
          } else {
            const product = products.find((p) => p.id === item.productId);
            if (product) {
              updated.push({
                productId: item.productId,
                name: item.name,
                price: product.price,
                quantity: item.quantity,
              });
            }
          }
        }
        return updated;
      });
      showToast(`Added ${items.length} item(s) via voice`);
    },
    [products],
  );

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId
            ? { ...i, quantity: Math.max(0, i.quantity + delta) }
            : i,
        )
        .filter((i) => i.quantity > 0),
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleCheckout = async (paymentMethod: "CASH" | "UPI") => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
          paymentMethod,
        }),
      });

      if (!res.ok) throw new Error("Order failed");

      const order = await res.json();
      setReceipt(order);
      setCart([]);
      showToast("Order placed successfully!");
    } catch {
      showToast("Failed to place order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Update failed");
      const updated = await res.json();
      setOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? updated : o)),
      );
    } catch {
      showToast("Failed to update order");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Volume2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 leading-tight">
                qordrz <span className="text-blue-600">Voice POS</span>
              </h1>
              <p className="text-[10px] text-slate-400 leading-tight">
                beta · Build for Bharat
              </p>
            </div>
          </div>

          {/* Tab nav */}
          <nav className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
            {(
              [
                { key: "pos", icon: Mic, label: "POS" },
                { key: "orders", icon: ClipboardList, label: "Orders" },
                { key: "analytics", icon: BarChart3, label: "Stats" },
              ] as const
            ).map(({ key, icon: Icon, label }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  tab === key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        {tab === "pos" && (
          <div className="grid lg:grid-cols-[1fr,380px] gap-6">
            {/* Left: Voice + Products */}
            <div className="space-y-6">
              {/* Voice input card */}
              <div className="bg-white rounded-xl border border-slate-200 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Mic className="w-5 h-5 text-blue-600" />
                  <h2 className="font-semibold text-slate-900">
                    Voice Ordering
                  </h2>
                </div>
                <VoiceInput
                  onResult={handleVoiceResult}
                  onError={showToast}
                />
                <p className="text-xs text-slate-400 mt-3 text-center">
                  Try: &quot;दो चाय और एक समोसा&quot; or &quot;two chai and one
                  samosa&quot;
                </p>
              </div>

              {/* Products */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <LayoutGrid className="w-5 h-5 text-slate-600" />
                  <h2 className="font-semibold text-slate-900">Menu</h2>
                </div>
                <ProductGrid
                  products={products}
                  onAdd={addToCart}
                  selectedCategory={category}
                  onCategoryChange={setCategory}
                />
              </div>
            </div>

            {/* Right: Cart */}
            <div className="lg:sticky lg:top-20 lg:self-start">
              <Cart
                items={cart}
                onUpdateQuantity={updateQuantity}
                onRemove={removeItem}
                onClear={() => setCart([])}
                onCheckout={handleCheckout}
                loading={loading}
              />
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div>
            <h2 className="font-semibold text-slate-900 mb-4">
              Recent Orders
            </h2>
            <OrderHistory
              orders={orders}
              onUpdateStatus={handleUpdateOrderStatus}
            />
          </div>
        )}

        {tab === "analytics" && (
          <div>
            <h2 className="font-semibold text-slate-900 mb-4">
              Business Analytics
            </h2>
            <Analytics data={analytics} />
          </div>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Receipt modal */}
      {receipt && (
        <OrderReceipt order={receipt} onClose={() => setReceipt(null)} />
      )}
    </div>
  );
}
