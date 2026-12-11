import React, { useState } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { BookItem } from '../data/storeData';
import { drivePdfEmbedUrl, freePdfOpenUrl } from '../utils/driveBookFiles';
import { PdfReaderModal } from './PdfReaderModal';

interface OpenFreePdfLinkProps {
  book: BookItem;
  className?: string;
  label?: string;
}

const BUTTON_STYLE =
  'inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors';

/**
 * Free books stored on Drive open in the site's own reader (pop-up). Other safe https links open in a new tab.
 * Renders nothing when there is no safe link.
 */
export const OpenFreePdfLink: React.FC<OpenFreePdfLinkProps> = ({
  book,
  className = '',
  label = 'Open PDF',
}) => {
  const [open, setOpen] = useState(false);
  const href = freePdfOpenUrl(book);
  if (!href) return null;
  const embedUrl = drivePdfEmbedUrl(book.pdfUrl || '');

  if (embedUrl) {
    return (
      <>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className={`${BUTTON_STYLE} cursor-pointer ${className}`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>{label}</span>
        </button>
        {open && (
          <PdfReaderModal
            title={book.title}
            embedUrl={embedUrl}
            openUrl={href}
            onClose={() => setOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`${BUTTON_STYLE} ${className}`}
    >
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </a>
  );
};
