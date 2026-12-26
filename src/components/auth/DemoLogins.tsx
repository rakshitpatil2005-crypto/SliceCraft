import { Bike, ChefHat, LayoutDashboard, User } from 'lucide-react';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';

const DEMO = [
  { key: 'customer' as const, label: 'Customer', icon: User, email: DEMO_EMAILS.customer, password: DEMO_PASSWORDS.customer },
  { key: 'kitchen' as const, label: 'Kitchen', icon: ChefHat, email: DEMO_EMAILS.kitchen, password: DEMO_PASSWORDS.kitchen },
  { key: 'rider' as const, label: 'Rider', icon: Bike, email: DEMO_EMAILS.rider, password: DEMO_PASSWORDS.rider },
  { key: 'admin' as const, label: 'Admin', icon: LayoutDashboard, email: DEMO_EMAILS.admin, password: DEMO_PASSWORDS.admin },
];

export function DemoLogins({ onPick, disabled }: { onPick: (email: string, password: string) => void; disabled?: boolean }) {
  return (
    <div className="rounded-2xl border border-line/80 bg-raised/40 p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Demo logins — one tap</p>
      <div className="grid grid-cols-2 gap-2">
        {DEMO.map((account) => (
          <button
            key={account.key}
            type="button"
            disabled={disabled}
            onClick={() => onPick(account.email, account.password)}
            className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 text-left text-xs transition hover:border-brand/40 hover:text-brand disabled:opacity-60"
          >
            <account.icon className="h-4 w-4 text-muted" />
            <span>
              <span className="block font-semibold">{account.label}</span>
              <span className="block truncate text-[10px] text-muted">{account.email}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-muted">
        Passwords are seeded by <code className="rounded bg-surface px-1">npm run db:seed</code>. Change them before any
        public deployment.
      </p>
    </div>
  );
}
