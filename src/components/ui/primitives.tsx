import {
  forwardRef,
  useCallback,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Loader2, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'basil';
type Size = 'sm' | 'md' | 'lg' | 'icon';

const variants: Record<Variant, string> = {
  primary:
    'gradient-brand text-white shadow-[0_10px_30px_-12px_rgb(var(--brand)/0.7)] hover:brightness-[1.06] active:brightness-95',
  secondary: 'bg-raised text-ink hover:bg-line/70 border border-line',
  outline: 'border border-line bg-transparent text-ink hover:border-brand/50 hover:text-brand',
  ghost: 'text-muted hover:bg-raised hover:text-ink',
  danger: 'bg-danger text-white hover:brightness-105',
  basil: 'bg-basil text-white hover:brightness-105',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-13 px-7 text-base',
  icon: 'h-10 w-10',
};

interface Ripple {
  id: number;
  x: number;
  y: number;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, leftIcon, rightIcon, fullWidth, children, onClick, disabled, ...props },
  ref,
) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const reduced = useReducedMotion();

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!reduced && !disabled && !loading) {
        const rect = event.currentTarget.getBoundingClientRect();
        const ripple = { id: Date.now() + Math.random(), x: event.clientX - rect.left, y: event.clientY - rect.top };
        setRipples((current) => [...current, ripple]);
        window.setTimeout(() => setRipples((current) => current.filter((item) => item.id !== ripple.id)), 620);
      }
      onClick?.(event);
    },
    [disabled, loading, onClick, reduced],
  );

  return (
    <button
      ref={ref}
      onClick={handleClick}
      disabled={disabled || loading}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-semibold transition',
        'disabled:cursor-not-allowed disabled:opacity-55',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="pointer-events-none absolute h-4 w-4 rounded-full bg-white/45"
          style={{ left: ripple.x - 8, top: ripple.y - 8, animation: 'ripple 600ms ease-out forwards' }}
        />
      ))}
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      {children}
      {rightIcon}
      <style>{`@keyframes ripple { 0% { transform: scale(0); opacity: .65 } 100% { transform: scale(18); opacity: 0 } }`}</style>
    </button>
  );
});

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/80 text-muted transition hover:border-brand/40 hover:text-brand active:scale-95',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'brand' | 'basil' | 'danger' | 'accent';
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: 'border-line bg-raised text-muted',
    brand: 'border-brand/30 bg-brand/15 text-brand',
    basil: 'border-basil/30 bg-basil/15 text-basil',
    danger: 'border-danger/30 bg-danger/15 text-danger',
    accent: 'border-accent/30 bg-accent/15 text-accent',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
  as: Component = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  return <Component className={cn('card', className)}>{children}</Component>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-brand', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label?: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('w-full', className)}>
      {label ? (
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : null}
      {children}
      <AnimatePresence mode="wait">
        {error ? (
          <motion.p
            key={error}
            initial={{ opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-1.5 text-xs font-medium text-danger"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <p className="mt-1.5 text-xs text-muted">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...props }, ref) {
    return <input ref={ref} className={cn('field', invalid && 'field-error', className)} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...props }, ref) {
    return <textarea ref={ref} className={cn('field min-h-[90px] resize-y', invalid && 'field-error', className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <select ref={ref} className={cn('field cursor-pointer appearance-none pr-10', className)} {...props}>
      {children}
    </select>
  );
});

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition',
        checked ? 'border-brand/40 bg-brand/80' : 'border-line bg-raised',
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={cn('absolute h-5 w-5 rounded-full bg-white shadow', checked ? 'left-[22px]' : 'left-0.5')}
      />
    </button>
  );
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  size = 'md',
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
}) {
  const dimension = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-line bg-raised/60 p-1">
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => onChange(Math.max(min - 1, value - 1))}
        className={cn(dimension, 'inline-flex items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink')}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-6 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          dimension,
          'inline-flex items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink disabled:opacity-40',
        )}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        {description ? <p className="mt-2 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
