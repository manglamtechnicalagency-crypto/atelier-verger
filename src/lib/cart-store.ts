import { create } from 'zustand';
import { getSkuBySlug, type ProductSKU } from '@/config/catalog';

export const CART_STORAGE_KEY = 'atelier-verger-bag-v1';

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

interface PersistedCartEntry {
  slug: string;
  formatLabel: '250g' | '380g';
  unitPriceEur: number;
  quantity: number;
}

function writeCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedCartEntry[] = items.map((item) => ({
      slug: item.slug,
      formatLabel: item.formatLabel,
      unitPriceEur: item.unitPriceEur,
      quantity: item.quantity,
    }));
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

function readCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      return [];
    }

    const merged = new Map<string, CartItem>();
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const record = entry as Record<string, unknown>;
      const slug = typeof record.slug === 'string' ? record.slug : '';
      const formatLabel =
        record.formatLabel === '250g' || record.formatLabel === '380g'
          ? record.formatLabel
          : null;
      const quantityRaw =
        typeof record.quantity === 'number' && Number.isFinite(record.quantity)
          ? Math.floor(record.quantity)
          : 0;

      if (!slug || !formatLabel || quantityRaw <= 0) continue;

      const sku = getSkuBySlug(slug);
      if (!sku) continue;

      const format = sku.formats.find((fmt) => fmt.label === formatLabel);
      if (!format) continue;

      const key = `${sku.id}:${format.label}`;
      const existing = merged.get(key);
      if (existing) {
        existing.quantity += quantityRaw;
      } else {
        merged.set(key, {
          key,
          skuId: sku.id,
          slug: sku.slug,
          name: sku.name,
          formatLabel: format.label,
          weightGrams: format.weightGrams,
          unitPriceEur: format.priceEur,
          quantity: quantityRaw,
          accentTint: sku.accentTint,
          contentColor: sku.contentColor,
        });
      }
    }

    return Array.from(merged.values());
  } catch {
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore cleanup failures.
    }
    return [];
  }
}

export interface CartState {
  items: CartItem[];
  isOpen: boolean;
  hasHydrated: boolean;
  hydrateFromStorage: () => void;
  syncFromStorage: () => void;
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
  hasHydrated: false,

  hydrateFromStorage: () => {
    if (get().hasHydrated || typeof window === 'undefined') return;
    const restored = readCartFromStorage();
    set({ items: restored, hasHydrated: true });
  },

  syncFromStorage: () => {
    if (typeof window === 'undefined') return;
    const restored = readCartFromStorage();
    set({ items: restored, hasHydrated: true });
  },

  addItem: (sku, formatIndex, quantity = 1) => {
    if (quantity <= 0) return;
    const format = sku.formats[formatIndex];
    const key = `${sku.id}:${format.label}`;

    set((state) => {
      const existing = state.items.find((item) => item.key === key);
      const nextItems = existing
        ? state.items.map((item) =>
            item.key === key
              ? { ...item, quantity: item.quantity + quantity }
              : item
          )
        : [
            ...state.items,
            {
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
            },
          ];

      writeCartToStorage(nextItems);
      return { items: nextItems, hasHydrated: true };
    });
  },

  removeItem: (key) => {
    set((state) => {
      const nextItems = state.items.filter((item) => item.key !== key);
      writeCartToStorage(nextItems);
      return { items: nextItems };
    });
  },

  updateQuantity: (key, quantity) => {
    if (quantity <= 0) {
      get().removeItem(key);
      return;
    }
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.key === key ? { ...item, quantity } : item
      );
      writeCartToStorage(nextItems);
      return { items: nextItems };
    });
  },

  openDrawer: () => set({ isOpen: true }),
  closeDrawer: () => set({ isOpen: false }),
  toggleDrawer: () => set((state) => ({ isOpen: !state.isOpen })),
  clearCart: () => {
    writeCartToStorage([]);
    set({ items: [] });
  },

  getSubtotal: () =>
    get().items.reduce(
      (sum, item) => sum + item.unitPriceEur * item.quantity,
      0
    ),

  getItemCount: () =>
    get().items.reduce((sum, item) => sum + item.quantity, 0),
}));
