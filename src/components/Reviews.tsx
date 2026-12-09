import React, { useState } from 'react';
import { Star, Trash2, CheckCircle, AlertCircle, MessageSquarePlus } from 'lucide-react';
import { User } from 'firebase/auth';
import { BLUEPRINT_LIMITS, ReviewRecord } from '../data/storeData';

interface ReviewsProps {
  bookId: string;
  user?: User | null;
  isAdmin?: boolean;
  isOwned?: boolean;
  reviews?: ReviewRecord[];
  reviewsLoading?: boolean;
  onSignIn?: () => Promise<User | null> | void;
  onSubmitReview?: (
    bookId: string,
    rating: number,
    comment: string,
    activeUser?: User
  ) => Promise<void>;
  onDeleteReview?: (reviewId: string) => Promise<void>;
  onNotify?: (msg: string) => void;
}

export const Reviews: React.FC<ReviewsProps> = ({
  bookId,
  user = null,
  isAdmin = false,
  isOwned = false,
  reviews = [],
  reviewsLoading = false,
  onSignIn,
  onSubmitReview,
  onDeleteReview,
  onNotify,
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bookReviews = reviews.filter((r) => r.bookId === bookId && r.isVisible !== false);

  const averageRating =
    bookReviews.length > 0
      ? (bookReviews.reduce((acc, r) => acc + r.rating, 0) / bookReviews.length).toFixed(1)
      : '0.0';

  const existingUserReview = user
    ? bookReviews.find((r) => r.userId === user.uid)
    : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    let activeUser = user;
    if (!activeUser && onSignIn) {
      const signedIn = await onSignIn();
      if (signedIn) activeUser = signedIn;
    }
    if (!activeUser) {
      setErrorMsg('Please sign in with Google to submit a review.');
      return;
    }
    const trimmed = comment.trim();
    if (!trimmed) {
      setErrorMsg('Please write a brief review before submitting.');
      return;
    }
    if (trimmed.length > BLUEPRINT_LIMITS.review.commentMax) {
      setErrorMsg(`Review must be under ${BLUEPRINT_LIMITS.review.commentMax} characters.`);
      return;
    }

    if (!onSubmitReview) return;
    setIsSubmitting(true);
    try {
      await onSubmitReview(bookId, rating, trimmed, activeUser);
      setComment('');
      setRating(5);
      onNotify?.('Thank you! Your review has been published.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to post review right now.';
      setErrorMsg(msg);
      onNotify?.(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mt-2 pt-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h3 className="text-lg font-serif font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>Reader Reviews &amp; Ratings</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Authentic feedback from readers of this digital edition
          </p>
        </div>

        <div className="flex items-center gap-2.5 bg-white dark:bg-slate-800 px-3.5 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 self-start sm:self-auto">
          <div className="flex items-center text-amber-400">
            <Star className="w-4 h-4 fill-current" />
          </div>
          <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white text-sm">
            {averageRating}
          </span>
          <span className="text-slate-400 dark:text-slate-500 text-xs">
            ({bookReviews.length} {bookReviews.length === 1 ? 'review' : 'reviews'})
          </span>
        </div>
      </div>

      {/* Review Form */}
      {user ? (
        <form
          onSubmit={handleSubmit}
          className="mb-6 bg-white dark:bg-slate-800/70 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {existingUserReview ? 'Update Your Review' : 'Write a Reader Review'}
            </h4>
            {isOwned && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5" /> Verified Buyer Badge Enabled
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="mb-3 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-xl px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Rating:</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  className="focus:outline-none p-0.5 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 transition-colors ${
                      star <= rating
                        ? 'text-amber-400 fill-current'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.review.commentMax}
            placeholder="Share how this PDF edition helped your study or reference..."
            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 mb-2"
            rows={3}
            required
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
              {comment.length}/{BLUEPRINT_LIMITS.review.commentMax}
            </span>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting
                ? 'Saving...'
                : existingUserReview
                ? 'Update Review'
                : 'Submit Review'}
            </button>
          </div>
        </form>
      ) : (
        <div className="mb-6 bg-white dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Sign in with your Google account to rate and review this book.
          </p>
          {onSignIn && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-4 py-2 bg-slate-900 dark:bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors shrink-0 cursor-pointer"
            >
              Sign In to Review
            </button>
          )}
        </div>
      )}

      {/* Reviews List */}
      <div className="space-y-3">
        {reviewsLoading ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading reader reviews...
          </div>
        ) : bookReviews.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-800/30">
            <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">
              No reader reviews published for this edition yet. Be the first to share your thoughts!
            </p>
          </div>
        ) : (
          bookReviews.map((review) => {
            const reviewerName = review.userName || 'Reader';
            const isVerifiedBuyer = Boolean(
              (review as ReviewRecord & { verifiedBuyer?: boolean }).verifiedBuyer
            );
            const reviewKey = review.reviewId;

            return (
              <div
                key={reviewKey}
                className="bg-white dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs">
                      {reviewerName[0]?.toUpperCase() || 'U'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white">
                          {reviewerName}
                        </span>
                        {isVerifiedBuyer && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle className="w-3 h-3" /> Verified Purchase
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-amber-400 mt-0.5">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${
                              i < review.rating
                                ? 'fill-current'
                                : 'text-slate-200 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {onDeleteReview && (isAdmin || (user && user.uid === review.userId)) && (
                    <button
                      type="button"
                      onClick={() => void onDeleteReview(reviewKey)}
                      className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors p-1 cursor-pointer"
                      title="Delete review"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm mt-2 whitespace-pre-line leading-relaxed">
                  {review.comment}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
