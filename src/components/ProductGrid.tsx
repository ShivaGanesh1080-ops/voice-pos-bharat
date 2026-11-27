"use client";

import { formatPriceShort } from "@/lib/utils";
import { Plus } from "lucide-react";

export interface Product {
  id: string;
  name: string;
  nameHi: string;
  price: number;
  category: string;
  available: boolean;
}

interface ProductGridProps {
  products: Product[];
  onAdd: (product: Product) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
}

export default function ProductGrid({
  products,
  onAdd,
  selectedCategory,
  onCategoryChange,
}: ProductGridProps) {
  const categories = ["All", ...new Set(products.map((p) => p.category))];
  const filtered =
    selectedCategory === "All"
      ? products
      : products.filter((p) => p.category === selectedCategory);

  return (
    <div className="flex flex-col gap-4">
      {/* Category tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => onCategoryChange(cat)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              selectedCategory === cat
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {filtered.map((product) => (
          <button
            key={product.id}
            onClick={() => onAdd(product)}
            className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:border-blue-300 hover:shadow-sm transition-all group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900 truncate">
                  {product.name}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  {product.nameHi}
                </p>
              </div>
              <span className="w-7 h-7 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                <Plus className="w-4 h-4" />
              </span>
            </div>
            <p className="mt-2 text-lg font-semibold text-blue-600">
              {formatPriceShort(product.price)}
            </p>
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-center text-slate-400 py-8">
          No products in this category
        </p>
      )}
    </div>
  );
}
