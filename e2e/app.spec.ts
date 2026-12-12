import { expect, test, type Page } from '@playwright/test';

// ページを開いているあいだの、400 以上の応答とコンソールの CSP の違反を集める。
function watch(page: Page) {
  const failed: string[] = [];
  const cspViolations: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${String(response.status())} ${response.url()}`);
  });
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) cspViolations.push(message.text());
  });
  return { failed, cspViolations };
}

test('PLAT-2: /unk-typing/ の下で開くと見出しが出て、読み込みの失敗も CSP の違反もない', async ({ page }) => {
  const { failed, cspViolations } = watch(page);
  await page.goto('./', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1, name: 'unk-typing' })).toBeVisible();
  await expect(page).toHaveTitle('unk-typing');
  expect(failed).toEqual([]);
  expect(cspViolations).toEqual([]);
});

test('PLAT-2: 集める仕組みは読み込みの失敗と CSP の違反を拾う', async ({ page }) => {
  const { failed, cspViolations } = watch(page);
  await page.goto('./', { waitUntil: 'networkidle' });
  // 公開元の外へは通信しない: data: のスクリプトは script-src 'self' で止まり、通信は起きない。
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.src = 'data:text/javascript,void 0';
    document.body.append(script);
  });
  await page.goto('./missing-file-for-test.png');
  expect(failed).toEqual([expect.stringMatching(/^404 .*\/unk-typing\/missing-file-for-test\.png$/)]);
  expect(cspViolations).not.toEqual([]);
});
