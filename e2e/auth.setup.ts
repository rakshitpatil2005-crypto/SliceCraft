import { expect, test as setup } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { DEMO_ACCOUNTS, storageStatePath, type DemoRole } from './accounts';

/**
 * Signs each demo role in once through the API and stores the session cookie.
 * Every spec then starts already authenticated, which keeps the suite far away
 * from the server's 12-attempts-per-5-minutes auth limit and removes UI login
 * flakiness from specs that are not about signing in.
 */
setup.beforeAll(async () => {
  await mkdir('e2e/.auth', { recursive: true });
});

for (const [role, account] of Object.entries(DEMO_ACCOUNTS) as [DemoRole, { email: string; password: string }][]) {
  setup(`sign in as ${role}`, async ({ request }) => {
    const response = await request.post('/api/auth/login', { data: account });
    expect(response.ok(), `${role} login should succeed (HTTP ${response.status()})`).toBeTruthy();
    await request.storageState({ path: storageStatePath(role) });
  });
}
