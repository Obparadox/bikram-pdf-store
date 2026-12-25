import { FestivalSnow } from "./FestivalSnow";
import { useTranslate, LanguageSelector } from '../language';
import React, { useRef, useEffect } from 'react';
import {
  ShoppingBag,
  Heart,
  Search,
  Menu,
  X,
  User as UserIcon,
  LogOut,
  Package,
  Shield,
  BookOpen,
  Sun,
  Moon,
  Sparkles,
  Download,
  Bell,
} from 'lucide-react';
import { User } from 'firebase/auth';

interface NavbarProps {
  showCspLink?: boolean;
  showSmartToolsLink?: boolean;
  categories: string[];
  categoryCounts: Record<string, number>;
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  cartCount: number;
  wishlistCount: number;
  ordersCount: number;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenOrders: () => void;
  onOpenDownloads?: () => void;
  onOpenAlerts?: () => void;
  onOpenProfile?: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isManagerOpen: boolean;
  onToggleManager: () => void;
  isMobileMenuOpen: boolean;
  onSetMobileMenuOpen: (open: boolean) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  showCspLink = true,
  showSmartToolsLink = true,
  categories,
  categoryCounts,
  activeCategory,
  onSelectCategory,
  cartCount,
  wishlistCount,
  ordersCount,
  onOpenCart,
  onOpenWishlist,
  onOpenOrders,
  onOpenDownloads,
  onOpenAlerts,
  onOpenProfile,
  searchQuery,
  onSearchChange,
  isManagerOpen,
  onToggleManager,
  isMobileMenuOpen,
  onSetMobileMenuOpen,
  isDarkMode,
  onToggleDarkMode,
  user,
  isAdmin,
  onSignIn,
  onSignOut,
}) => {
  const tr = useTranslate();
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors duration-200">
      {/* Editorial Top Strip */}
      <div className="bg-slate-900 dark:bg-slate-950 text-slate-300 text-[11px] py-1.5 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex flex-1 items-center gap-2 truncate">
            <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="truncate">
              {tr("PDF delivery after verification · Official IIBF Certified Banking & CSC Centre (Gumki, WB)")}
            </span>
          </div>
          <a className="shrink-0 font-bold text-amber-300 hover:underline" href="#offers">{tr("Offers")}</a>
          <FestivalSnow />
          <LanguageSelector />
          <div className="hidden md:flex items-center gap-4 shrink-0 text-slate-400">
            <a className="xl:hidden" href="#catalogSection">{tr("Catalogue")}</a>
            {showCspLink && <a className="xl:hidden" href="#servicesSection">{tr("CSP Services")}</a>}
            {showSmartToolsLink && <a className="xl:hidden" href="#smartToolsSection">{tr("Smart Tools")}</a>}
            <button
              type="button"
              onClick={onOpenDownloads || onOpenOrders}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {tr("My PDF Downloads")}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 sm:h-[68px] gap-3 sm:gap-5">
          {/* Brand Logo */}
          <a
            href="#top"
            aria-label={tr("Bikram PDF Home")}
            className="flex items-center gap-2 min-w-0 group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-indigo-600 flex items-center justify-center text-white shadow-xs group-hover:bg-indigo-700 dark:group-hover:bg-indigo-500 transition-colors">
              <BookOpen className="w-5 h-5 text-amber-300 dark:text-white" />
            </div>
            <div>
              <div className="font-serif font-bold text-lg sm:text-xl leading-none text-slate-900 dark:text-white tracking-tight">
                Bikram <span className="text-indigo-700 dark:text-indigo-400">PDF</span>
              </div>
              <div className="hidden min-[380px]:block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mt-1">
                {tr("Digital Bookstore")}
              </div>
            </div>
          </a>

          {/* Primary Navigation Links */}
          <nav
            aria-label={tr("Main navigation")}
            className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300 shrink-0"
          >
            <a
              href="#catalogSection"
              className="hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors py-1"
            >
              {tr("Catalogue")}
            </a>
            <a
              href="#popularCategories"
              className="hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors py-1"
            >
              {tr("Subjects")}
            </a>
            {showCspLink && (
              <a
                href="#servicesSection"
                className="hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors py-1"
              >
                {tr("CSP Services")}
              </a>
            )}
            {showSmartToolsLink && (
              <a
                href="#smartToolsSection"
                className="hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors py-1"
              >
                {tr("Smart Tools")}
              </a>
            )}
          </nav>

          {/* Search Bar (Desktop & Tablet) */}
          <div className="hidden md:flex min-w-0 flex-1 max-w-md mx-2">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-slate-400 dark:text-slate-500" />
              </div>
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={tr("Search books, subjects, or exams...")}
                aria-label={tr("Search books by title, category, or keyword")}
                className="block w-full pl-10 pr-14 py-2 bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 dark:focus:border-indigo-500 transition-all"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={tr("Clear search")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded">
                    /
                  </kbd>
                </div>
              )}
            </div>
          </div>

          {/* Right Action Cluster */}
          <div className="hidden md:flex items-center gap-1.5">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={isDarkMode ? tr("Switch to light mode") : tr("Switch to dark mode")}
              title={isDarkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="p-2.5 text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Wishlist Button */}
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={tr("Open wishlist")}
              title={tr("Saved Wishlist")}
              className="relative p-2.5 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1.5 bg-rose-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            {/* Customer Hub (Orders, Downloads & Alerts) */}
            <button
              type="button"
              onClick={onOpenOrders}
              title="Customer Hub: Orders, Downloads & Alerts"
              className="relative px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Package className="w-4 h-4" />
              <span className="hidden xl:inline">{tr("Customer Hub")}</span>
              {ordersCount > 0 && (
                <span className="bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums">
                  {ordersCount}
                </span>
              )}
            </button>

            {/* Admin Console Button */}
            {isAdmin && (
              <button
                type="button"
                onClick={onToggleManager}
                title={tr("Owner & Admin Console")}
                className={`px-3 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer border ${
                  isManagerOpen
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 border-amber-200/80 dark:border-amber-500/30'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{tr("Admin")}</span>
              </button>
            )}

            {/* Cart Button */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={tr("Open shopping cart")}
              className="flex items-center gap-2 bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{tr("Cart")}</span>
              <span className="bg-white/20 text-white px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums">
                {cartCount}
              </span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

            {/* User Account */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenProfile || onOpenOrders}
                  title={`Signed in as ${user.displayName || user.email}`}
                  className="flex items-center gap-2 py-1 px-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-700"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs">
                      {user.displayName ? user.displayName[0].toUpperCase() : 'U'}
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label={tr("Sign out")}
                  title={tr("Sign Out")}
                  className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-400 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-500/40 bg-white dark:bg-slate-800 transition-all cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>{tr("Sign In")}</span>
              </button>
            )}
          </div>

          {/* Mobile Quick Controls */}
          <div className="flex items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={isDarkMode ? tr("Switch to light mode") : tr("Switch to dark mode")}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              {isDarkMode ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenOrders}
              aria-label={tr("Open Customer Hub")}
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              <Package className="w-5 h-5" />
              {ordersCount > 0 && (
                <span className="absolute top-1 right-1 bg-indigo-600 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {ordersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={tr("Open cart")}
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 bg-slate-900 dark:bg-indigo-600 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSetMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? tr("Close menu") : tr("Open menu")}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden pb-3">
          <div className="relative w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-slate-400" />
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={tr("Search books, categories, or subjects...")}
              aria-label={tr("Search books")}
              className="block w-full pl-10 pr-9 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={tr("Clear search")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 pt-2 pb-5 space-y-2.5 shadow-xl">
          <nav className="flex flex-wrap gap-4 py-2 text-sm font-semibold" onClick={() => onSetMobileMenuOpen(false)}>
            <a href="#offers">{tr("Offers")}</a>
            <a href="#catalogSection">{tr("Catalogue")}</a>
            {showCspLink && <a href="#servicesSection">{tr("CSP Services")}</a>}
            {showSmartToolsLink && <a href="#smartToolsSection">{tr("Smart Tools")}</a>}
          </nav>
          {/* Quick Category Pills in Mobile Menu */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 border-b border-slate-100 dark:border-slate-800">
            {categories.map((cat) => {
              const active = cat === activeCategory;
              const count = categoryCounts[cat] ?? 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat);
                    onSetMobileMenuOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cat === 'All' ? tr("All Books") : tr(cat)} ({count})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenWishlist();
              onSetMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              <Heart className="w-4 h-4 text-rose-500" />
              <span>{tr("Saved Wishlist")}</span>
            </div>
            <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full text-xs font-bold">
              {wishlistCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenOrders();
              onSetMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              <Package className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{tr("Customer Hub (Orders & Tracking)")}</span>
            </div>
            <span className="bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full text-xs font-bold">
              {ordersCount}
            </span>
          </button>

          {onOpenDownloads && (
            <button
              type="button"
              onClick={() => {
                onOpenDownloads();
                onSetMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="flex items-center gap-3">
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{tr("My PDF Downloads")}</span>
              </div>
            </button>
          )}

          {onOpenAlerts && (
            <button
              type="button"
              onClick={() => {
                onOpenAlerts();
                onSetMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="flex items-center gap-3">
                <Bell className="w-4 h-4 text-amber-500" />
                <span>{tr("Price Alerts & CSP Requests")}</span>
              </div>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                onToggleManager();
                onSetMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-900/20"
            >
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>{tr("Owner & Admin Console")}</span>
              </div>
            </button>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            {user ? (
              <div className="flex items-center justify-between px-3 py-2">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-8 h-8 rounded-full"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold">
                      {user.displayName ? user.displayName[0].toUpperCase() : 'U'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {user.displayName || 'Reader'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onSetMobileMenuOpen(false);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg"
                >
                  {tr("Sign Out")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onSignIn();
                  onSetMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 dark:bg-indigo-600 text-white px-4 py-2.5 rounded-xl font-semibold text-sm"
              >
                <UserIcon className="w-4 h-4" />
                <span>{tr("Sign In with Google")}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
