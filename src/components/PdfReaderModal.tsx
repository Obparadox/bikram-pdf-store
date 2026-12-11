import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';

interface PdfReaderModalProps {
  title: string;
  embedUrl: string;
  openUrl: string;
  onClose: () => void;
}

/** Full-screen reader that shows a Drive PDF inside the site. No download file is stored on our side. */
export const PdfReaderModal: React.FC<PdfReaderModalProps> = ({ title, embedUrl, openUrl, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Read ${title}`}
      className="fixed inset-0 z-[300] flex flex-col bg-slate-950/90"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 bg-slate-900 text-white">
        <h2 className="text-sm sm:text-base font-semibold truncate">{title}</h2>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-700 hover:bg-slate-600"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open in new tab
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <iframe
        title={`${title} PDF`}
        src={embedUrl}
        className="flex-1 w-full bg-white"
        allow="fullscreen"
        referrerPolicy="no-referrer"
      />
      <p className="px-4 py-1.5 text-center text-[11px] text-slate-300 bg-slate-900">
        PDF not showing? Use "Open in new tab" (sign in to Google if Drive asks).
      </p>
    </div>,
    document.body
  );
};
