import React from 'react';
import { ExternalLink } from 'lucide-react';
import { BookItem } from '../data/storeData';
import { freePdfOpenUrl } from '../utils/driveBookFiles';

interface OpenFreePdfLinkProps {
  book: BookItem;
  className?: string;
  label?: string;
}

/** "Open PDF" opens the free PDF in a new tab to read online. Renders nothing when there is no safe link. */
export const OpenFreePdfLink: React.FC<OpenFreePdfLinkProps> = ({
  book,
  className = '',
  label = 'Open PDF',
}) => {
  const href = freePdfOpenUrl(book);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors ${className}`}
    >
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </a>
  );
};
