// 受け入れテスト: docs/spec/presentation.md の LOOK-1・2・3・4・5・8・9・20・22・25・26・9-1・26-1〜26-5（と、メダル・目じるしの絵の置き換え）。画面（ブラウザ）だけを操作する。
// 案内役は data-testid の guide-character（絵）・guide-name（名前の札）・guide-line（せりふ）、打った結果は data-feedback で確かめる。
// 案内役の名前は src/data/guide.ts の定数から読む。ことばの決まり（LOOK-21・23 など）は単体テストが確かめる。
import { expect, test, type Page } from '@playwright/test';
import { GUIDE_NAME } from '../src/data/guide';
import {
  ALL_SCREENS,
  lessonRows,
  openLessonList,
  playGameOut,
  playLesson,
  seedPlayers as seed,
  stageRows,
  typePrompt,
  typeWrong,
  type ScreenName,
  visitAllScreens,
} from './helpers';

const taro = { id: 1, nickname: 'たろう', mark: 'fish' };

/** 遊ぶ人「たろう」を選んでホームを開く。 */
async function toHome(page: Page) {
  await seed(page, [taro]);
  await page.getByRole('button', { name: /^\S+ たろう$/ }).click();
  await expect(page.getByRole('button', { name: 'あそぶ ひとを かえる' })).toBeVisible();
}

const guideChar = (page: Page) => page.getByTestId('guide-character');
const guideLine = (page: Page) => page.getByTestId('guide-line');
async function readyLesson(page: Page, n = 1) {
  await openLessonList(page);
  await lessonRows(page).nth(n - 1).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.lesson')).toBeFocused();
}
async function typingLesson(page: Page, n = 1) {
  await readyLesson(page, n);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-key')).toBeVisible();
}
async function readyGame(page: Page, n = 1) {
  await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
  await expect(stageRows(page)).toHaveCount(7);
  await stageRows(page).nth(n - 1).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.game')).toBeFocused();
}
async function typingGame(page: Page, n = 1) {
  await readyGame(page, n);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-word')).toBeVisible();
}
/** ゲームで今のことばの先頭の 1 キーを打つ（正しいキー）。 */
async function gameCorrectKey(page: Page) {
  const romaji = (await page.getByTestId('guide').textContent())?.trim() ?? '';
  await page.keyboard.press(romaji.charAt(0));
}
/** 結果の画面の案内役のせりふ。 */
async function resultLine(page: Page): Promise<string> {
  await expect(page.locator('section.result')).toBeVisible();
  await expect(guideLine(page)).toHaveCount(1);
  return ((await guideLine(page).textContent()) ?? '').trim();
}

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** 案内役（絵・せりふ）の枠と、打つ文字・ガイド・キーボードと手の絵の枠が、どれも重ならない。 */
async function expectNoOverlap(page: Page, targets: string[]) {
  const guideBoxes = await page.evaluate(() => {
    const box = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    return [...document.querySelectorAll('[data-testid="guide-character"] img, [data-testid="guide-line"], [data-testid="guide-character"]')].map(box);
  });
  expect(guideBoxes.length).toBeGreaterThanOrEqual(3);
  const others = await page.evaluate((sel) => {
    const out: { sel: string; x: number; y: number; width: number; height: number }[] = [];
    for (const s of sel) {
      for (const e of document.querySelectorAll(s)) {
        const r = e.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) out.push({ sel: s, x: r.x, y: r.y, width: r.width, height: r.height });
      }
    }
    return out;
  }, targets);
  expect(others.length).toBeGreaterThan(0);
  for (const sel of targets) expect(others.some((o) => o.sel === sel)).toBe(true);
  const hits = others.filter((o) => guideBoxes.some((g) => overlap(g, o))).map((o) => o.sel);
  expect(hits).toEqual([]);
}

/** ruby の外にある漢字（読み上げのラベルや alt もふくむ）。 */
async function unreadable(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const re = /[㐀-䶿一-鿿々〆]/;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.closest('ruby, rt, script, style')) continue;
      if (re.test(n.textContent ?? '')) found.push(n.textContent ?? '');
    }
    for (const el of document.querySelectorAll('[aria-label], [title], [alt], [placeholder]')) {
      if (el.closest('ruby')) continue;
      for (const attr of ['aria-label', 'title', 'alt', 'placeholder']) {
        const v = el.getAttribute(attr);
        if (v && re.test(v)) found.push(v);
      }
    }
    return found;
  });
}

test.describe('案内役（最初の画面）', () => {
  test('LOOK-1・LOOK-9-1: 保存が空のつくる画面に、案内役の絵・名前の札「ぽてぴ」・せりふ 1 つが出る', async ({ page }) => {
    await seed(page, []);
    await expect(page.getByRole('heading', { name: 'あそぶ ひとを つくろう' })).toBeVisible();
    await expectGuide(page);
  });

  test('LOOK-1・LOOK-9-1: 1 人いるえらぶ画面に、案内役の絵・名前の札「ぽてぴ」・せりふ 1 つが出る', async ({ page }) => {
    await seed(page, [taro]);
    await expect(page.getByRole('heading', { name: 'だれが あそぶ？' })).toBeVisible();
    await expectGuide(page);
  });

  async function expectGuide(page: Page) {
    expect(GUIDE_NAME).toBe('ぽてぴ');
    await expect(guideChar(page)).toHaveCount(1);
    const img = guideChar(page).getByRole('img', { name: GUIDE_NAME });
    await expect(img).toBeVisible();
    await expect(img).toHaveJSProperty('complete', true);
    expect(await img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    const name = page.getByTestId('guide-name');
    await expect(name).toHaveText(GUIDE_NAME);
    await expect(guideLine(page)).toHaveCount(1);
    const line = ((await guideLine(page).textContent()) ?? '').trim();
    expect(line.length).toBeGreaterThan(0);
    // 名前の札は絵のそばにある。
    const a = await img.boundingBox();
    const b = await name.boundingBox();
    if (!a || !b) throw new Error('枠が取れない');
    const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
    const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
    expect(Math.hypot(dx, dy)).toBeLessThan(80);
  }
});

test.describe('案内役（練習・ゲーム）', () => {
  test('LOOK-2: レッスンのじゅんびで、始まりの案内役のせりふが出る', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await expect(guideChar(page)).toBeVisible();
    await expect(guideLine(page)).toHaveCount(1);
    expect(((await guideLine(page).textContent()) ?? '').trim().length).toBeGreaterThan(0);
  });

  test('LOOK-2: ゲームのじゅんびで、始まりの案内役のせりふが出る', async ({ page }) => {
    await toHome(page);
    await readyGame(page);
    await expect(guideChar(page)).toBeVisible();
    await expect(guideLine(page)).toHaveCount(1);
    expect(((await guideLine(page).textContent()) ?? '').trim().length).toBeGreaterThan(0);
  });

  test('LOOK-3: レッスンを打っているあいだ、案内役とせりふが打つ文字・キーボード・手の絵に重ならない', async ({ page }) => {
    await toHome(page);
    await typingLesson(page, 5);
    await expect(guideChar(page)).toBeVisible();
    await expectNoOverlap(page, ['[data-testid="prompt-key"]', '[data-key]', '[data-finger]']);
    await typePrompt(page);
    await expectNoOverlap(page, ['[data-testid="prompt-key"]', '[data-key]', '[data-finger]']);
  });

  test('LOOK-3: ゲームを打っているあいだ、案内役とせりふが打つことば・ガイドに重ならない（ゲームにキーボード・手の絵はない）', async ({ page }) => {
    await toHome(page);
    await typingGame(page, 7);
    await expect(guideChar(page)).toBeVisible();
    await expectNoOverlap(page, ['[data-testid="prompt-word"]', '[data-testid="guide"]']);
  });

  test('LOOK-3: 狭い画面でも重ならない', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await toHome(page);
    await typingLesson(page, 5);
    await expectNoOverlap(page, ['[data-testid="prompt-key"]', '[data-key]', '[data-finger]']);
  });
});

test.describe('結果の画面のせりふ', () => {
  test('LOOK-4: よい結果とよくない結果でせりふがちがい、よくない結果のせりふにけなすことばがなく、もう一度さそうことばが入る', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await playLesson(page); // 正確さ 100%
    await expect(page.locator('section.result')).toBeVisible();
    const good = await resultLine(page);
    // 2 回めは、前回より低く 90% 未満（20 キーに 8 回のミス = 71%）。
    await page.getByRole('button', { name: 'もういちど' }).click();
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await expect(page.locator('section.lesson')).toBeFocused();
    await playLesson(page, { misses: 8 });
    const bad = await resultLine(page);
    expect(bad.length).toBeGreaterThan(0);
    expect(good).not.toBe(bad);
    expect(bad).not.toMatch(/へた|ヘタ|だめ|ダメ|下手|駄目|ざんねん|ひどい|わるい|まぬけ/);
    expect(bad).toMatch(/もういちど|もういっかい/);
  });

  test('LOOK-22: 結果の画面を 3 回開くと、案内役のせりふが 2 種類以上出る', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    const lines: string[] = [];
    await playLesson(page);
    lines.push(await resultLine(page));
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'もういちど' }).click();
      await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
      await expect(page.locator('section.lesson')).toBeFocused();
      await playLesson(page);
      lines.push(await resultLine(page));
    }
    expect(new Set(lines).size).toBeGreaterThanOrEqual(2);
  });

  test('メダルは どう・ぎん・きん の名前の字と SVG の絵で、data-medal が付く', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await playLesson(page);
    const medal = page.getByRole('main').locator('[data-medal]');
    const kind = (await medal.getAttribute('data-medal')) ?? '';
    expect(['bronze', 'silver', 'gold']).toContain(kind);
    await expect(medal).toContainText({ bronze: 'どう', silver: 'ぎん', gold: 'きん' }[kind] ?? '');
    await expect(medal.locator('svg')).not.toHaveCount(0);
  });
});

test.describe('打ったときの見た目', () => {
  /** 打った直後の見た目（色・記号・画面全体の動き）を読む。 */
  async function feedbackState(page: Page, kind: 'correct' | 'miss') {
    const el = page.locator(`[data-feedback="${kind}"]`);
    await expect(el).toBeVisible();
    return el.evaluate((e) => {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return {
        symbol: e.textContent.trim() + (e.querySelector('svg') ? 'svg' : ''),
        label: e.getAttribute('aria-label') ?? '',
        color: s.color,
        background: s.backgroundColor,
        border: s.borderColor,
        area: (r.width * r.height) / (window.innerWidth * window.innerHeight),
      };
    });
  }

  async function expectCalmPage(page: Page) {
    const state = await page.evaluate(() => {
      const s = (e: Element) => getComputedStyle(e);
      return {
        body: s(document.body).animationName,
        html: s(document.documentElement).animationName,
        text: document.body.innerText,
      };
    });
    expect(state.body).toBe('none');
    expect(state.html).toBe('none');
    const main = page.getByRole('main');
    await expect(main).not.toContainText(/しかられ|ちゃんと して|なにしてるの|だめ|ダメ|へた|ヘタ|ばか|まちがえた/);
  }

  async function checkBoth(page: Page, correct: () => Promise<void>, miss: () => Promise<void>) {
    await correct();
    const ok = await feedbackState(page, 'correct');
    expect(ok.symbol).not.toBe('');
    await miss();
    const ng = await feedbackState(page, 'miss');
    expect(ng.symbol).not.toBe('');
    // 色だけでなく記号でもちがう。
    expect(ng.symbol).not.toBe(ok.symbol);
    expect(`${ng.color}|${ng.background}|${ng.border}`).not.toBe(`${ok.color}|${ok.background}|${ok.border}`);
    expect(ok.area).toBeLessThan(0.1);
    expect(ng.area).toBeLessThan(0.1);
    await expectCalmPage(page);
  }

  test('LOOK-8・LOOK-9: レッスンで、正しいキーとまちがったキーが色と記号の両方で示され、画面全体は動かない', async ({ page }) => {
    await toHome(page);
    await typingLesson(page);
    await checkBoth(
      page,
      async () => {
        await typePrompt(page);
      },
      () => typeWrong(page),
    );
  });

  test('LOOK-8・LOOK-9: ゲームで、正しいキーとまちがったキーが色と記号の両方で示され、画面全体は動かない', async ({ page }) => {
    await toHome(page);
    await typingGame(page);
    await checkBoth(
      page,
      () => gameCorrectKey(page),
      async () => {
        await page.keyboard.press('v');
      },
    );
  });
});

test.describe('動きを減らす設定', () => {
  test.use({ reducedMotion: 'reduce' });

  /** アニメーションがあっても時間は 0 で、大きく動かない。 */
  async function expectNoMotion(page: Page) {
    const moving = await page.evaluate(() => {
      const out: string[] = [];
      for (const e of document.querySelectorAll('body, body *')) {
        const s = getComputedStyle(e);
        if (s.animationName === 'none') continue;
        const durations = s.animationDuration.split(',').map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 0.001 : 1));
        if (durations.some((d) => d > 0.001)) out.push(`${e.tagName}.${e.className} ${s.animationName} ${s.animationDuration}`);
      }
      return out;
    });
    expect(moving).toEqual([]);
  }

  test('LOOK-20: レッスンで、正しいキー・まちがったキー・結果の画面のどれも動かず、色と記号は同じに出る', async ({ page }) => {
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await toHome(page);
    await typingLesson(page);
    await typePrompt(page);
    const ok = page.locator('[data-feedback="correct"]');
    await expect(ok).toBeVisible();
    const okSymbol = ((await ok.textContent()) ?? '').trim();
    expect(okSymbol).not.toBe('');
    const look = (e: Element) => `${getComputedStyle(e).color}|${getComputedStyle(e).backgroundColor}|${getComputedStyle(e).borderColor}`;
    const okLook = await ok.evaluate(look);
    await expectNoMotion(page);
    await typeWrong(page);
    const ng = page.locator('[data-feedback="miss"]');
    await expect(ng).toBeVisible();
    const ngSymbol = ((await ng.textContent()) ?? '').trim();
    expect(ngSymbol).not.toBe('');
    expect(ngSymbol).not.toBe(okSymbol);
    expect(await ng.evaluate(look)).not.toBe(okLook);
    await expectNoMotion(page);
    await page.keyboard.press('Escape'); // 一覧にもどる
    await expect(lessonRows(page)).toHaveCount(9);
    await lessonRows(page).nth(0).getByRole('button').click();
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await expect(page.locator('section.lesson')).toBeFocused();
    await playLesson(page);
    await expect(page.locator('section.result')).toBeVisible();
    await expect(guideLine(page)).toHaveCount(1);
    await expectNoMotion(page);
  });

  test('LOOK-20: ゲームで、正しいキー・まちがったキーのあとも動かず、記号が出る', async ({ page }) => {
    await toHome(page);
    await typingGame(page);
    await gameCorrectKey(page);
    await expect(page.locator('[data-feedback="correct"]')).toBeVisible();
    await expectNoMotion(page);
    await page.keyboard.press('v');
    await expect(page.locator('[data-feedback="miss"]')).toBeVisible();
    expect(((await page.locator('[data-feedback="miss"]').textContent()) ?? '').trim()).not.toBe('');
    await expectNoMotion(page);
  });
});

test.describe('絵とタイトル', () => {
  test('LOOK-25: 遊ぶ人をつくる画面に、目じるしが 8 つ（WebP の絵）出る', async ({ page }) => {
    await seed(page, []);
    await expect(page.getByRole('heading', { name: 'あそぶ ひとを つくろう' })).toBeVisible();
    const marks = page.locator('[data-mark]');
    await expect(marks).toHaveCount(8);
    const order = ['cat', 'bread', 'train', 'fish', 'apple', 'airplane', 'bear', 'riceball'];
    const names = ['ねこ', 'パン', 'でんしゃ', 'さかな', 'りんご', 'ひこうき', 'くま', 'おにぎり'];
    for (let i = 0; i < 8; i++) {
      const m = marks.nth(i);
      await expect(m).toHaveAttribute('data-mark', order[i] ?? '');
      await expect(m).toHaveAttribute('alt', names[i] ?? '');
      expect(await m.evaluate((e) => (e as HTMLImageElement).currentSrc)).toMatch(/\.webp(\?|$)|^data:image\/webp/);
      expect(await m.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
  });

  async function expectTitles(page: Page) {
    await expect(page).toHaveTitle('unk-typing');
    const headings = await page.getByRole('heading').allTextContents();
    for (const h of headings) expect(h).not.toMatch(/うんち|ウンチ|うんこ|ウンコ/);
    const h1 = await page.getByRole('heading', { level: 1 }).allTextContents();
    for (const h of h1) expect(h.trim()).toBe('unk-typing');
  }

  test('LOOK-26・LOOK-5: すべての画面で、見出しと document.title は「unk-typing」で、ふりがなのない漢字がない', async ({ page }) => {
    const seen: ScreenName[] = [];
    await visitAllScreens(page, async (screen) => {
      seen.push(screen);
      await expectTitles(page);
      expect(await unreadable(page), screen).toEqual([]);
    });
    expect(new Set(seen)).toEqual(new Set(ALL_SCREENS));
  });
});

// ---- 結果の画面のごほうび（LOOK-26-1〜26-5）。絵は代わりの文「にじいろの うんち」の img、ことばは「にじいろ うんち でた！」で取る ----

const rainbowImg = (page: Page) => page.getByRole('img', { name: 'にじいろの うんち', exact: true });
const rainbowText = (page: Page) => page.getByText('にじいろ うんち でた！', { exact: true });

async function expectRainbow(page: Page) {
  await expect(rainbowImg(page)).toHaveCount(1);
  await expect(rainbowImg(page)).toBeVisible();
  await expect(rainbowImg(page)).toHaveJSProperty('complete', true);
  expect(await rainbowImg(page).evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  await expect(rainbowText(page)).toBeVisible();
}

async function expectNoRainbow(page: Page) {
  await expect(rainbowImg(page)).toHaveCount(0);
  await expect(rainbowText(page)).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText('にじいろ');
}

/** ゲームのステージ 1 の最初から最後まで。misses 回だけ、最初にちがうキーを打つ。 */
async function playGameStage(page: Page, misses = 0) {
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-word')).toBeVisible();
  for (let i = 0; i < misses; i++) await page.keyboard.press('v');
  await playGameOut(page);
}

test.describe('結果の画面のごほうび（にじいろの うんち）', () => {
  test('LOOK-26-1: レッスンをミス 0 で終えると、にじいろの うんちの絵と「にじいろ うんち でた！」が出る', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await playLesson(page);
    await expect(page.locator('section.result')).toBeVisible();
    await expectRainbow(page);
  });

  test('LOOK-26-2: ゲームのステージをよい結果で終えると、にじいろの うんちの絵と「にじいろ うんち でた！」が出る', async ({ page }) => {
    await toHome(page);
    await readyGame(page);
    await playGameStage(page);
    await expectRainbow(page);
  });

  test('LOOK-26-3: レッスンでよくない結果（前回より低く、正確さ 90% 未満）のとき、にじいろの うんちもことばも出ない', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await playLesson(page);
    await expectRainbow(page);
    await page.getByRole('button', { name: 'もういちど' }).click();
    await expect(page.locator('section.lesson')).toBeFocused();
    await playLesson(page, { misses: 8 });
    await expect(page.locator('section.result')).toBeVisible();
    await expectNoRainbow(page);
  });

  test('LOOK-26-3: ゲームでよくない結果のとき、にじいろの うんちもことばも出ない', async ({ page }) => {
    await toHome(page);
    await readyGame(page);
    await playGameStage(page);
    await expectRainbow(page);
    await page.getByRole('button', { name: 'もういちど' }).click();
    await expect(page.locator('section.game')).toBeFocused();
    await playGameStage(page, 20);
    await expectNoRainbow(page);
  });

  test('LOOK-26-5: 横 1024 × 縦 600 で、よい結果の画面のにじいろの うんちが、案内役・せりふ・ボタンに重ならず、スクロールなしで見える', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 });
    await toHome(page);
    await readyLesson(page);
    await playLesson(page);
    await expectRainbow(page);
    await expect(rainbowImg(page)).toBeInViewport({ ratio: 1 });
    const result = await page.evaluate(() => {
      const box = (e: Element) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      const img = document.querySelector('img[alt="にじいろの うんち"]');
      const others = [
        ...document.querySelectorAll('[data-testid="guide-character"], [data-testid="guide-character"] img, [data-testid="guide-line"], main button'),
      ].map(box);
      const root = document.documentElement;
      return {
        img: img ? box(img) : null,
        others,
        scrollable: root.scrollHeight > window.innerHeight || root.scrollWidth > window.innerWidth,
        height: window.innerHeight,
        width: window.innerWidth,
      };
    });
    expect(result.img).not.toBeNull();
    expect(result.others.length).toBeGreaterThanOrEqual(4);
    const img = result.img as Box;
    expect(img.width).toBeGreaterThan(0);
    expect(img.x).toBeGreaterThanOrEqual(0);
    expect(img.y).toBeGreaterThanOrEqual(0);
    expect(img.x + img.width).toBeLessThanOrEqual(result.width);
    expect(img.y + img.height).toBeLessThanOrEqual(result.height);
    expect(result.others.filter((o) => overlap(img, o))).toEqual([]);
    expect(result.scrollable).toBe(false);
  });
});

test.describe('結果の画面のごほうび（動きを減らす設定）', () => {
  test.use({ reducedMotion: 'reduce' });

  test('LOOK-26-4・LOOK-20: 動きを減らす設定でも、にじいろの うんちとことばは出て、絵とその外側は動かない', async ({ page }) => {
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await toHome(page);
    await readyLesson(page);
    await playLesson(page);
    await expectRainbow(page);
    const names = await rainbowImg(page).evaluate((img) => {
      const out: string[] = [];
      for (let e: Element | null = img; e && e !== document.documentElement; e = e.parentElement) out.push(getComputedStyle(e).animationName);
      return out;
    });
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => n === 'none')).toBe(true);
  });

  test('LOOK-26-4: 動きを減らす設定で、ゲームのよい結果でも、にじいろの うんちは出て、絵は動かない', async ({ page }) => {
    await toHome(page);
    await readyGame(page);
    await playGameStage(page);
    await expectRainbow(page);
    expect(await rainbowImg(page).evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  });
});
