'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import type { CartItem } from '@/lib/cart-store';

function formatEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

interface BagViewProps {
  items: CartItem[];
  subtotal: number;
  onClose: () => void;
  onExplore: () => void;
  onStartInquiry: () => void;
  onUpdateQuantity: (key: string, qty: number) => void;
  onRemoveItem: (key: string) => void;
}

export function CartBagView({
  items,
  subtotal,
  onClose,
  onExplore,
  onStartInquiry,
  onUpdateQuantity,
  onRemoveItem,
}: BagViewProps) {
  return (
    <>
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
                      className="h-16 w-10 shrink-0 bg-contain bg-center bg-no-repeat"
                      style={{
                        backgroundImage: `url(/jars/${item.skuId}-${item.formatLabel}.webp)`,
                      }}
                      aria-hidden="true"
                    />
                    <div>
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={onClose}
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
                      onClick={() => onUpdateQuantity(item.key, item.quantity - 1)}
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
                      onClick={() => onUpdateQuantity(item.key, item.quantity + 1)}
                      className="px-3 py-1 text-sm text-ink transition-colors hover:bg-ink/5"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.key)}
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
          {items.length === 0
            ? 'Select at least one preserve jar before preparing an inquiry.'
            : 'Catalog preview — orders prepared by direct inquiry.'}
        </p>

        {items.length === 0 ? (
          <button
            type="button"
            onClick={onExplore}
            className="mt-3 block w-full rounded-full border border-ink bg-ink px-5 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
          >
            Explore Preserves
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartInquiry}
            className="mt-3 block w-full rounded-full border border-ink bg-ink px-5 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
          >
            Send an inquiry
          </button>
        )}
      </div>
    </>
  );
}

interface InquiryViewProps {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  name: string;
  email: string;
  message: string;
  formError: string | null;
  copied: boolean;
  onNameChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onMessageChange: (v: string) => void;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCopy: () => void;
}

export function CartInquiryView({
  items,
  totalCount,
  subtotal,
  name,
  email,
  message,
  formError,
  copied,
  onNameChange,
  onEmailChange,
  onMessageChange,
  onBack,
  onSubmit,
  onCopy,
}: InquiryViewProps) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-1 flex-col overflow-hidden"
    >
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-ink"
        >
          ← Back to Bag
        </button>

        <div className="border border-hairline bg-cream p-4">
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-muted">
              Order Summary ({totalCount} {totalCount === 1 ? 'jar' : 'jars'})
            </span>
            <span className="font-serif text-lg tabular-nums text-ink">
              {formatEur(subtotal)}
            </span>
          </div>
          <ul
            data-testid="inquiry-summary-list"
            className="mt-2.5 space-y-1.5 text-xs text-ink"
          >
            {items.map((item) => (
              <li
                key={item.key}
                className="flex items-baseline justify-between gap-3"
              >
                <span>
                  {item.name} ({item.formatLabel.toUpperCase()}) ×{' '}
                  {item.quantity}
                </span>
                <span className="tabular-nums text-ink-muted">
                  {formatEur(item.unitPriceEur * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <label
            htmlFor="inquiry-name"
            className="block text-[11px] uppercase tracking-[0.16em] text-ink-muted"
          >
            Name *
          </label>
          <input
            id="inquiry-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Claire Moreau"
            className="mt-1.5 w-full border border-ink/25 bg-cream px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="inquiry-email"
            className="block text-[11px] uppercase tracking-[0.16em] text-ink-muted"
          >
            Email *
          </label>
          <input
            id="inquiry-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder="claire@example.com"
            className="mt-1.5 w-full border border-ink/25 bg-cream px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="inquiry-message"
            className="block text-[11px] uppercase tracking-[0.16em] text-ink-muted"
          >
            Message (Optional)
          </label>
          <textarea
            id="inquiry-message"
            name="message"
            rows={3}
            value={message}
            onChange={(e) => onMessageChange(e.target.value)}
            placeholder="Delivery window, cellar allocation notes, or gift packaging..."
            className="mt-1.5 w-full resize-none border border-ink/25 bg-cream px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink focus:outline-none"
          />
        </div>

        {formError && (
          <p role="alert" className="text-xs font-medium text-terracotta">
            {formError}
          </p>
        )}
      </div>

      <div className="border-t border-hairline bg-cream px-6 py-5 space-y-2.5">
        <button
          type="submit"
          className="block w-full rounded-full border border-terracotta bg-terracotta px-5 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-ink hover:bg-ink"
        >
          Submit Inquiry
        </button>
        <button
          type="button"
          onClick={onCopy}
          className="block w-full rounded-full border border-ink/30 bg-cream px-5 py-2 text-center text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
        >
          {copied ? 'Copied Order Summary' : 'Copy Order Summary'}
        </button>
      </div>
    </form>
  );
}

interface SubmittedViewProps {
  customerName: string;
  submittedSummary: string;
  mailtoHref: string;
  copied: boolean;
  onCopy: () => void;
  onDone: () => void;
}

export function CartSubmittedView({
  customerName,
  submittedSummary,
  mailtoHref,
  copied,
  onCopy,
  onDone,
}: SubmittedViewProps) {
  return (
    <div className="flex flex-1 flex-col justify-between px-6 py-6 overflow-y-auto">
      <div className="space-y-4">
        <p className="font-serif text-2xl leading-snug text-ink">
          Your inquiry is ready for {customerName || 'your kitchen'}.
        </p>
        <p className="text-xs leading-relaxed text-ink-muted">
          Copy the formatted summary below or open your mail client to send
          directly to <span className="text-ink">hello@copperwoodpantry.com</span>.
        </p>

        <pre
          data-testid="inquiry-submitted-summary"
          className="whitespace-pre-wrap border border-hairline bg-cream p-4 font-sans text-xs leading-relaxed text-ink"
        >
          {submittedSummary}
        </pre>
      </div>

      <div className="mt-6 space-y-2.5 border-t border-hairline pt-5">
        <button
          type="button"
          onClick={onCopy}
          className="block w-full rounded-full border border-ink bg-ink px-5 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
        >
          {copied ? 'Copied Order Summary' : 'Copy Order Summary'}
        </button>
        <a
          href={mailtoHref}
          className="block w-full rounded-full border border-ink/30 bg-cream px-5 py-2 text-center text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
        >
          Open in Email App
        </a>
        <button
          type="button"
          onClick={onDone}
          className="block w-full py-1.5 text-center text-[11px] uppercase tracking-[0.16em] text-ink-muted underline underline-offset-4 hover:text-ink"
        >
          Done
        </button>
      </div>
    </div>
  );
}
