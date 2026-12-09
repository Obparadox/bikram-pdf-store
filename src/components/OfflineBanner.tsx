import React from 'react';
import { Heart, History, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineBannerProps {
  recentlyViewedCount: number;
  wishlistCount: number;
  onOpenWishlist: () => void;
  onJumpToRecentlyViewed: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  recentlyViewedCount,
  wishlistCount,
  onOpenWishlist,
  onJumpToRecentlyViewed,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-50 border-b border-amber-200 text-amber-950"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-medium">
          <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
          <span>
            <strong>Offline Mode</strong> — You can browse cached books and access your saved wishlist without internet.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {recentlyViewedCount > 0 && (
            <button
              type="button"
              onClick={onJumpToRecentlyViewed}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">Viewed ({recentlyViewedCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenWishlist}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-700 text-white font-semibold hover:bg-amber-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span className="tabular-nums">Wishlist ({wishlistCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
