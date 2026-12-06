import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Info, ShieldCheck, Star, X } from 'lucide-react';
import { APP_VERSION } from '../../config/version';
import {
  isFeedbackBackendConfigured,
  submitFeedback,
  type FeedbackValidationErrors,
} from '../../services/feedback/feedbackService';
import type { FeedbackRating } from '../../types';

interface FeedbackDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onDismissInvitation?: () => void;
  onSubmitted?: () => void;
}

const RATING_LABELS: Record<FeedbackRating, string> = {
  1: '1 / 5',
  2: '2 / 5',
  3: '3 / 5',
  4: '4 / 5',
  5: '5 / 5',
};

export const FeedbackDialog: React.FC<FeedbackDialogProps> = ({
  isOpen,
  onClose,
  onDismissInvitation,
  onSubmitted,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [rating, setRating] = useState<FeedbackRating | 0>(0);
  const [hoveredRating, setHoveredRating] = useState<FeedbackRating | 0>(0);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FeedbackValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const backendConfigured = isFeedbackBackendConfigured();
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstStarRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setRating(0);
    setHoveredRating(0);
    setMessage('');
    setName('');
    setEmail('');
    setFieldErrors({});
    setSubmitError(null);
    setSubmitted(false);
    const timer = window.setTimeout(() => {
      firstStarRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(timer);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const handleDismiss = () => {
    if (isSubmitting) return;
    onDismissInvitation?.();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const result = await submitFeedback({
        rating,
        message,
        name,
        email,
      });
      if (!result.ok) {
        if (result.errors) setFieldErrors(result.errors);
        setSubmitError(result.message);
        return;
      }
      setSubmitted(true);
      onSubmitted?.();
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayRating = hoveredRating || rating;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-[2px]"
          onClick={handleDismiss}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-dialog-title"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.99 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#E6E3DC] rounded-lg shadow-xl"
          >
            <div className="px-5 py-4 border-b border-[#E6E3DC] flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C9C7B]">
                  REVIEW
                </p>
                <h2
                  id="feedback-dialog-title"
                  className="font-serif text-xl sm:text-2xl text-[#202020] leading-snug mt-0.5"
                >
                  Enjoying STILLMARK? Leave us a review.
                </h2>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleDismiss}
                aria-label="Close review dialog"
                className="w-[40px] h-[40px] inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE] shrink-0 disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submitted ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-11 h-11 rounded-full bg-[#F5F3EE] border border-[#E6E3DC] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5 text-[#8C9C7B]" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-medium text-[#202020]">
                    Thank you for your review
                  </h3>
                  <p className="text-xs text-[#6E6E68] leading-relaxed">
                    Your {rating}-star review has been saved for STILLMARK v{APP_VERSION}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[44px] px-4 py-2 rounded-md bg-[#252622] text-white text-xs font-medium hover:bg-[#202020]"
                >
                  Back to Studio
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
                {!backendConfigured && (
                  <div
                    role="status"
                    className="p-3 rounded-md bg-[#FAF9F6] border border-[#E6E3DC] flex items-start gap-2.5 text-xs text-[#6E6E68]"
                  >
                    <Info className="w-4 h-4 text-[#8C9C7B] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-medium text-[#202020]">
                        Review service not configured
                      </p>
                      <p className="leading-relaxed">
                        Configure{' '}
                        <code className="font-mono text-[11px]">VITE_SUPABASE_URL</code> and{' '}
                        <code className="font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</code>{' '}
                        in your environment to submit reviews.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#202020]">
                      Tap a star to rate <span className="text-[#8C9C7B]">*</span>
                    </span>
                    {displayRating > 0 && (
                      <span className="text-[11px] font-mono text-[#6E6E68]">
                        {RATING_LABELS[displayRating as FeedbackRating]}
                      </span>
                    )}
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Star rating"
                    className="flex items-center gap-2"
                  >
                    {([1, 2, 3, 4, 5] as FeedbackRating[]).map((value, idx) => {
                      const active = displayRating >= value;
                      return (
                        <button
                          key={value}
                          ref={idx === 0 ? firstStarRef : undefined}
                          type="button"
                          role="radio"
                          aria-checked={rating === value}
                          aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                          onClick={() => {
                            setRating(value);
                            if (fieldErrors.rating) {
                              setFieldErrors((prev) => ({ ...prev, rating: undefined }));
                            }
                          }}
                          onMouseEnter={() => setHoveredRating(value)}
                          onMouseLeave={() => setHoveredRating(0)}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                              e.preventDefault();
                              setRating(Math.min(5, value + 1) as FeedbackRating);
                            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                              e.preventDefault();
                              setRating(Math.max(1, value - 1) as FeedbackRating);
                            }
                          }}
                          className={`min-w-[44px] min-h-[48px] flex-1 inline-flex items-center justify-center rounded-md border transition-colors ${
                            active
                              ? 'border-[#8C9C7B] bg-[#FAF9F6] text-[#8C9C7B]'
                              : 'border-[#E6E3DC] bg-white text-[#9E9B92] hover:text-[#6E6E68]'
                          }`}
                        >
                          <Star
                            className="w-6 h-6"
                            fill={active ? 'currentColor' : 'none'}
                          />
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.rating && (
                    <p role="alert" className="text-xs text-[#9E1F18]">
                      {fieldErrors.rating}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="feedback-message"
                      className="text-xs font-medium text-[#202020]"
                    >
                      Written review <span className="text-[#777772] font-normal">(optional)</span>
                    </label>
                    <span className="text-[11px] font-mono text-[#777772]">
                      {message.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="feedback-message"
                    rows={3}
                    maxLength={2000}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) {
                        setFieldErrors((prev) => ({ ...prev, message: undefined }));
                      }
                    }}
                    placeholder="Share a quick thought about your experience..."
                    className="w-full px-3 py-2 rounded-md border border-[#E6E3DC] text-xs bg-white text-[#202020] resize-y min-h-[80px]"
                  />
                  {fieldErrors.message && (
                    <p role="alert" className="text-xs text-[#9E1F18]">
                      {fieldErrors.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="feedback-name"
                      className="text-xs font-medium text-[#202020] block"
                    >
                      Name <span className="text-[#777772] font-normal">(optional)</span>
                    </label>
                    <input
                      id="feedback-name"
                      type="text"
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-[#E6E3DC] text-xs bg-white text-[#202020]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="feedback-email"
                      className="text-xs font-medium text-[#202020] block"
                    >
                      Email <span className="text-[#777772] font-normal">(optional)</span>
                    </label>
                    <input
                      id="feedback-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) {
                          setFieldErrors((prev) => ({ ...prev, email: undefined }));
                        }
                      }}
                      placeholder="you@example.com"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-md border border-[#E6E3DC] text-xs bg-white text-[#202020]"
                    />
                    {fieldErrors.email && (
                      <p role="alert" className="text-xs text-[#9E1F18]">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-md bg-[#FAF3F2] border border-[#E6E3DC] text-xs text-[#9E1F18]"
                  >
                    {submitError}
                  </div>
                )}

                <div className="flex items-start gap-2 text-[11px] text-[#6E6E68] leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8C9C7B] shrink-0 mt-0.5" />
                  <span>
                    Only your rating, optional notes, STILLMARK v{APP_VERSION}, and device category are sent. Photos and EXIF metadata are never included.
                  </span>
                </div>

                <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleDismiss}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] disabled:opacity-40"
                  >
                    Maybe Later
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-md bg-[#252622] text-white text-xs font-medium hover:bg-[#202020] disabled:opacity-45"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Review'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
