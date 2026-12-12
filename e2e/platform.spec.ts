// 受け入れテスト: docs/spec/platform.md の PLAT-1・3・4・5・7・8・9・11〜16。画面（ブラウザ）だけを操作する。
// PLAT-2 は app.spec.ts、PLAT-6・17 は dist.spec.ts（dist のファイルを読む）、PLAT-10 は src/repo-hygiene.test.ts が確かめる。
// E2E は本番のビルドを vite preview（配るファイルを返すだけの静的なサーバー）で /unk-typing/ の下に配って流す（playwright.config.ts）。
// すべての画面をめぐる操作は e2e/helpers.ts の visitAllScreens（見た目の E2E と同じもの）を使う。
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  ALL_SCREENS,
  keyToPress,
  lessonRows,
  openLessonList,
  playerChoice,
  playGameOut,
  playLesson,
  PLAYERS_KEY,
  progress,
  promptKey,
  publishedPaths,
  type ScreenName,
  seedPlayers,
  stageRows,
  typePrompt,
  visitAllScreens,
} from './helpers';

const RECORDS_KEY = 'unk-typing:v1:records';
const taro = { id: 1, nickname: 'たろう', mark: 'fish' };
const NOTICE = 'キーボードを つないで あそんでね';

const createHeading = (page: Page) => page.getByRole('heading', { name: 'あそぶ ひとを つくろう' });
const selectHeading = (page: Page) => page.getByRole('heading', { name: 'だれが あそぶ？' });
const changeButton = (page: Page) => page.getByRole('button', { name: 'あそぶ ひとを かえる' });
const notice = (page: Page) => page.getByText(NOTICE);
const resultScreen = (page: Page) => page.locator('section.result');

/** 遊ぶ人「たろう」を入れて選び、ホーム画面を開く。 */
async function toHome(page: Page) {
  await seedPlayers(page, [taro]);
  await playerChoice(page, 'たろう').click();
  await expect(changeButton(page)).toBeVisible();
}

/** ホームから、レッスン 1 を最後まで打って結果の画面を出す。 */
async function finishLesson1(page: Page) {
  await openLessonList(page);
  await lessonRows(page).nth(0).getByRole('button').click();
  await expect(page.locator('section.lesson')).toBeFocused();
  await playLesson(page);
  await expect(resultScreen(page)).toBeVisible();
}

/** ホームから、ゲームのステージ 1 を最後まで打って結果の画面を出す。 */
async function finishGame1(page: Page) {
  await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
  await expect(stageRows(page)).toHaveCount(7);
  await stageRows(page).nth(0).getByRole('button').click();
  await expect(page.locator('section.game')).toBeFocused();
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-word')).toBeVisible();
  await playGameOut(page);
}

/** 結果の画面から一覧をへてホーム画面にもどる。 */
async function resultToHome(page: Page) {
  await page.getByRole('button', { name: 'いちらんへ' }).click();
  await page.getByRole('button', { name: 'ホームへ' }).click();
  await expect(changeButton(page)).toBeVisible();
}

test.describe('静的なサイトとして動く', () => {
  test('PLAT-1・PLAT-3: 配るファイルだけのサーバーで、はじめて開くと登録・ログイン・インストールを求めず、ニックネームと目じるしを決めるだけで練習とゲームを結果まで遊べる', async ({ page }) => {
    const failed: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 400) failed.push(`${String(response.status())} ${response.url()}`);
    });
    await seedPlayers(page, []);
    await expect(createHeading(page)).toBeVisible();
    // 求めるのはニックネームと目じるしだけ（ほかの欄は PLAT-8 がすべての画面で確かめる）。
    await expect(page.getByRole('textbox')).toHaveCount(1);
    await expect(page.getByRole('radio')).toHaveCount(8);
    await expect(page.getByRole('main')).not.toContainText(/ログイン|パスワード|アカウント|とうろく|インストール|ダウンロード/);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);

    await page.getByRole('textbox').fill('たろう');
    await page.getByRole('radio', { name: 'さかな' }).check();
    await page.getByRole('button', { name: 'けってい' }).click();
    await expect(changeButton(page)).toBeVisible();
    await expect(page.getByRole('main')).toContainText('たろう');

    await finishLesson1(page);
    await resultToHome(page);
    await finishGame1(page);
    expect(failed).toEqual([]);
  });
});

test.describe('外へ送らない', () => {
  test('PLAT-4・PLAT-5: すべての画面の操作で、通信は公開元の配るファイルの GET だけで、遊ぶ人の情報を含む通信がない', async ({ page, baseURL }) => {
    const nickname = 'ぽんすけ';
    const requests: { method: string; url: string; postData: string | null }[] = [];
    const sockets: string[] = [];
    page.on('request', (request) => {
      requests.push({ method: request.method(), url: request.url(), postData: request.postData() });
    });
    page.on('websocket', (socket) => sockets.push(socket.url()));

    const seen: ScreenName[] = [];
    await visitAllScreens(
      page,
      async (screen) => {
        seen.push(screen);
        await Promise.resolve();
      },
      { nickname },
    );
    expect(new Set(seen)).toEqual(new Set(ALL_SCREENS));

    // data: の絵は通信ではない（ADR csp-meta-build-only で img にだけ許している）。
    const network = requests.filter((r) => !r.url.startsWith('data:'));
    expect(network.length).toBeGreaterThan(0);
    const origin = new URL(baseURL ?? '').origin;
    const files = publishedPaths();
    // PLAT-4: 公開元への、配るファイルの GET だけ。
    const notFileGet = network.filter((r) => {
      const url = new URL(r.url);
      return r.method !== 'GET' || url.origin !== origin || !files.has(url.pathname);
    });
    expect(notFileGet).toEqual([]);
    expect(sockets).toEqual([]);
    // PLAT-5: 送信の本文も URL のパラメータもなく、URL に遊ぶ人の情報が入っていない。
    const carrying = network.filter((r) => {
      const url = new URL(r.url);
      return r.postData !== null || url.search !== '' || url.hash !== '' || decodeURIComponent(r.url).includes(nickname);
    });
    expect(carrying).toEqual([]);
    // テストのための window.__unkTyping には、鳴らそうとした効果音の種類だけがあり、遊ぶ人の情報はない。
    const probe = await page.evaluate(() => JSON.stringify((window as unknown as { __unkTyping?: unknown }).__unkTyping ?? null));
    const parsed = JSON.parse(probe) as { soundLog: unknown[]; audioCreated: unknown };
    expect(Object.keys(parsed).sort()).toEqual(['audioCreated', 'soundLog']);
    expect(parsed.soundLog.filter((kind) => !['correct', 'miss', 'finish', 'reward'].includes(String(kind)))).toEqual([]);
    expect(probe).not.toContain(nickname);
  });

  test('PLAT-7: 記録を残したあと、別のブラウザで同じ URL を開くと、遊ぶ人も記録も出ず、はじめてと同じ表示になる', async ({ page, browser }) => {
    await seedPlayers(page, []);
    await page.getByRole('textbox').fill('たろう');
    await page.getByRole('button', { name: 'けってい' }).click();
    await expect(changeButton(page)).toBeVisible();
    await finishLesson1(page);
    // 同じブラウザでは、遊ぶ人と記録が残っている。
    await page.reload();
    await expect(playerChoice(page, 'たろう')).toBeVisible();
    expect(await page.evaluate((rk) => localStorage.getItem(rk), RECORDS_KEY)).not.toBeNull();

    const other = await browser.newContext();
    try {
      const fresh = await other.newPage();
      await fresh.goto(page.url());
      await expect(createHeading(fresh)).toBeVisible();
      await expect(selectHeading(fresh)).toHaveCount(0);
      await expect(fresh.getByRole('main')).not.toContainText('たろう');
      expect(await fresh.evaluate(([pk, rk]) => [localStorage.getItem(pk), localStorage.getItem(rk)], [PLAYERS_KEY, RECORDS_KEY] as const)).toEqual([
        null,
        null,
      ]);
    } finally {
      await other.close();
    }
  });
});

/** 個人の情報やログインを思わせることば。 */
const PERSONAL = /ログイン|パスワード|ほんみょう|本名|ねんれい|年齢|なんさい|メール|がっこう|学校|じゅうしょ|住所|でんわ|電話/;
/** ほかの人と記録をくらべる表示。 */
const RANKING = /ランキング|らんきんぐ|じゅんい|順位|みんなの きろく|せかい/;

test.describe('個人の情報を求めない・ランキングがない', () => {
  test('PLAT-8・PLAT-9: すべての画面で、入力欄はニックネームと目じるしだけで、個人の情報の欄も、ほかの端末の人の記録やランキングもない', async ({ page }) => {
    const fields = new Map<ScreenName, string[]>();
    await visitAllScreens(page, async (screen) => {
      const found = await page.evaluate(() =>
        [...document.querySelectorAll('input, textarea, select, [contenteditable]:not([contenteditable="false"])')].map(
          (e) => `${e.tagName.toLowerCase()}:${e.getAttribute('type') ?? ''}:${e.getAttribute('name') ?? ''}`,
        ),
      );
      fields.set(screen, [...(fields.get(screen) ?? []), ...found]);
      // ゲームのお題のことば（「がっこう」「でんわ」もある）とローマ字のガイドは、入れてもらう欄の名前ではないので外す。
      const text = await page.evaluate(() => {
        const body = document.body.cloneNode(true) as HTMLElement;
        for (const e of body.querySelectorAll('[data-testid="prompt-word"], [data-testid="guide"]')) e.remove();
        return body.textContent;
      });
      expect(text, screen).not.toMatch(PERSONAL);
      expect(text, screen).not.toMatch(RANKING);
    });
    // 入力欄があるのは、つくる画面と変える画面だけで、ニックネーム 1 つと目じるし 8 つ。
    const allowed = ['input:text:nickname', 'input:radio:mark'];
    for (const [screen, list] of fields) expect(list.filter((f) => !allowed.includes(f)), screen).toEqual([]);
    const withFields = [...fields].filter(([, list]) => list.length > 0).map(([screen]) => screen);
    expect(withFields.sort()).toEqual(['create', 'edit']);
    for (const screen of ['create', 'edit'] as const) {
      const list = fields.get(screen) ?? [];
      expect(list.filter((f) => f === 'input:text:nickname').length, screen).toBeGreaterThanOrEqual(1);
      expect(list.filter((f) => f === 'input:radio:mark').length, screen).toBeGreaterThanOrEqual(8);
    }
  });
});

test.describe('対応する端末と入力', () => {
  test.describe('タッチだけで操作する端末', () => {
    // Playwright の isMobile は Chromium だけで、メディアクエリへの出方も版によって違う。
    // そのため window.matchMedia を init script で差しかえ、タッチだけの端末の条件を作る。
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        const real = window.matchMedia.bind(window);
        const touchOnly: Record<string, boolean> = {
          '(pointer: coarse) and (hover: none)': true,
          '(any-pointer: fine)': false,
        };
        window.matchMedia = (query: string) => {
          const mql = real(query);
          const forced = touchOnly[query];
          if (forced === undefined) return mql;
          return Object.create(mql, { matches: { value: forced } }) as MediaQueryList;
        };
      });
    });

    /** この端末が、ポインターが粗くホバーできず、細かいポインターがない端末として見えている。 */
    async function expectTouchOnly(page: Page) {
      expect(
        await page.evaluate(() => ({
          coarse: matchMedia('(pointer: coarse) and (hover: none)').matches,
          fine: matchMedia('(any-pointer: fine)').matches,
        })),
      ).toEqual({ coarse: true, fine: false });
    }

    test('PLAT-11: つくる画面に案内が出て、タッチでニックネームと目じるしを決めて遊ぶ人をつくれる', async ({ page }) => {
      await seedPlayers(page, []);
      await expectTouchOnly(page);
      await expect(createHeading(page)).toBeVisible();
      await expect(notice(page)).toBeVisible();
      await page.getByRole('textbox').fill('たろう');
      await page.getByRole('radio', { name: 'りんご' }).click();
      await expect(page.getByRole('radio', { name: 'りんご' })).toBeChecked();
      await page.getByRole('button', { name: 'けってい' }).click();
      await expect(changeButton(page)).toBeVisible();
      await expect(page.getByRole('main').getByRole('img', { name: 'りんご' })).toBeVisible();
      await expect(page.getByRole('main')).toContainText('たろう');
    });

    test('PLAT-11: えらぶ画面に案内が出て、タッチで遊ぶ人をえらべる', async ({ page }) => {
      await seedPlayers(page, [taro]);
      await expectTouchOnly(page);
      await expect(selectHeading(page)).toBeVisible();
      await expect(notice(page)).toBeVisible();
      await playerChoice(page, 'たろう').click();
      await expect(changeButton(page)).toBeVisible();
    });
  });

  test('PLAT-12: マウスが使える端末では、つくる画面にもえらぶ画面にも案内が出ない', async ({ page }) => {
    await seedPlayers(page, []);
    expect(await page.evaluate(() => matchMedia('(any-pointer: fine)').matches)).toBe(true);
    await expect(createHeading(page)).toBeVisible();
    await expect(page.getByTestId('guide-line')).toHaveCount(1);
    await expect(notice(page)).toHaveCount(0);
    await seedPlayers(page, [taro]);
    await expect(selectHeading(page)).toBeVisible();
    await expect(page.getByTestId('guide-line')).toHaveCount(1);
    await expect(notice(page)).toHaveCount(0);
  });

  /** 入力欄（画面の中で打つもの）の数。 */
  const typingFields = (page: Page) => page.locator('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

  test('PLAT-13: 練習の画面に打つための欄やキーのボタンはなく、キーボードの絵のお題のキーを押しても入力にならない', async ({ page }) => {
    await toHome(page);
    await openLessonList(page);
    await lessonRows(page).nth(0).getByRole('button').click();
    await expect(page.locator('section.lesson')).toBeFocused();
    await page.keyboard.press(' ');
    const label = await promptKey(page);
    await expect(typingFields(page)).toHaveCount(0);
    // 画面のボタンは「やめる」と音のスイッチだけ（キーのボタンがない）。
    expect((await page.getByRole('button').allInnerTexts()).map((t) => t.trim()).sort()).toEqual(['おと あり', 'やめる'].sort());
    const before = await progress(page);
    await page.locator(`.keyboard [data-key="${keyToPress(label)}"]`).click();
    await page.locator('.keyboard [data-key="q"]').click();
    expect(await progress(page)).toEqual(before);
    await expect(page.getByTestId('misses')).toHaveText('0');
    await expect(page.locator('[data-feedback]')).toHaveCount(0);
    // 物理キーボードで打てば進む。
    await page.locator('section.lesson').focus();
    await typePrompt(page);
    await expect(page.getByTestId('progress')).toHaveText(`2 / ${String(before.total)}`);
  });

  test('PLAT-13: ゲームの画面に打つための欄やキーの絵・ボタンはなく、ことばを押しても入力にならない', async ({ page }) => {
    await toHome(page);
    await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
    await stageRows(page).nth(0).getByRole('button').click();
    await expect(page.locator('section.game')).toBeFocused();
    await page.keyboard.press(' ');
    await expect(page.getByTestId('prompt-word')).toBeVisible();
    await expect(typingFields(page)).toHaveCount(0);
    await expect(page.locator('[data-key]')).toHaveCount(0);
    expect((await page.getByRole('button').allInnerTexts()).map((t) => t.trim()).sort()).toEqual(['おと あり', 'やめる'].sort());
    await page.getByTestId('prompt-word').click();
    await page.getByTestId('guide').click();
    await expect(page.getByTestId('progress')).toHaveText(/^1 \//);
    await expect(page.locator('[data-feedback]')).toHaveCount(0);
  });
});

/** 横のスクロール・縦のスクロールと、画面の外にはみ出した（縦にスクロールしないと見えない）部品。 */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const width = root.clientWidth;
    const height = window.innerHeight;
    const selector = [
      'button',
      '[data-testid="prompt-key"]',
      '[data-testid="prompt-word"]',
      '[data-testid="guide"]',
      'svg.keyboard',
      'svg.hands',
      '[data-testid="guide-character"]',
      '[data-testid="guide-line"]',
      '[data-testid="keyboard-notice"]',
    ].join(', ');
    const outside = [...document.querySelectorAll(selector)]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return false;
        return r.left < -0.5 || r.top < -0.5 || r.right > width + 0.5 || r.bottom > height + 0.5;
      })
      .map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''} ${e.textContent.trim().slice(0, 20)}`);
    return { horizontal: root.scrollWidth > width, scrollY: window.scrollY, outside };
  });
}

/** 画面にある、PLAT-14 で見えていてほしい部品の種類。 */
async function partsOf(page: Page) {
  return page.evaluate(() =>
    (
      [
        ['prompt-key', '[data-testid="prompt-key"]'],
        ['prompt-word', '[data-testid="prompt-word"]'],
        ['guide', '[data-testid="guide"]'],
        ['keyboard', 'svg.keyboard'],
        ['hands', 'svg.hands'],
        ['guide-line', '[data-testid="guide-line"]'],
        ['button', 'main button'],
      ] as const
    )
      .filter(([, sel]) => document.querySelector(sel) !== null)
      .map(([name]) => name),
  );
}

test.describe('画面の大きさ（横 1024 × 縦 600）', () => {
  test.use({ viewport: { width: 1024, height: 600 } });

  test('PLAT-14: すべての画面で横のスクロールが出ず、打つ文字・ガイド・ボタン・キーボードと手の絵・案内役が縦にスクロールせずに見えている', async ({ page }) => {
    const parts = new Map<ScreenName, Set<string>>();
    await visitAllScreens(page, async (screen) => {
      expect(await layoutProblems(page), screen).toEqual({ horizontal: false, scrollY: 0, outside: [] });
      parts.set(screen, new Set([...(parts.get(screen) ?? []), ...(await partsOf(page))]));
    });
    // 確かめた部品が、その画面にたしかにあった。
    expect([...(parts.get('lessonReady') ?? [])]).toEqual(expect.arrayContaining(['keyboard', 'hands', 'guide-line', 'button']));
    expect([...(parts.get('lessonTyping') ?? [])]).toEqual(expect.arrayContaining(['prompt-key', 'keyboard', 'hands', 'guide-line', 'button']));
    expect([...(parts.get('gameTyping') ?? [])]).toEqual(expect.arrayContaining(['prompt-word', 'guide', 'guide-line', 'button']));
    expect([...(parts.get('lessonResult') ?? [])]).toEqual(expect.arrayContaining(['guide-line', 'button']));
    expect([...(parts.get('gameResult') ?? [])]).toEqual(expect.arrayContaining(['guide-line', 'button']));
    for (const screen of ALL_SCREENS) expect([...(parts.get(screen) ?? [])], screen).toContain('button');
  });

  test('PLAT-14: よい結果の結果の画面（にじいろの うんち付き）でも、横のスクロールが出ず、絵・案内役・ボタンが縦にスクロールせずに見えている', async ({ page }) => {
    await toHome(page);
    await finishLesson1(page);
    const rainbow = page.getByRole('img', { name: 'にじいろの うんち', exact: true });
    await expect(rainbow).toBeVisible();
    await expect(rainbow).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page)).toEqual({ horizontal: false, scrollY: 0, outside: [] });
    await resultToHome(page);
    await finishGame1(page);
    await expect(rainbow).toBeVisible();
    await expect(rainbow).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page)).toEqual({ horizontal: false, scrollY: 0, outside: [] });
  });

  test('PLAT-14: 遊ぶ人が 6 人（いちばん多い）でニックネームが 8 もじのえらぶ画面でも、すべてのボタンと案内役が見えている', async ({ page }) => {
    const marks = ['cat', 'bread', 'train', 'fish', 'apple', 'airplane'];
    const names = ['あいうえおかきく', 'さしすせそたちつ', 'なにぬねのはひふ', 'まみむめもやゆよ', 'らりるれろわをん', 'アイウエオカキク'];
    await seedPlayers(
      page,
      names.map((nickname, i) => ({ id: i + 1, nickname, mark: marks[i] ?? 'cat' })),
    );
    await expect(selectHeading(page)).toBeVisible();
    await expect(page.locator('.player-row')).toHaveCount(6);
    expect(await layoutProblems(page)).toEqual({ horizontal: false, scrollY: 0, outside: [] });
  });

  test('PLAT-14: 「きろく」の画面は、記録が多くても「ホームへ」「きろくを けす」が見えて、ステージの行のならびはその中で縦にスクロールする', async ({ page }) => {
    type Rec = { score?: number; accuracy: number; speed?: number; playedAt: string };
    const series = (game: boolean): Rec[] =>
      Array.from({ length: 10 }, (_, i) => ({
        ...(game ? { score: 190 + i, speed: 3 } : {}),
        accuracy: 90 + i,
        playedAt: `2026-03-${String(10 + i)}T03:00:00.000Z`,
      }));
    const stage = (game: boolean) => {
      const recent = series(game);
      return { recent, best: recent[recent.length - 1], medal: 'gold' };
    };
    const records: Record<string, unknown> = {};
    for (let i = 1; i <= 7; i++) records[`game-${String(i)}`] = stage(true);
    for (let i = 1; i <= 9; i++) records[`lesson-${String(i)}`] = stage(false);
    await seedPlayers(page, [taro]);
    await page.evaluate(([rk, value]) => {
      localStorage.setItem(rk, value);
    }, [RECORDS_KEY, JSON.stringify({ '1': records })] as const);
    await page.reload();
    await playerChoice(page, 'たろう').click();
    await page.getByRole('button', { name: 'きろく', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'きろく', exact: true })).toBeVisible();
    const row = (n: number): Locator => page.getByRole('listitem').filter({ hasText: new RegExp(`^${String(n)}\\. `) });
    for (const which of ['ことばの ゲーム', 'きほんの れんしゅう'] as const) {
      await page.getByRole('button', { name: which, exact: true }).click();
      const last = row(which === 'ことばの ゲーム' ? 7 : 9);
      await expect(last).toBeAttached();
      expect(await layoutProblems(page), which).toEqual({ horizontal: false, scrollY: 0, outside: [] });
      // ステージの行のならびの入れもの（行を持つ list）が縦にスクロールする。
      const scroller = page.getByRole('list').filter({ has: row(1) }).first();
      const info = await scroller.evaluate((el) => ({ overflowY: getComputedStyle(el).overflowY, scrollable: el.scrollHeight > el.clientHeight }));
      expect(['auto', 'scroll']).toContain(info.overflowY);
      expect(info.scrollable).toBe(true);
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      expect(await layoutProblems(page), which).toEqual({ horizontal: false, scrollY: 0, outside: [] });
    }
  });
});

test.describe('通信が切れたとき', () => {
  /** ページの例外と、失敗した通信を集める。 */
  function watchErrors(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('requestfailed', (request) => errors.push(`failed ${request.url()}`));
    return errors;
  }

  test('PLAT-15: 開いたあとで通信を切っても、練習を最後まで遊んで、結果の画面（案内役の絵も）まで進める', async ({ page, context }) => {
    await toHome(page);
    const errors = watchErrors(page);
    await context.setOffline(true);
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);
    await finishLesson1(page);
    const image = page.getByTestId('guide-character').getByRole('img');
    await expect(image).toHaveJSProperty('complete', true);
    expect(await image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    const rainbow = page.getByRole('img', { name: 'にじいろの うんち', exact: true });
    await expect(rainbow).toHaveJSProperty('complete', true);
    expect(await rainbow.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'いちらんへ' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('PLAT-15: 開いたあとで通信を切っても、ゲームを最後まで遊んで、結果の画面（案内役の絵も）まで進める', async ({ page, context }) => {
    await toHome(page);
    const errors = watchErrors(page);
    await context.setOffline(true);
    await finishGame1(page);
    const image = page.getByTestId('guide-character').getByRole('img');
    await expect(image).toHaveJSProperty('complete', true);
    expect(await image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    const rainbow = page.getByRole('img', { name: 'にじいろの うんち', exact: true });
    await expect(rainbow).toHaveJSProperty('complete', true);
    expect(await rainbow.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe('キーボードだけで操作する', () => {
  /** Tab で target まで選択の位置を動かす。とちゅうで選んだもの（音のスイッチは sound）を返す。 */
  async function tabTo(page: Page, target: Locator): Promise<string[]> {
    const passed: string[] = [];
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      if (await target.evaluate((e) => e === document.activeElement)) return passed;
      passed.push(
        await page.evaluate(() => {
          const e = document.activeElement;
          return e?.closest('.sound-switch') ? 'sound' : (e?.textContent ?? '').trim();
        }),
      );
    }
    throw new Error(`Tab で選べない（とちゅう: ${passed.join(' / ')}）`);
  }

  test('PLAT-16: えらぶ → ホーム → レッスンの一覧 → レッスンを終える → 結果 → 「いちらんへ」を、キーボードだけで最後まで進める', async ({ page }) => {
    await seedPlayers(page, [taro]);
    // えらぶ画面: 前回の人が選択の位置にある。
    await expect(playerChoice(page, 'たろう')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(changeButton(page)).toBeVisible();
    // ホーム画面: 画面の操作は音のスイッチより先に選べる。
    const lessonsButton = page.getByRole('button', { name: 'きほんの れんしゅう', exact: true });
    expect(await tabTo(page, lessonsButton)).not.toContain('sound');
    await page.keyboard.press('Enter');
    await expect(lessonRows(page)).toHaveCount(9);
    await expect(lessonRows(page).nth(0).getByRole('button')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await expect(page.locator('section.lesson')).toBeFocused();
    await playLesson(page);
    await expect(resultScreen(page)).toBeVisible();
    const toList = page.getByRole('button', { name: 'いちらんへ' });
    expect(await tabTo(page, toList)).not.toContain('sound');
    await page.keyboard.press('Enter');
    await expect(lessonRows(page)).toHaveCount(9);
    await expect(page.getByRole('heading', { name: 'きほんの れんしゅう' })).toBeVisible();
  });
});
