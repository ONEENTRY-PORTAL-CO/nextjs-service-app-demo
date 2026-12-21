import { expect, test } from './fixtures/test';

// The consent banner and the visit counter belong to OneEntry's own demo host
// (`onlyOnHost` in app/layout.tsx). This repository is a public template, so
// on every other host — the e2e server on localhost stands for all of them —
// the component must stay inert: no banner over the page (it would also
// intercept clicks in the other specs), no control, no request to the counter.

test('consent banner and visit counter are inert outside the demo host', async ({
  page,
}) => {
  const counterRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('visits.oneentry.cloud')) {
      counterRequests.push(request.url());
    }
  });

  // even a stored "Accept" must not wake the counter up on a foreign host
  await page.addInitScript(() =>
    window.localStorage.setItem('cookies', 'true'),
  );
  await page.goto('/?utm_source=test');
  await expect(page.getByTestId('footer')).toBeAttached();
  await page.waitForLoadState('networkidle');

  await expect(page.locator('[data-consent]')).toHaveCount(0);
  await expect(page.locator('script#oneentry-visits')).toHaveCount(0);
  expect(counterRequests).toEqual([]);
  expect(
    await page.evaluate(() => [
      window.localStorage.getItem('visitor_id'),
      window.localStorage.getItem('utm_source'),
      window.localStorage.getItem('metrics_saved_at'),
    ]),
  ).toEqual([null, null, null]);
});
