import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  hideClose?: boolean;
}

const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' };

/**
 * Overlays are portalled into <body>, so a portal that survives its owner leaves a
 * full-screen `z-[95]` layer on top of the app. That is exactly what happened when
 * the cart drawer was closed while a lazy route suspended: AnimatePresence was still
 * animating the exit when the Suspense boundary swapped the tree, and the orphaned
 * overlay then covered the checkout page — no clicks, blurred background.
 *
 * Instead of letting AnimatePresence decide when the DOM goes away, the overlay keeps
 * itself mounted for at most `EXIT_MS` after `open` turns false and then unmounts no
 * matter what the animation did. A parent unmount removes the portal the normal way.
 */
const EXIT_MS = 220;

function useOverlayPresence(open: boolean): boolean {
  const [present, setPresent] = useState(open);

  useEffect(() => {
    if (open) {
      setPresent(true);
      return;
    }
    if (!present) return;
    // Bounded, timer-driven unmount: never waits for an animation to report in.
    const timer = window.setTimeout(() => setPresent(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, present]);

  return present;
}

/** Escape to close, scroll lock only while open, and the lock is always released. */
function useDialogBehaviour(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md', hideClose }: ModalProps) {
  const reduced = useReducedMotion();
  const present = useOverlayPresence(open);
  const closing = present && !open;
  useDialogBehaviour(open, onClose);

  if (!present) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[95] flex items-end justify-center p-0 sm:items-center sm:p-6',
        // Closing overlays must never swallow a click meant for the page beneath.
        closing && 'pointer-events-none',
      )}
      role={closing ? undefined : 'dialog'}
      aria-modal={closing ? undefined : true}
      aria-label={closing ? undefined : title}
      data-state={closing ? 'closing' : 'open'}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: EXIT_MS / 1000, ease: 'easeOut' }}
        // No blur while closing: the layer is already on its way out.
        className={cn('absolute inset-0 bg-black/55', !closing && 'backdrop-blur-sm')}
        onClick={onClose}
      />
      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.97 }}
        animate={closing ? { opacity: 0, y: 16 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        className={cn('relative w-full overflow-hidden rounded-t-4xl border border-line bg-surface shadow-lift sm:rounded-4xl', widths[size])}
      >
        {(title || !hideClose) && (
          <div className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4 sm:px-6">
            <div>
              {title ? <h2 className="text-lg font-bold">{title}</h2> : null}
              {description ? <p className="mt-1 text-xs text-muted">{description}</p> : null}
            </div>
            {hideClose ? null : (
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="rounded-full p-1.5 text-muted transition hover:bg-raised hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        <div className="max-h-[70vh] overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer ? <div className="border-t border-line/70 px-5 py-4 sm:px-6">{footer}</div> : null}
      </motion.div>
    </div>,
    document.body,
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  side = 'right',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: 'right' | 'bottom';
}) {
  const present = useOverlayPresence(open);
  const closing = present && !open;
  useDialogBehaviour(open, onClose);

  // Keep the close handler stable so the scroll-lock effect never re-runs mid-close.
  const close = useCallback(() => onClose(), [onClose]);

  if (!present) return null;

  return createPortal(
    <div
      className={cn('fixed inset-0 z-[95] flex', closing && 'pointer-events-none')}
      role={closing ? undefined : 'dialog'}
      aria-modal={closing ? undefined : true}
      aria-label={closing ? undefined : title}
      data-state={closing ? 'closing' : 'open'}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: EXIT_MS / 1000, ease: 'easeOut' }}
        className={cn('absolute inset-0 bg-black/55', !closing && 'backdrop-blur-sm')}
        onClick={close}
      />
      <motion.aside
        initial={side === 'right' ? { x: '100%' } : { y: '100%' }}
        animate={closing ? (side === 'right' ? { x: '100%' } : { y: '100%' }) : side === 'right' ? { x: 0 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 34 }}
        className={cn(
          'relative flex w-full flex-col border-line bg-surface shadow-lift',
          side === 'right' ? 'ml-auto h-full max-w-md border-l' : 'mt-auto max-h-[88vh] rounded-t-4xl border-t',
        )}
      >
        <header className="flex items-center justify-between border-b border-line/70 px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="rounded-full p-1.5 text-muted transition hover:bg-raised hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="border-t border-line/70 bg-surface/95 px-5 py-4">{footer}</div> : null}
      </motion.aside>
    </div>,
    document.body,
  );
}
