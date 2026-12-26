// @vitest-environment jsdom
/**
 * Only the customer demo login is public. The one-tap staff buttons are a
 * development affordance loaded from `@/lib/devStaffLogins` through a dynamic
 * import, so they must not appear in a production build (the bundle scanner in
 * scripts/check-bundle-secrets.mjs enforces the passwords side of that).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';
import { DemoLogins } from '@/components/auth/DemoLogins';

const renderDemoLogins = (onPick = vi.fn()) => {
  render(<DemoLogins onPick={onPick} />);
  return onPick;
};

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('DemoLogins in development', () => {
  it('always offers the public customer login and fills its public credentials', async () => {
    const onPick = renderDemoLogins();
    const customer = screen.getByRole('button', { name: /customer/i });
    expect(customer.textContent).toContain(DEMO_EMAILS.customer);

    customer.click();
    expect(onPick).toHaveBeenCalledWith(DEMO_EMAILS.customer, DEMO_PASSWORDS.customer);

    // the staff buttons arrive from a lazy dev-only module
    await waitFor(() => expect(screen.getByRole('button', { name: /kitchen/i })).toBeTruthy());
    expect(screen.getByRole('button', { name: /rider/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /admin/i })).toBeTruthy();
  });
});

describe('DemoLogins in production', () => {
  it('shows only the customer login and never loads the staff module', async () => {
    vi.stubEnv('DEV', false);
    renderDemoLogins();

    expect(screen.getByRole('button', { name: /customer/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /kitchen/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /rider/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /admin/i })).toBeNull();
    expect(screen.getByText(/public demo login/i)).toBeTruthy();
  });
});
