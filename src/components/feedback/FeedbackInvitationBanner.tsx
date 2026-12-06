import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Star, X } from 'lucide-react';

interface FeedbackInvitationBannerProps {
  isOpen: boolean;
  onOpenFeedback: () => void;
  onDismiss: () => void;
}

export const FeedbackInvitationBanner: React.FC<FeedbackInvitationBannerProps> = ({
  isOpen,
  onOpenFeedback,
  onDismiss,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          role="region"
          aria-label="Review invitation"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
          className="fixed bottom-20 md:bottom-5 right-3.5 sm:right-5 z-40 w-[calc(100vw-28px)] max-w-xs bg-white border border-[#E6E3DC] rounded-lg shadow-xl p-3.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-md bg-[#FAF9F6] border border-[#E6E3DC] flex items-center justify-center shrink-0 mt-0.5">
                <Star className="w-3.5 h-3.5 text-[#8C9C7B]" fill="currentColor" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-medium text-[#202020]">
                  Enjoying STILLMARK?
                </p>
                <p className="text-[11px] text-[#6E6E68] leading-relaxed">
                  Leave us a quick star review.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss review invitation"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[36px] px-3 py-1 rounded-md border border-[#E6E3DC] bg-white text-[11px] font-medium text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE]"
            >
              Maybe Later
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="min-h-[36px] px-3 py-1 rounded-md bg-[#252622] text-white text-[11px] font-medium hover:bg-[#202020]"
            >
              Leave a Review
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
