import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'drawer';
  onAfterAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'navbar',
  onAfterAction,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          await install();
          onAfterAction?.();
        }}
        className={
          variant === 'drawer'
            ? 'w-full min-h-[44px] px-4 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-indigo-100 transition-colors'
            : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-900 hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'drawer'
              ? 'w-full min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 transition-colors'
              : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Bikram PDF on iOS"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 text-slate-900"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Install <strong>Bikram PDF</strong> for offline access to your previously viewed books and saved wishlist:
              </p>
              <ol className="text-xs text-slate-700 space-y-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-indigo-700">1.</span>
                  <span>
                    Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-indigo-700" aria-hidden="true" />{' '}
                    <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-indigo-700">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[42px] rounded-lg bg-[#1e1b4b] hover:bg-[#312e81] text-white text-xs font-semibold transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
