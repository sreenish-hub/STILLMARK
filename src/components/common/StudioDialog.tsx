import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export interface StudioDialogProps {
  isOpen: boolean;
  mode: 'prompt' | 'confirm' | 'alert';
  title: string;
  description?: string;
  initialValue?: string;
  inputPlaceholder?: string;
  confirmLabel?: string;
  secondaryConfirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onConfirm: (value?: string) => void | Promise<void>;
  onSecondaryConfirm?: (value?: string) => void | Promise<void>;
  onClose: () => void;
}

export const StudioDialog: React.FC<StudioDialogProps> = ({
  isOpen,
  mode,
  title,
  description,
  initialValue = '',
  inputPlaceholder = '',
  confirmLabel = 'Confirm',
  secondaryConfirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  isSubmitting = false,
  errorMessage = null,
  onConfirm,
  onSecondaryConfirm,
  onClose,
}) => {
  const [value, setValue] = useState(initialValue);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValue(initialValue);
    setLocalError(null);
    const timer = window.setTimeout(() => {
      if (mode === 'prompt') {
        inputRef.current?.focus();
        inputRef.current?.select();
      } else {
        confirmBtnRef.current?.focus();
      }
    }, 20);
    return () => window.clearTimeout(timer);
  }, [isOpen, initialValue, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const validateAndRun = (cb: (val?: string) => void | Promise<void>) => {
    if (isSubmitting) return;
    if (mode === 'prompt') {
      const trimmed = value.trim();
      if (!trimmed) {
        setLocalError('Please enter a value.');
        inputRef.current?.focus();
        return;
      }
      void cb(trimmed);
    } else {
      void cb();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    validateAndRun(onConfirm);
  };

  const displayError = errorMessage || localError;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          onClick={() => {
            if (!isSubmitting) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-dialog-title"
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.99 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E6E3DC] rounded-lg shadow-xl overflow-hidden"
          >
            <form onSubmit={handleSubmit}>
              <div className="px-5 py-4 border-b border-[#E6E3DC] flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="studio-dialog-title"
                    className="font-serif text-xl text-[#202020] leading-snug"
                  >
                    {title}
                  </h2>
                  {description && (
                    <p className="text-xs text-[#6E6E68] mt-1 leading-relaxed">
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="w-[40px] h-[40px] inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE] shrink-0 disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(mode === 'prompt' || displayError) && (
                <div className="px-5 py-4 space-y-2.5">
                  {mode === 'prompt' && (
                    <input
                      ref={inputRef}
                      type="text"
                      value={value}
                      onChange={(e) => {
                        setValue(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      placeholder={inputPlaceholder}
                      disabled={isSubmitting}
                      className="w-full h-11 px-3 rounded-md border border-[#E6E3DC] bg-[#FAF9F6] text-sm text-[#202020] focus:bg-white focus:outline-none focus:border-[#8C9C7B]"
                    />
                  )}
                  {displayError && (
                    <p className="text-xs text-[#C83228]" role="alert">
                      {displayError}
                    </p>
                  )}
                </div>
              )}

              <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-[#E6E3DC] flex items-center justify-end gap-2">
                {mode !== 'alert' && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="min-h-[40px] px-4 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] disabled:opacity-40"
                  >
                    {cancelLabel}
                  </button>
                )}
                {secondaryConfirmLabel && onSecondaryConfirm && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => validateAndRun(onSecondaryConfirm)}
                    className="min-h-[40px] px-4 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] disabled:opacity-40"
                  >
                    {secondaryConfirmLabel}
                  </button>
                )}
                <button
                  ref={confirmBtnRef}
                  type="submit"
                  disabled={isSubmitting}
                  className={`min-h-[40px] px-4 rounded-md text-xs font-medium text-white transition-colors disabled:opacity-50 ${
                    destructive
                      ? 'bg-[#C83228] hover:bg-[#a9261d]'
                      : 'bg-[#8C9C7B] hover:bg-[#7A8A6A]'
                  }`}
                >
                  {isSubmitting ? 'Working...' : confirmLabel}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
