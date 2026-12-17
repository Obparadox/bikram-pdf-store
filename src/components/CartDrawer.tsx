import { useTranslate } from '../language';
import React from 'react';
import { BookItem } from '../data/storeData';
import { BookCover } from './BookCover';
import { X, Trash2, ShoppingBag, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';

interface CartDrawerProps {
  isOpen: boolean;
  items: BookItem[];
  isSignedIn?: boolean;
  buyNowEnabled?: boolean;
  onClose: () => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onCheckoutAll: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  isSignedIn = false,
  buyNowEnabled = true,
  onClose,
  onRemoveItem,
  onClearCart,
  onCheckoutAll,
}) => {
  const tr = useTranslate();
  if (!isOpen) return null;

  const totalMrp = items.reduce((sum, b) => sum + b.mrp, 0);
  const totalPrice = items.reduce((sum, b) => sum + b.price, 0);
  const totalSaved = Math.max(0, totalMrp - totalPrice);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr("Shopping cart")}
      className="fixed inset-0 z-50 overflow-hidden"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-serif font-bold text-slate-900 dark:text-white leading-none">
                  {tr("Shopping Cart")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {items.length} {tr("digital")} {items.length === 1 ? tr("edition") : tr("editions")} {tr("selected")}
                  {isSignedIn ? ' · Cloud Synced' : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart drawer"
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto p-6">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400 dark:text-slate-500 mb-4">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <h3 className="text-base font-serif font-bold text-slate-900 dark:text-white mb-1">
                  {tr("Your cart is empty")}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs max-w-[240px] mb-6 leading-relaxed">
                  {tr("Explore our digital PDF editions and add books to your cart for instant checkout.")}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  {tr("Browse Catalogue")}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {tr("Selected Editions")}
                  </span>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{tr("Clear Cart")}</span>
                  </button>
                </div>

                {items.map((book) => (
                  <div
                    key={book.id}
                    className="flex gap-3.5 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700 transition-colors group"
                  >
                    <div className="w-14 shrink-0">
                      <BookCover book={book} size="sm" />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider mb-0.5">
                          {tr(book.category)} · {book.pages}p
                        </div>
                        <h4 className="text-sm font-serif font-semibold text-slate-900 dark:text-white truncate">
                          {book.title}
                        </h4>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white text-sm">
                            ₹{book.price}
                          </span>
                          {book.mrp > book.price && (
                            <span className="text-xs font-mono tabular-nums text-slate-400 line-through">
                              ₹{book.mrp}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(book.id)}
                          aria-label={`Remove ${book.title} from cart`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Summary */}
          {items.length > 0 && (
            <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 space-y-4">
              {totalSaved > 0 && (
                <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Instant Bundle Savings
                  </span>
                  <span className="font-mono font-bold tabular-nums">-₹{totalSaved}</span>
                </div>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-500 dark:text-slate-400 text-xs">
                  <span>{tr("Total MRP (")}{items.length} {tr("items)")}</span>
                  <span className="line-through font-mono tabular-nums">₹{totalMrp}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <span>{tr("Payable Total")}</span>
                  <span className="font-mono tabular-nums text-lg">₹{totalPrice}</span>
                </div>
              </div>

              {buyNowEnabled ? (
                <button
                  type="button"
                  onClick={onCheckoutAll}
                  className="w-full py-3.5 px-4 bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer text-sm"
                >
                  <span>{tr("Proceed to Secure Checkout")}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-full py-3 px-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-semibold text-center">
                  Online Buy Now checkout is currently paused by the store administrator. Open any book card to check WhatsApp Booking availability.
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>PayU Gateway · UPI QR · Instant Verified PDF Unlock</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
