import React, { useEffect, useState } from 'react';
import { BookItem, BookTheme } from '../data/storeData';

export interface BookCoverData {
  title: string;
  category?: string;
  cat?: string;
  pages: number;
  theme?: BookTheme;
  color?: string;
  sampleThumbnailUrl?: string;
}

interface BookCoverProps {
  book: BookItem | BookCoverData;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const BookCover: React.FC<BookCoverProps> = ({ book, size = 'md', className = '' }) => {
  const rawTheme = ('theme' in book && book.theme) || ('color' in book && book.color) || 'cover-indigo';
  const categoryLabel =
    ('category' in book && book.category) || ('cat' in book && book.cat) || 'Digital PDF';
  const thumbnailUrl =
    'sampleThumbnailUrl' in book && typeof book.sampleThumbnailUrl === 'string'
      ? book.sampleThumbnailUrl.trim()
      : '';
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [thumbnailUrl]);

  const roundedClass =
    size === 'xs' || size === 'sm'
      ? 'rounded-r-md rounded-l-[2px]'
      : size === 'md'
      ? 'rounded-r-lg rounded-l-[3px]'
      : size === 'lg'
      ? 'rounded-r-xl rounded-l-[4px]'
      : 'rounded-r-2xl rounded-l-[4px]';

  if (thumbnailUrl && !imgError) {
    return (
      <div
        className={`relative aspect-[3/4] ${
          size === 'xs' ? 'w-12 shrink-0' : 'w-full'
        } bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 overflow-hidden select-none shadow-sm transition-transform duration-200 book-page-edge ${roundedClass} ${className}`}
      >
        <div className="absolute inset-y-0 left-0 w-3 book-spine-crease pointer-events-none z-10 opacity-45" />
        <img
          src={thumbnailUrl}
          alt={book.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain bg-white dark:bg-slate-900"
        />
      </div>
    );
  }

  const getBgGradient = (theme: string) => {
    switch (theme) {
      case 'cover-indigo':
      case 'navy':
      case 'purple':
        return 'from-[#0f172a] via-[#1e1b4b] to-[#090d16] border-[#3730a3]/70';
      case 'cover-emerald':
      case 'teal':
      case 'green':
        return 'from-[#042f2e] via-[#064e3b] to-[#022c22] border-[#059669]/60';
      case 'cover-amber':
      case 'gold':
        return 'from-[#451a03] via-[#78350f] to-[#271001] border-[#d97706]/60';
      case 'cover-rose':
      case 'crimson':
        return 'from-[#4c0519] via-[#881337] to-[#2e020f] border-[#e11d48]/60';
      case 'cover-slate':
      default:
        return 'from-[#0f172a] via-[#1e293b] to-[#090d16] border-[#475569]/70';
    }
  };

  const getAccentTint = (theme: string) => {
    switch (theme) {
      case 'cover-indigo':
      case 'navy':
      case 'purple':
        return 'text-indigo-300/95 border-indigo-400/30';
      case 'cover-emerald':
      case 'teal':
      case 'green':
        return 'text-emerald-300/95 border-emerald-400/30';
      case 'cover-amber':
      case 'gold':
        return 'text-amber-300/95 border-amber-400/30';
      case 'cover-rose':
      case 'crimson':
        return 'text-rose-300/95 border-rose-400/30';
      default:
        return 'text-sky-300/95 border-sky-400/30';
    }
  };

  const sizeStyles = {
    xs: {
      container: 'w-12 p-1.5 rounded-r-md rounded-l-[2px]',
      category: 'text-[6px] tracking-[0.12em]',
      title: 'text-[8px] leading-tight line-clamp-2',
      footer: 'text-[6px]',
      frameInset: 'inset-1',
      showSubtitle: false,
    },
    sm: {
      container: 'p-2.5 rounded-r-md rounded-l-[2px]',
      category: 'text-[7px] tracking-[0.15em]',
      title: 'text-[10px] leading-tight line-clamp-2',
      footer: 'text-[7px]',
      frameInset: 'inset-1.5',
      showSubtitle: false,
    },
    md: {
      container: 'p-4 rounded-r-lg rounded-l-[3px]',
      category: 'text-[8.5px] tracking-[0.18em]',
      title: 'text-[14px] leading-[1.22] line-clamp-3',
      footer: 'text-[8.5px]',
      frameInset: 'inset-2.5',
      showSubtitle: true,
    },
    lg: {
      container: 'p-5 rounded-r-xl rounded-l-[4px]',
      category: 'text-[9.5px] tracking-[0.2em]',
      title: 'text-[18px] leading-[1.2] line-clamp-4',
      footer: 'text-[10px]',
      frameInset: 'inset-3',
      showSubtitle: true,
    },
    xl: {
      container: 'p-7 rounded-r-2xl rounded-l-[4px]',
      category: 'text-[10.5px] tracking-[0.22em]',
      title: 'text-[22px] leading-[1.18] line-clamp-4',
      footer: 'text-[11px]',
      frameInset: 'inset-3.5',
      showSubtitle: true,
    },
  }[size];

  return (
    <div
      className={`relative aspect-[3/4] ${size === 'xs' ? 'w-12 shrink-0' : 'w-full'} bg-gradient-to-br ${getBgGradient(
        rawTheme
      )} border flex flex-col justify-between text-white select-none overflow-hidden transition-transform duration-200 book-page-edge ${
        sizeStyles.container
      } ${className}`}
    >
      {/* Tactile Spine Crease */}
      <div className="absolute inset-y-0 left-0 w-5 book-spine-crease pointer-events-none z-20" />

      {/* Subtle Ambient Top Highlight */}
      <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-white/[0.06] blur-2xl pointer-events-none" />

      {/* Inner Editorial Frame */}
      <div
        className={`absolute ${sizeStyles.frameInset} left-2.5 border border-white/[0.12] rounded-r-[4px] pointer-events-none z-10`}
      />

      {/* Top Editorial Header */}
      <div className="relative z-10 pl-1.5 flex items-center justify-between gap-1">
        <span
          className={`font-mono uppercase font-semibold truncate ${getAccentTint(rawTheme)} ${
            sizeStyles.category
          }`}
        >
          {categoryLabel}
        </span>
        {size !== 'xs' && size !== 'sm' && (
          <span className="text-[7.5px] font-mono uppercase tracking-widest text-white/45 shrink-0">
            PDF
          </span>
        )}
      </div>

      {/* Center Book Title & Ornamental Rule */}
      <div className="relative z-10 pl-1.5 my-auto py-1">
        {size !== 'xs' && (
          <div className={`w-5 h-[1.5px] mb-1.5 bg-current opacity-65 ${getAccentTint(rawTheme)}`} />
        )}
        <h4
          className={`font-serif font-semibold text-white tracking-tight drop-shadow-xs ${sizeStyles.title}`}
        >
          {book.title}
        </h4>
        {sizeStyles.showSubtitle && (
          <p className="mt-1.5 text-[9px] font-sans text-white/60 tracking-wide truncate">
            Bikram Purkait · Digital Edition
          </p>
        )}
      </div>

      {/* Bottom Imprint & Extent */}
      <div
        className={`relative z-10 pl-1.5 pt-1 border-t border-white/10 flex items-center justify-between text-white/65 font-mono ${sizeStyles.footer}`}
      >
        <span className="truncate tracking-wider uppercase text-white/55">
          {size === 'xs' ? 'PDF' : 'Bikram PDF'}
        </span>
        <span className="shrink-0 tabular-nums font-medium text-white/80">{book.pages}p</span>
      </div>
    </div>
  );
};
