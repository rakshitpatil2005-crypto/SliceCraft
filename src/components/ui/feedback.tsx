import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/api';
import { useToasts } from '@/store/toast';
import { Button, Skeleton } from './primitives';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line px-6 py-14 text-center', className)}>
      {icon ? <div className="text-4xl">{icon}</div> : null}
      <h3 className="text-lg font-semibold">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-muted">{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title = 'We could not load this',
  className,
}: {
  error?: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-3xl border border-danger/30 bg-danger/5 px-6 py-10 text-center', className)}>
      <AlertTriangle className="h-6 w-6 text-danger" />
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-muted">{errorMessage(error)}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function InlineError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="flex items-start gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-medium text-danger">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card overflow-hidden p-4">
          <Skeleton className="mb-4 h-40 w-full" />
          <Skeleton className="mb-2 h-4 w-2/3" />
          <Skeleton className="mb-4 h-3 w-full" />
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-9 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Warming the oven…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-muted">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-line border-t-brand" />
        <span className="absolute inset-0 flex items-center justify-center text-xl">🍕</span>
      </div>
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Toaster() {
  const items = useToasts((state) => state.items);
  const dismiss = useToasts((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end">
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <motion.div
            key={item.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 shadow-lift backdrop-blur-xl',
              item.tone === 'success' && 'border-basil/40 bg-basil/12 text-basil',
              item.tone === 'error' && 'border-danger/40 bg-danger/12 text-danger',
              item.tone === 'info' && 'border-line bg-surface/95 text-ink',
            )}
            role="status"
          >
            <span className="mt-0.5">
              {item.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : item.tone === 'error' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight">{item.title}</p>
              {item.description ? <p className="mt-0.5 text-xs opacity-80">{item.description}</p> : null}
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(item.id)} className="opacity-60 transition hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
