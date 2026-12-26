import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn('group inline-flex items-center gap-2.5', className)} aria-label="SliceCraft home">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl gradient-brand shadow-[0_8px_24px_-10px_rgb(var(--brand)/0.9)] transition group-hover:rotate-6">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" aria-hidden>
          <path d="M12 3 3 20h18L12 3Z" fill="currentColor" opacity="0.22" />
          <path d="M12 4.6 4.6 19.2h14.8L12 4.6Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="12" cy="11" r="1.15" fill="currentColor" />
          <circle cx="9.4" cy="15.4" r="1.05" fill="currentColor" />
          <circle cx="14.7" cy="15.2" r="1.05" fill="currentColor" />
        </svg>
      </span>
      {!compact ? (
        <span className="font-display text-lg font-bold tracking-tight">
          Slice<span className="text-brand">Craft</span>
        </span>
      ) : null}
    </Link>
  );
}
