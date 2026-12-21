import { expect, test } from '@playwright/test';

test.describe('Source Panel visual editor', () => {
    test('Manage page loads Source Panel tab when authenticated', async ({ page }) => {
        const email = process.env.E2E_OWNER_EMAIL;
        const password = process.env.E2E_OWNER_PASSWORD;
        const projectSlug = process.env.E2E_PROJECT_SLUG;
        test.skip(!email || !password || !projectSlug, 'E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD, and E2E_PROJECT_SLUG must be set');

        await page.goto('/login');
        await page.getByLabel(/email/i).fill(email!);
        await page.getByLabel(/password/i).fill(password!);
        await page.getByRole('button', { name: /log in|sign in/i }).click();

        await page.goto(`/projects/${projectSlug}/manage`);
        await page.getByRole('tab', { name: /source panel/i }).click();
        await expect(page.getByText('Source Panel (left column)')).toBeVisible();
        await expect(page.getByText('Live preview')).toBeVisible();
    });
});
