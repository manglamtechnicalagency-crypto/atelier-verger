'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useCartStore } from '@/lib/cart-store';

function formatEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

export function CartDrawer() {
  const items = useCartStore((s) => s.items);
  const isOpen = useCartStore((s) => s.isOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPriceEur * item.quantity,
    0
  );
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeDrawer]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end pointer-events-auto"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close shopping bag backdrop"
        onClick={closeDrawer}
        className="fixed inset-0 bg-ink/40"
      />

      {/* Right drawer panel */}
      <aside
        data-cart-drawer
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-hairline bg-cream text-ink"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              Selection
            </p>
            <h2 className="mt-0.5 font-serif text-2xl text-ink">
              Shopping Bag ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close bag"
            className="rounded-full border border-ink/25 px-3.5 py-1 text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-cream"
          >
            Close
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <p className="font-serif text-2xl text-ink">
                Your selection is empty
              </p>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-ink-muted">
                Choose a 250g tasting jar or 380g pantry jar from the seasonal
                catalog to assemble an inquiry list.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {items.map((item) => (
                <li key={item.key} className="py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <span
                        className="mt-1 h-8 w-5 rounded-sm border border-ink/20 shrink-0"
                        style={{ backgroundColor: item.contentColor }}
                        aria-hidden="true"
                      />
                      <div>
                        <Link
                          href={`/product/${item.slug}`}
                          onClick={closeDrawer}
                          className="font-serif text-xl leading-tight text-ink transition-colors hover:text-terracotta"
                        >
                          {item.name}
                        </Link>
                        <div className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                          <span className="rounded-full border border-ink/20 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-ink">
                            {item.formatLabel}
                          </span>
                          <span className="tabular-nums">
                            {formatEur(item.unitPriceEur)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-medium tabular-nums text-sm text-ink">
                      {formatEur(item.unitPriceEur * item.quantity)}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-full border border-ink/25">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          updateQuantity(item.key, item.quantity - 1)
                        }
                        className="px-3 py-1 text-sm text-ink transition-colors hover:bg-ink/5"
                      >
                        −
                      </button>
                      <span
                        data-testid="cart-item-qty"
                        className="min-w-[2rem] text-center text-xs font-medium tabular-nums"
                      >
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() =>
                          updateQuantity(item.key, item.quantity + 1)
                        }
                        className="px-3 py-1 text-sm text-ink transition-colors hover:bg-ink/5"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      className="text-[11px] uppercase tracking-[0.14em] text-ink-muted underline underline-offset-4 transition-colors hover:text-terracotta"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer / Subtotal */}
        <div className="border-t border-hairline bg-cream px-6 py-5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-[0.18em] text-ink-muted">
              Subtotal
            </span>
            <span
              data-testid="cart-subtotal"
              className="font-serif text-2xl tabular-nums text-ink"
            >
              {formatEur(subtotal)}
            </span>
          </div>

          <p className="mt-3 border-t border-hairline pt-3 text-xs leading-relaxed text-ink-muted">
            Atelier catalog preview — orders prepared by direct inquiry
          </p>

          <a
            href="mailto:atelier@atelierverger.fr?subject=Atelier%20Verger%20Catalog%20Inquiry"
            className="mt-3 block w-full rounded-full border border-ink bg-ink px-5 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
          >
            Inquire with Atelier
          </a>
        </div>
      </aside>
    </div>
  );
}
