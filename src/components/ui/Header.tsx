'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ATELIER_CATALOG } from '@/config/catalog';
import { CART_STORAGE_KEY, useCartStore } from '@/lib/cart-store';
import { useDrawerFocusTrap } from '@/hooks/useDrawerFocusTrap';

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const menuPanelRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const itemCount = useCartStore((s) =>
    s.items.reduce((sum, item) => sum + item.quantity, 0)
  );
  const isBagOpen = useCartStore((s) => s.isOpen);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useDrawerFocusTrap({
    isOpen: menuOpen,
    containerRef: menuPanelRef,
    onClose: closeMenu,
    fallbackTriggerSelector: '[data-menu-trigger]',
  });

  useEffect(() => {
    const store = useCartStore.getState();
    store.hydrateFromStorage();

    const onStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY || event.key === null) {
        useCartStore.getState().syncFromStorage();
      }
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const syncScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);

  return (
    <>
      <header
        style={{ backgroundColor: 'rgba(243, 240, 233, 0.92)' }}
        className={`fixed inset-x-0 top-0 z-40 h-[53px] border-b backdrop-blur-md pointer-events-auto transition-[border-color] duration-200 ${
          isScrolled ? 'border-ink/12' : 'border-transparent'
        }`}
      >
        <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6 md:px-10">
          {/* Left editorial micro-index */}
          <div className="hidden sm:flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
            <span className="hidden sm:inline">N° 06</span>
            <span className="hidden md:inline text-ink/30">·</span>
            <span className="hidden md:inline">Small-Batch Pantry</span>
          </div>

          {/* Centered fine-line jar mark + ATELIER VERGER wordmark */}
          <Link
            href="/"
            className="group inline-flex items-center gap-1.5 sm:gap-2.5 text-ink transition-opacity hover:opacity-75"
            aria-label="COPPERWOOD Home"
          >
            <svg
              width="20"
              height="24"
              viewBox="0 0 20 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="5"
                y="1.5"
                width="10"
                height="2.8"
                rx="0.8"
                stroke="#1C1B18"
                strokeWidth="1.2"
              />
              <path
                d="M6 4.5H14L15.8 7.5V20.5C15.8 21.6 14.9 22.5 13.8 22.5H6.2C5.1 22.5 4.2 21.6 4.2 20.5V7.5L6 4.5Z"
                stroke="#1C1B18"
                strokeWidth="1.2"
              />
              <line
                x1="4.5"
                y1="11.5"
                x2="15.5"
                y2="11.5"
                stroke="#C64B32"
                strokeWidth="1"
              />
              <line
                x1="4.5"
                y1="16.5"
                x2="15.5"
                y2="16.5"
                stroke="#1C1B18"
                strokeOpacity="0.4"
                strokeWidth="0.8"
              />
            </svg>
            <span className="font-serif text-[clamp(12px,4vw,16px)] font-medium uppercase tracking-[0.08em] sm:tracking-[0.16em] sm:text-lg">
              COPPERWOOD
            </span>
          </Link>

          {/* Top-right MENU pill + BAG counter */}
          <div className="flex items-center justify-end gap-2 sm:gap-3">
            <button
              type="button"
              data-menu-trigger
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-controls="atelier-menu-drawer"
              className="rounded-full border border-ink/25 bg-cream px-2 sm:px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
            >
              MENU
            </button>
            <button
              type="button"
              data-bag-trigger
              onClick={openDrawer}
              aria-expanded={isBagOpen}
              aria-controls="atelier-bag-drawer"
              aria-label={`Open shopping bag, ${itemCount} items`}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-2 sm:px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
            >
              <span>BAG</span>
              <span
                data-testid="cart-badge-count"
                className="inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-cream/15 px-1 text-[10px] tabular-nums"
              >
                {itemCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Navigation Drawer */}
      {menuOpen && (
        <div
          id="atelier-menu-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Copperwood navigation menu"
          className="fixed inset-0 z-50 flex justify-end pointer-events-auto"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close menu backdrop"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-ink/35"
          />

          <div
            ref={menuPanelRef}
            tabIndex={-1}
            data-nav-drawer
            className="relative z-10 flex h-full w-full max-w-md flex-col justify-between border-l border-hairline bg-cream p-6 sm:p-8 overflow-y-auto focus:outline-none"
          >
            <div>
              <div className="flex items-center justify-between border-b border-hairline pb-4">
                <span className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
                  Catalog Index
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded-full border border-ink/25 px-2 sm:px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-cream"
                >
                  Close
                </button>
              </div>

              <nav aria-label="Catalog navigation">
                <div className="mt-6 border-b border-hairline pb-5">
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="group flex items-baseline justify-between py-1 font-serif text-3xl text-ink transition-colors hover:text-terracotta"
                  >
                    <span>The Collection</span>
                    <span className="font-sans text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                      00
                    </span>
                  </Link>
                </div>

                <p className="mt-6 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
                  Six Seasonal Preserves
                </p>

                <ul className="mt-3 divide-y divide-hairline">
                  {ATELIER_CATALOG.map((sku, idx) => {
                    const href = `/product/${sku.slug}`;
                    const isActive = pathname === href;
                    return (
                      <li key={sku.id}>
                        <Link
                          href={href}
                          onClick={() => setMenuOpen(false)}
                          className="group flex items-center justify-between py-3 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-ink/20 shrink-0"
                              style={{ backgroundColor: sku.contentColor }}
                              aria-hidden="true"
                            />
                            <div>
                              <div
                                className={`font-serif text-xl leading-tight transition-colors group-hover:text-terracotta ${
                                  isActive ? 'text-terracotta' : 'text-ink'
                                }`}
                              >
                                {sku.name}
                              </div>
                              <div className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                                {sku.category} · {sku.origin}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] tabular-nums tracking-[0.14em] text-ink-muted">
                            0{idx + 1}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            <div className="mt-8 border-t border-hairline pt-5 text-xs leading-relaxed text-ink-muted">
              <p className="font-medium uppercase tracking-[0.16em] text-ink">
                Copperwood — Orchard House
              </p>
              <p className="mt-1">
                14 Orchard Lane, 54000 Nancy, France. Open copper-basin
                preserves prepared in small seasonal lots.
              </p>
              <a
                href="mailto:hello@copperwoodpantry.com"
                className="mt-2 inline-block border-b border-ink/40 pb-0.5 text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:border-terracotta hover:text-terracotta"
              >
                hello@copperwoodpantry.com
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
