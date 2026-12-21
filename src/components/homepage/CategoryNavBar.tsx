import { useTranslate } from '../../language';
import React from 'react';
import {
  Award,
  BookA,
  Calculator,
  Gift,
  Globe,
  GraduationCap,
  Landmark,
  Laptop,
  Languages,
  Library,
  Shield,
  Sparkles,
  TrainFront,
} from 'lucide-react';
import {
  HOMEPAGE_NAV_CATEGORIES,
  HomepageNavCategoryIconKey,
} from '../../utils/homepageCatalog';

interface CategoryNavBarProps {
  activeNavCategoryId: string;
  navCounts: Record<string, number>;
  onSelectNavCategory: (navId: string) => void;
}

function renderCategoryIcon(iconKey: HomepageNavCategoryIconKey) {
  const cls = 'w-4 h-4 shrink-0';
  switch (iconKey) {
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'gift':
      return <Gift className={cls} aria-hidden="true" />;
    case 'award':
      return <Award className={cls} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={cls} aria-hidden="true" />;
    case 'train':
      return <TrainFront className={cls} aria-hidden="true" />;
    case 'shield':
      return <Shield className={cls} aria-hidden="true" />;
    case 'calculator':
      return <Calculator className={cls} aria-hidden="true" />;
    case 'globe':
      return <Globe className={cls} aria-hidden="true" />;
    case 'book-a':
      return <BookA className={cls} aria-hidden="true" />;
    case 'languages':
      return <Languages className={cls} aria-hidden="true" />;
    case 'laptop':
      return <Laptop className={cls} aria-hidden="true" />;
    case 'graduation-cap':
      return <GraduationCap className={cls} aria-hidden="true" />;
    case 'library':
    default:
      return <Library className={cls} aria-hidden="true" />;
  }
}

export const CategoryNavBar: React.FC<CategoryNavBarProps> = ({
  activeNavCategoryId,
  navCounts,
  onSelectNavCategory,
}) => {
  const tr = useTranslate();
  return (
    <nav
      aria-label="Browse bookstore categories"
      className="bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div
          role="tablist"
          aria-label="Storefront category shortcuts"
          className="flex items-stretch justify-between gap-1.5 sm:gap-2 overflow-x-auto py-1.5"
        >
          {HOMEPAGE_NAV_CATEGORIES.map((item) => {
            const isActive = activeNavCategoryId === item.id;
            const count = navCounts[item.id] ?? 0;
            if (!count && item.id !== 'for-you' && item.id !== 'all-books') return null;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectNavCategory(item.id)}
                title={`${item.label}${count > 0 ? ` (${count} ${count === 1 ? 'book' : 'books'})` : ''}`}
                className={`group relative flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg shrink-0 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                  isActive
                    ? 'bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-200'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 ${
                    isActive
                      ? 'bg-[#1e1b4b] dark:bg-indigo-600 text-white shadow-xs'
                      : `${item.accentBg} ${item.accentText}`
                  }`}
                >
                  {renderCategoryIcon(item.iconKey)}
                </span>

                <span className="text-[11px] sm:text-xs font-semibold leading-tight text-center whitespace-nowrap">
                  <span className="hidden 2xl:inline">{tr(item.label)}</span>
                  <span className="2xl:hidden">{tr(item.shortLabel)}</span>
                </span>

                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 h-[2px] w-7 rounded-full transition-opacity ${
                    isActive ? 'bg-indigo-700 dark:bg-indigo-400 opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
