'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useCartStore, type CartItem } from '@/lib/cart-store';
import { useDrawerFocusTrap } from '@/hooks/useDrawerFocusTrap';
import {
  CartBagView,
  CartInquiryView,
  CartSubmittedView,
} from './CartDrawerViews';

function formatEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

type DrawerView = 'bag' | 'inquiry' | 'submitted';

function buildOrderSummaryText(
  items: CartItem[],
  subtotal: number,
  customer?: { name: string; email: string; message?: string }
): string {
  const lines = [
    'COPPERWOOD — Preserves Inquiry',
    '-----------------------------------',
    ...items.map(
      (item) =>
        `• ${item.name} (${item.formatLabel.toUpperCase()}) × ${item.quantity} — ${formatEur(
          item.unitPriceEur * item.quantity
        )}`
    ),
    '-----------------------------------',
    `Subtotal: ${formatEur(subtotal)}`,
  ];

  if (customer) {
    lines.push('', `Name: ${customer.name}`, `Email: ${customer.email}`);
    if (customer.message?.trim()) {
      lines.push(`Notes: ${customer.message.trim()}`);
    }
  }

  return lines.join('\n');
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CartDrawer() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const isOpen = useCartStore((s) => s.isOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);

  const [view, setView] = useState<DrawerView>('bag');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<string>('');
  const drawerPanelRef = useRef<HTMLElement | null>(null);

  const handleClose = () => {
    setCopied(false);
    setFormError(null);
    if (view === 'submitted') {
      setView('bag');
    }
    closeDrawer();
  };

  useDrawerFocusTrap({
    isOpen,
    containerRef: drawerPanelRef,
    onClose: handleClose,
    fallbackTriggerSelector: '[data-bag-trigger]',
  });

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPriceEur * item.quantity,
    0
  );
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const orderSummaryText = useMemo(
    () => buildOrderSummaryText(items, subtotal),
    [items, subtotal]
  );

  const activeView: DrawerView =
    items.length === 0 && view === 'inquiry' ? 'bag' : view;

  if (!isOpen) {
    return null;
  }

  const handleExplorePreserves = () => {
    handleClose();
    if (window.location.pathname !== '/') {
      router.push('/');
    }
  };

  const handleCopySummary = async (textToCopy: string) => {
    const ok = await copyTextSafely(textToCopy);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSubmitInquiry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFormError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setFormError(null);
    const refCode = `AV-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${String(
      totalCount
    ).padStart(2, '0')}`;
    const fullSummary = buildOrderSummaryText(items, subtotal, {
      name: trimmedName,
      email: trimmedEmail,
      message,
    });

    setSubmittedRef(refCode);
    setSubmittedSummary(fullSummary);
    setView('submitted');
    clearCart();
  };

  const mailtoHref = `mailto:hello@copperwoodpantry.com?subject=${encodeURIComponent(
    'Copperwood Catalog Inquiry'
  )}&body=${encodeURIComponent(
    activeView === 'submitted' ? submittedSummary : orderSummaryText
  )}`;

  const subtitle =
    activeView === 'inquiry'
      ? 'Direct Allocation'
      : activeView === 'submitted'
        ? 'Inquiry Recorded'
        : 'Selection';
  const heading =
    activeView === 'inquiry'
      ? 'Prepare Inquiry'
      : activeView === 'submitted'
        ? `Reference ${submittedRef ?? ''}`
        : `Shopping Bag (${totalCount})`;

  return (
    <div
      id="atelier-bag-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end pointer-events-auto"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close shopping bag backdrop"
        onClick={handleClose}
        className="fixed inset-0 bg-ink/40"
      />

      <aside
        ref={drawerPanelRef}
        tabIndex={-1}
        data-cart-drawer
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-hairline bg-cream text-ink focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              {subtitle}
            </p>
            <h2 className="mt-0.5 font-serif text-2xl text-ink">{heading}</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag"
            className="rounded-full border border-ink/25 px-3.5 py-1 text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-cream"
          >
            Close
          </button>
        </div>

        {activeView === 'bag' && (
          <CartBagView
            items={items}
            subtotal={subtotal}
            onClose={handleClose}
            onExplore={handleExplorePreserves}
            onStartInquiry={() => setView('inquiry')}
            onUpdateQuantity={updateQuantity}
            onRemoveItem={removeItem}
          />
        )}

        {activeView === 'inquiry' && (
          <CartInquiryView
            items={items}
            totalCount={totalCount}
            subtotal={subtotal}
            name={name}
            email={email}
            message={message}
            formError={formError}
            copied={copied}
            onNameChange={setName}
            onEmailChange={setEmail}
            onMessageChange={setMessage}
            onBack={() => {
              setFormError(null);
              setView('bag');
            }}
            onSubmit={handleSubmitInquiry}
            onCopy={() => handleCopySummary(orderSummaryText)}
          />
        )}

        {activeView === 'submitted' && (
          <CartSubmittedView
            customerName={name.trim()}
            submittedSummary={submittedSummary}
            mailtoHref={mailtoHref}
            copied={copied}
            onCopy={() => handleCopySummary(submittedSummary)}
            onDone={handleClose}
          />
        )}
      </aside>
    </div>
  );
}
