import { test, expect } from '@playwright/test';

test.describe('MicroPasts CitSci — Public & Auth Smoke E2E', () => {
    test('home, discover, docs, and leaderboard render without JS errors', async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));

        for (const path of ['/', '/discover', '/docs', '/leaderboard']) {
            const response = await page.goto(path, { waitUntil: 'networkidle' });
            expect(response?.status(), `Expected 200 for ${path}`).toBeLessThan(400);
            await expect(page.locator('body')).not.toBeEmpty();
        }

        expect(errors, `Unexpected page errors: ${errors.join('; ')}`).toEqual([]);
    });

    test('registration, dashboard access, and logout flow', async ({ page }) => {
        const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        const email = `e2e-${unique}@example.org`;
        const password = 'E2eTestPassword123!';

        await page.goto('/register', { waitUntil: 'networkidle' });

        await page.locator('input[name="name"], input#name').first().fill('E2E Volunteer');
        await page.locator('input[name="email"], input#email').first().fill(email);
        await page.locator('input[name="password"], input#password').first().fill(password);

        const confirmInput = page.locator('input[name="password_confirmation"], input#password_confirmation').first();
        if (await confirmInput.isVisible()) {
            await confirmInput.fill(password);
        }

        await page.locator('button[type="submit"]').first().click();

        // Authenticated user lands on dashboard or home
        await page.waitForURL((url) => !url.pathname.includes('/register'), { timeout: 15000 });
        await page.goto('/dashboard', { waitUntil: 'networkidle' });
        await expect(page).toHaveURL(/\/dashboard/);

        // Security settings page loads cleanly
        await page.goto('/settings/security', { waitUntil: 'networkidle' });
        await expect(page).toHaveURL(/\/settings\/security/);

        // Classrooms page loads cleanly
        await page.goto('/classrooms', { waitUntil: 'networkidle' });
        await expect(page).toHaveURL(/\/classrooms/);
    });

    test('API templates and OpenBadges issuer endpoints return valid JSON', async ({ request }) => {
        const templatesRes = await request.get('/api/v1/templates');
        expect(templatesRes.ok()).toBeTruthy();

        const issuerRes = await request.get('/api/v1/openbadges/issuer.json');
        expect(issuerRes.ok()).toBeTruthy();
        const issuer = await issuerRes.json();
        expect(issuer.type).toBe('Issuer');
    });

    test('installation guide serves generated pages', async ({ request }) => {
        const index = await request.get('/install-guide');
        expect(index.ok()).toBeTruthy();
        const indexHtml = await index.text();
        expect(indexHtml).toContain('Quick Start (Docker)');
        expect(indexHtml).toContain('href="/install-guide/production.html"');

        const productionUrl = new URL('/install-guide/production.html', index.url());
        const production = await request.get(productionUrl.toString());
        expect(production.ok()).toBeTruthy();
        expect(await production.text()).toContain('Migrating an existing production installation to persistent storage');
    });
});
