import { useEffect, useState } from 'react';
import { Bike, ChefHat, LayoutDashboard, User, type LucideIcon } from 'lucide-react';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';
import type { DevStaffLogin } from '@/lib/devStaffLogins';

interface DemoLogin {
  key: string;
  label: string;
  icon: LucideIcon;
  email: string;
  password: string;
}

const STAFF_ICONS: Record<DevStaffLogin['key'], LucideIcon> = {
  kitchen: ChefHat,
  rider: Bike,
  admin: LayoutDashboard,
};

/**
 * The customer demo login is public by design (it is in the README and it is how
 * anyone reviews the deployed app). Staff accounts are not: their one-tap buttons
 * only exist in development, where `@/lib/devStaffLogins` is imported lazily and
 * therefore never enters a production bundle.
 */
const CUSTOMER_LOGIN: DemoLogin = {
  key: 'customer',
  label: 'Customer',
  icon: User,
  email: DEMO_EMAILS.customer,
  password: DEMO_PASSWORDS.customer,
};

export function DemoLogins({ onPick, disabled }: { onPick: (email: string, password: string) => void; disabled?: boolean }) {
  const [staff, setStaff] = useState<DemoLogin[]>([]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;
    import('@/lib/devStaffLogins')
      .then((module) => {
        if (cancelled) return;
        setStaff(
          module.DEV_STAFF_DEMO_LOGINS.map((account) => ({
            key: account.key,
            label: account.label,
            icon: STAFF_ICONS[account.key],
            email: account.email,
            password: account.password,
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const accounts = [CUSTOMER_LOGIN, ...staff];

  return (
    <div className="rounded-2xl border border-line/80 bg-raised/40 p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
        {staff.length ? 'Demo logins — one tap' : 'Demo login'}
      </p>
      <div className={staff.length ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
        {accounts.map((account) => (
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
        {staff.length ? (
          <>
            Staff one-tap logins are development only. In production only the customer demo login is public and staff
            passwords come from the environment (<code className="rounded bg-surface px-1">SEED_*_PASSWORD</code>).
          </>
        ) : (
          <>Public demo login. Staff accounts sign in with private credentials from the deployment environment.</>
        )}
      </p>
    </div>
  );
}
