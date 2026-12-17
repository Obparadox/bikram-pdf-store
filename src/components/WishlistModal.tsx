import { useTranslate } from '../language';
import React from 'react';
import { BookItem } from '../data/storeData';
import { BookCover } from './BookCover';
import { X, Heart, ShoppingBag, Trash2, Check } from 'lucide-react';

interface WishlistModalProps {
  isOpen: boolean;
  items: BookItem[];
  cartIds: string[];
  onClose: () => void;
  onPreviewBook: (id: string) => void;
  onMoveToCart: (book: BookItem) => void | Promise<void>;
  onRemoveFromWishlist: (id: string) => void | Promise<void>;
  onMoveAllToCart: () => void | Promise<void>;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  isOpen,
  items,
  cartIds,
  onClose,
  onPreviewBook,
  onMoveToCart,
  onRemoveFromWishlist,
  onMoveAllToCart,
}) => {
  const tr = useTranslate();
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr("Saved Wishlist")}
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
              <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200/70 dark:border-rose-500/30 flex items-center justify-center">
                <Heart className="w-4 h-4 fill-current" />
              </div>
              <div>
                <h2 className="text-base font-serif font-bold text-slate-900 dark:text-white leading-none">
                  {tr("Saved Wishlist")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {items.length} {items.length === 1 ? tr("edition") : tr("editions")} bookmarked
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close wishlist"
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Wishlist Items */}
          <div className="flex-1 overflow-y-auto p-6">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 bg-rose-50 dark:bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-400 mb-4">
                  <Heart className="w-7 h-7" />
                </div>
                <h3 className="text-base font-serif font-bold text-slate-900 dark:text-white mb-1">
                  {tr("Your wishlist is empty")}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs max-w-[240px] mb-6 leading-relaxed">
                  Tap the heart icon on any book card to save editions for later reading and price-drop tracking.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  {tr("Explore Books")}
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {items.map((book) => {
                  const inCart = cartIds.includes(book.id);
                  return (
                    <div
                      key={book.id}
                      className="flex gap-3.5 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700 transition-colors group"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPreviewBook(book.id);
                        }}
                        className="w-14 shrink-0 text-left cursor-pointer"
                      >
                        <BookCover book={book} size="sm" />
                      </button>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <div className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider mb-0.5">
                              {tr(book.category)} · {book.pages}p
                            </div>
                            <button
                              type="button"
                              onClick={() => void onRemoveFromWishlist(book.id)}
                              aria-label={`Remove ${book.title} from wishlist`}
                              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPreviewBook(book.id);
                            }}
                            className="text-left w-full cursor-pointer"
                          >
                            <h4 className="text-sm font-serif font-semibold text-slate-900 dark:text-white truncate hover:text-indigo-600 dark:hover:text-indigo-400">
                              {book.title}
                            </h4>
                          </button>
                        </div>
                        <div className="flex items-center justify-between mt-2.5">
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
                            onClick={() => void onMoveToCart(book)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                              inCart
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                                : 'bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white'
                            }`}
                          >
                            {inCart ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>{tr("In Cart")}</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>{tr("Move to Cart")}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => void onMoveAllToCart()}
                className="w-full py-3.5 px-4 bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer text-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{tr("Add All Saved Books to Cart")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
