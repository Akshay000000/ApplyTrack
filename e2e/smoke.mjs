// Browser smoke test of the main user workflows. Needs the API, the client
// and a freshly seeded database (npm run seed). Prints PASS/FAIL per step
// and refreshes the README screenshots.
// Usage: CHROME_PATH="/path/to/chrome" node e2e/smoke.mjs
import { chromium } from 'playwright-core';
const out = new URL('../docs/screenshots/', import.meta.url).pathname;
const BASE = process.env.APP_URL || 'http://localhost:5173';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('dialog', (d) => d.accept());
const check = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); };

await p.goto(BASE);
await p.getByText('Frigga Cloud').first().waitFor();
check(await p.locator('tbody tr').count() === 5, 'list shows 5 seeded rows');
await p.screenshot({ path: `${out}01-applications.png` });

// Validation
await p.getByRole('button', { name: '+ Add application' }).click();
await p.getByLabel('Job posting URL').fill('not-a-url');
await p.getByRole('button', { name: 'Add application', exact: true }).click();
check(await p.getByText('Company is required').isVisible(), 'client validation: company required');
check(await p.getByText('Job URL must be a valid http(s) link').isVisible(), 'client validation: url');
await p.screenshot({ path: `${out}02-validation.png` });

// Create
await p.getByLabel('Company *').fill('Initech');
await p.getByLabel('Role *').fill('MERN Developer Intern');
await p.getByLabel('Job posting URL').fill('https://example.com/initech');
await p.getByLabel('Location').fill('Pune');
await p.getByRole('button', { name: 'Add application', exact: true }).click();
await p.getByText('Added Initech').waitFor();
await p.getByRole('button', { name: 'Initech' }).waitFor(); check(await p.locator('tbody tr').count() === 6, 'create adds a row');

// Duplicate -> server 409 shown in form
await p.getByRole('button', { name: '+ Add application' }).click();
await p.getByLabel('Company *').fill('initech');
await p.getByLabel('Role *').fill('mern developer intern');
await p.getByRole('button', { name: 'Add application', exact: true }).click();
await p.getByRole('dialog').getByRole('alert').waitFor();
check((await p.getByRole('dialog').getByRole('alert').textContent()).includes('already exists'), 'duplicate shows server 409 message');
await p.screenshot({ path: `${out}03-duplicate-error.png` });
await p.keyboard.press('Escape');

// Status change inline
// Status change opens a note modal; Cancel must restore the saved status.
await p.getByLabel('Status for Initech').selectOption('applied');
await p.getByRole('button', { name: 'Cancel' }).click();
check(await p.getByLabel('Status for Initech').inputValue() === 'wishlist', 'cancel keeps the saved status');
await p.getByLabel('Status for Initech').selectOption('applied');
await p.getByLabel('Status note').fill('Applied via referral link');
await p.getByRole('button', { name: 'Confirm' }).click();
await p.getByText('Initech moved to Applied').waitFor();
check(true, 'status change with a note');

// Detail + history
await p.getByRole('button', { name: 'Initech' }).click();
await p.getByText('Status history').waitFor();
const hist = await p.locator('.timeline li').count();
check(hist === 2, `detail shows 2 history entries (got ${hist})`);
check(await p.locator('.timeline').getByText('Applied via referral link').isVisible(), 'note shows in history');
await p.screenshot({ path: `${out}04-detail-history.png` });
await p.keyboard.press('Escape');

// Edit
await p.getByRole('row', { name: /Initech/ }).getByRole('button', { name: 'Edit' }).click();
await p.getByLabel('Notes').fill('Applied through referral.');
await p.getByRole('button', { name: 'Save changes' }).click();
await p.getByText('Saved Initech').waitFor();
check(true, 'edit saves');

// Search + filter
await p.getByLabel('Search').fill('fri');
await p.waitForTimeout(700);
check(await p.locator('tbody tr').count() === 1, 'search "fri" finds 1');
await p.getByLabel('Search').fill('');
await p.getByLabel('Filter by status').selectOption('applied');
await p.waitForTimeout(500);
check(await p.locator('tbody tr').count() === 2, 'filter applied finds 2');
await p.screenshot({ path: `${out}05-filtered.png` });
await p.getByLabel('Filter by status').selectOption('');

// Dashboard
await p.getByRole('button', { name: 'Dashboard' }).click();
await p.getByText('Overdue follow-ups').waitFor();
await p.screenshot({ path: `${out}06-dashboard.png` });
const overdue = await p.locator('section.card').first().locator('li').count();
check(overdue === 1, `dashboard: 1 overdue follow-up (got ${overdue})`);

// Delete
await p.getByRole('button', { name: 'Applications' }).click();
await p.getByRole('row', { name: /Initech/ }).getByRole('button', { name: 'Delete' }).click();
await p.getByText('Deleted Initech').waitFor();
check(await p.locator('tbody tr').count() === 5, 'delete removes row');

// The 409 from the duplicate step is expected; anything else is a bug.
console.log('browser errors:', errors.length ? errors : 'none');
await b.close();
