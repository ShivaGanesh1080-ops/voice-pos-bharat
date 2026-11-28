"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import VoiceInput, { type VoiceActionPayload } from "@/components/VoiceInput";
import ProductGrid, { type Product } from "@/components/ProductGrid";
import Cart, { type CartItem } from "@/components/Cart";
import OrderReceipt from "@/components/OrderReceipt";
import OrderHistory from "@/components/OrderHistory";
import Analytics from "@/components/Analytics";
import { playVoiceChime, speak, type VoiceTtsLang } from "@/lib/voice-tts";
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
  const [voiceLang, setVoiceLang] = useState<VoiceTtsLang>("hi-IN");

  const cartRef = useRef(cart);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Load products (server auto-seeds fresh Docker DBs on first request)
  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then(setProducts)
      .catch(() => showToast("Failed to load products"));
  }, [showToast]);

  // Load orders / analytics when tab changes
  useEffect(() => {
    if (tab === "orders") {
      fetch("/api/orders")
        .then((r) => r.json())
        .then(setOrders)
        .catch(() => showToast("Failed to load orders"));
    }
    if (tab === "analytics") {
      fetch("/api/analytics")
        .then((r) => r.json())
        .then(setAnalytics)
        .catch(() => showToast("Failed to load analytics"));
    }
  }, [tab, showToast]);

  const addToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i,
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
  }, []);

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

  const handleCheckout = useCallback(
    async (paymentMethod: "CASH" | "UPI", overrideItems?: CartItem[]) => {
      const itemsToSubmit = overrideItems ?? cartRef.current;
      if (itemsToSubmit.length === 0) {
        const emptyMsg =
          voiceLang === "te-IN" ? "కార్ట్ ఖాళీగా ఉంది"
            : voiceLang === "hi-IN" ? "कार्ट खाली है"
              : "Cart is empty";
        showToast("Cart is empty — speak items first");
        void speak(emptyMsg, voiceLang);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: itemsToSubmit.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
            })),
            paymentMethod,
          }),
        });

        if (!res.ok) throw new Error("Order failed");

        const order = (await res.json()) as OrderData;
        setReceipt(order);
        setCart([]);
        playVoiceChime("add");
        showToast(`Order #${order.orderNumber} placed via ${paymentMethod}!`);
        const placedMsg =
          voiceLang === "te-IN" ? `ఆర్డర్ అయింది. టోకెన్ నంబర్ ${order.orderNumber}.`
            : voiceLang === "hi-IN" ? `ऑर्डर हो गया। टोकन नंबर ${order.orderNumber}।`
              : `Order placed. Token number ${order.orderNumber}.`;
        void speak(placedMsg, voiceLang);
      } catch {
        playVoiceChime("error");
        showToast("Failed to place order. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [showToast, voiceLang],
  );

  const handleVoiceAction = useCallback(
    (action: VoiceActionPayload) => {
      let nextCart = [...cartRef.current];
      const notices: string[] = [];

      if (action.removeItems && action.removeItems.length > 0) {
        for (const rem of action.removeItems) {
          const idx = nextCart.findIndex((i) => i.productId === rem.productId);
          if (idx >= 0) {
            if (rem.all || nextCart[idx].quantity <= rem.quantity) {
              notices.push(`- ${nextCart[idx].name}`);
              nextCart.splice(idx, 1);
            } else {
              nextCart[idx] = { ...nextCart[idx], quantity: nextCart[idx].quantity - rem.quantity };
              notices.push(`-${rem.quantity} ${nextCart[idx].name}`);
            }
          }
        }
      } else if (action.items.length > 0) {
        for (const item of action.items) {
          const existingIdx = nextCart.findIndex((i) => i.productId === item.productId);
          if (existingIdx >= 0) {
            nextCart[existingIdx] = {
              ...nextCart[existingIdx],
              quantity: nextCart[existingIdx].quantity + item.quantity,
            };
            notices.push(`+${item.quantity} ${nextCart[existingIdx].name}`);
          } else {
            const product = products.find((p) => p.id === item.productId);
            if (product) {
              nextCart.push({
                productId: product.id,
                name: product.name,
                price: product.price,
                quantity: item.quantity,
              });
              notices.push(`+${item.quantity} ${product.name}`);
            }
          }
        }
      }

      if (action.command === "clear") {
        nextCart = [];
        setCart([]);
        showToast("Cart cleared via voice");
        const clrMsg =
          voiceLang === "te-IN" ? "కార్ట్ క్లియర్"
            : voiceLang === "hi-IN" ? "कार्ट क्लियर"
              : "Cart cleared";
        void speak(clrMsg, voiceLang);
        return;
      }

      setCart(nextCart);
      cartRef.current = nextCart;

      if (action.command === "upi") {
        void handleCheckout("UPI", nextCart);
        return;
      }
      if (action.command === "cash" || action.command === "complete_order") {
        void handleCheckout("CASH", nextCart);
        return;
      }
      if (action.command === "checkout") {
        void handleCheckout("UPI", nextCart);
        return;
      }

      if (notices.length > 0) {
        showToast(notices.join(", "));
      } else if (action.unmatched.length > 0) {
        showToast(`Could not match: ${action.unmatched.join(", ")}`);
      } else {
        showToast(`Didn't match menu items for "${action.transcript}"`);
      }
    },
    [products, handleCheckout, showToast, voiceLang],
  );

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      const updated = (await res.json()) as OrderData;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch {
      showToast("Failed to update order");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Volume2 className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 leading-none">
                qordrz Voice POS
              </h1>
              <p className="text-[11px] text-slate-400">
                Hindi · English · Telugu concurrent billing
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {(
              [
                { key: "pos", icon: LayoutGrid, label: "POS" },
                { key: "orders", icon: ClipboardList, label: "Orders" },
                { key: "analytics", icon: BarChart3, label: "Stats" },
              ] as const
            ).map(({ key, icon: Icon, label }) => (
              <button
                key={key}
                type="button"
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
              <div className="bg-white rounded-xl border border-slate-200 p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <Mic className="w-5 h-5 text-blue-600" />
                    <h2 className="font-semibold text-slate-900">
                      Voice Ordering
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400">
                    Say items, &ldquo;delete ...&rdquo;, or &ldquo;bill upi&rdquo;
                  </span>
                </div>
                <VoiceInput
                  products={products}
                  cartItems={cart.map((c) => ({
                    productId: c.productId,
                    name: c.name,
                    quantity: c.quantity,
                  }))}
                  lang={voiceLang}
                  onLangChange={setVoiceLang}
                  onVoiceAction={handleVoiceAction}
                  onError={showToast}
                />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <LayoutGrid className="w-5 h-5 text-slate-600" />
                  <h2 className="font-semibold text-slate-900">Menu ({products.length})</h2>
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
                onCheckout={(method) => void handleCheckout(method)}
                loading={loading}
              />
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div>
            <h2 className="font-semibold text-slate-900 mb-4">Recent Orders</h2>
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

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium">
          {toast}
        </div>
      )}

      {receipt && (
        <OrderReceipt order={receipt} onClose={() => setReceipt(null)} />
      )}
    </div>
  );
}
