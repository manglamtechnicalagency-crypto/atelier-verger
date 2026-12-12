import { create } from 'zustand';
import type { ProductSKU } from '@/config/catalog';

export interface CartItem {
  key: string; // `${skuId}:${formatLabel}`
  skuId: string;
  slug: string;
  name: string;
  formatLabel: '250g' | '380g';
  weightGrams: 250 | 380;
  unitPriceEur: number;
  quantity: number;
  accentTint: string;
  contentColor: string;
}

export interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (sku: ProductSKU, formatIndex: 0 | 1, quantity?: number) => void;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  isOpen: false,

  addItem: (sku, formatIndex, quantity = 1) => {
    if (quantity <= 0) return;
    const format = sku.formats[formatIndex];
    const key = `${sku.id}:${format.label}`;

    set((state) => {
      const existing = state.items.find((item) => item.key === key);
      if (existing) {
        return {
          items: state.items.map((item) =>
            item.key === key
              ? { ...item, quantity: item.quantity + quantity }
              : item
          ),
        };
      }

      const nextItem: CartItem = {
        key,
        skuId: sku.id,
        slug: sku.slug,
        name: sku.name,
        formatLabel: format.label,
        weightGrams: format.weightGrams,
        unitPriceEur: format.priceEur,
        quantity,
        accentTint: sku.accentTint,
        contentColor: sku.contentColor,
      };

      return { items: [...state.items, nextItem] };
    });
  },

  removeItem: (key) => {
    set((state) => ({
      items: state.items.filter((item) => item.key !== key),
    }));
  },

  updateQuantity: (key, quantity) => {
    if (quantity <= 0) {
      get().removeItem(key);
      return;
    }
    set((state) => ({
      items: state.items.map((item) =>
        item.key === key ? { ...item, quantity } : item
      ),
    }));
  },

  openDrawer: () => set({ isOpen: true }),
  closeDrawer: () => set({ isOpen: false }),
  toggleDrawer: () => set((state) => ({ isOpen: !state.isOpen })),
  clearCart: () => set({ items: [] }),

  getSubtotal: () =>
    get().items.reduce(
      (sum, item) => sum + item.unitPriceEur * item.quantity,
      0
    ),

  getItemCount: () =>
    get().items.reduce((sum, item) => sum + item.quantity, 0),
}));
