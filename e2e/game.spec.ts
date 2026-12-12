// 受け入れテスト: docs/spec/game.md の GAME-*（画面の操作で確かめるもの）と、ゲームにかかわる RECORD-1/3/7/8/9・PLAYER-18・PLAYER-31。画面（ブラウザ）だけを操作する。
// ことばは画面（ことばとローマ字のガイド）から読んで打つ。時間は page.clock の止めた時計で決める（実時間では待たない）。
// ことばの集まり（GAME-13〜15）と得点の数式の細かい境目は、画面ではなく単体テスト（src/data/words/words.test.ts と src/domain/game.acceptance.test.ts）が確かめる。
import { expect, test, type Page } from '@playwright/test';

const PLAYERS_KEY = 'unk-typing:v1:players';
const RECORDS_KEY = 'unk-typing:v1:records';

const NAMES = ['ひらがな 1 もじ', 'みじかい ことば', 'ことば', 'にごる おと', 'ちいさい ゃ・ゅ・ょ', 'っ と ー', 'ぜんぶ まぜ'];
const HIRAGANA = /^[ぁ-んー]+$/;

type Rec = { score: number; accuracy: number; speed: number; playedAt: string };
type StageRec = { recent: Rec[]; best: Rec; medal: 'bronze' | 'silver' | 'gold' };
const rec = (score: number, accuracy: number, speed: number): Rec => ({ score, accuracy, speed, playedAt: '2026-03-10T03:00:00.000Z' });
const stageRec = (r: Rec, medal: StageRec['medal'] = 'bronze'): StageRec => ({ recent: [r], best: r, medal });

const BASE = new Date('2030-01-01T00:00:00.000Z');

/** 遊ぶ人「たろう」を 1 人つくって選んだ状態でホームを開く。frozen なら時計を後で止められるようにしておく。 */
async function start(page: Page, records: Record<string, Record<string, StageRec>> = {}, frozen = false) {
  if (frozen) await page.clock.install({ time: BASE });
  await page.goto('./');
  await page.evaluate(
    ([pk, rk, players, recs]) => {
      localStorage.clear();
      localStorage.setItem(pk, players);
      localStorage.setItem(rk, recs);
    },
    [PLAYERS_KEY, RECORDS_KEY, JSON.stringify({ players: [{ id: 1, nickname: 'たろう', mark: 'fish' }], lastSelectedId: 1, nextId: 2 }), JSON.stringify(records)] as const,
  );
  await page.reload();
  await page.getByRole('button', { name: /^\S+ たろう$/ }).click();
  await expect(changeButton(page)).toBeVisible();
}

/** 時計を止める（このあとは runFor / fastForward で進めたぶんだけ時間がたつ）。 */
async function freeze(page: Page) {
  await page.clock.pauseAt(new Date(BASE.getTime() + 10 * 60 * 1000));
}

const main = (page: Page) => page.getByRole('main');
const text = async (page: Page) => (await main(page).innerText()).replace(/\s+/g, ' ');
const changeButton = (page: Page) => page.getByRole('button', { name: 'あそぶ ひとを かえる' });
const homeButton = (page: Page) => page.getByRole('button', { name: 'ホームへ' });
const stageRows = (page: Page) => page.locator('section.stages li');
const gameScreen = (page: Page) => page.locator('section.game');
const resultScreen = (page: Page) => page.locator('section.result');
const prompt = (page: Page) => page.getByTestId('prompt-word');
const guide = (page: Page) => page.getByTestId('guide');
const progressOf = (page: Page) => page.getByTestId('progress');
const quit = (page: Page) => page.getByRole('button', { name: 'やめる' });

async function openStages(page: Page) {
  await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ことばの ゲーム' })).toBeVisible();
  await expect(stageRows(page)).toHaveCount(7);
}

/** 一覧からステージ n を選び、じゅんびの画面（キー入力を受け付ける状態）まで進む。 */
async function pick(page: Page, n: number) {
  await stageRows(page).nth(n - 1).getByRole('button').click();
  await expectReady(page, n);
}

async function expectReady(page: Page, n: number) {
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(`${String(n)}. ${NAMES[n - 1] ?? ''}`);
  await expect(prompt(page)).toHaveCount(0);
  // 画面が最初のフォーカスを受け取ってから打つ（その前のキーは届かないことがある）。
  await expect(gameScreen(page)).toBeFocused();
}

/** ホームからステージ n のじゅんびの画面まで進む。 */
async function openReady(page: Page, n: number) {
  await openStages(page);
  await pick(page, n);
}

async function begin(page: Page) {
  await page.keyboard.press(' ');
  await expect(prompt(page)).toBeVisible();
}

async function openTyping(page: Page, n: number) {
  await openReady(page, n);
  await begin(page);
}

async function wrongKeys(page: Page, n: number) {
  for (let i = 0; i < n; i++) await page.keyboard.press('v'); // v は、どのステージのことばの先頭でも正しいキーにならない
}

const numberOf = async (page: Page, testId: string) => Number(await page.getByTestId(testId).textContent());
const totalOf = async (page: Page) => Number(/\/ (\d+)$/.exec((await progressOf(page).textContent())?.trim() ?? '')?.[1]);

/**
 * いま出ている（じゅんびの画面で始めたあとの）ゲームを最後まで打つ。出たことばと、正しく打ったキーの数を返す。
 * beforeLastKey は、最後のキーを打つ直前に（そのゲームで正しく打つキーの数を渡して）呼ぶ。時計を進めるのに使う。
 */
async function playOut(page: Page, { beforeLastKey }: { beforeLastKey?: (totalKeys: number) => Promise<void> } = {}) {
  const total = await totalOf(page);
  const words: string[] = [];
  let keys = 0;
  for (let i = 1; i <= total; i++) {
    await expect(progressOf(page)).toHaveText(`${String(i)} / ${String(total)}`);
    words.push((await prompt(page).textContent())?.trim() ?? '');
    const romaji = (await guide(page).textContent())?.trim() ?? '';
    expect(romaji).toMatch(/^[a-z-]+$/);
    for (let k = 0; k < romaji.length; k++) {
      if (i === total && k === romaji.length - 1) await beforeLastKey?.(keys + 1);
      await page.keyboard.press(romaji.charAt(k));
      keys++;
    }
  }
  // 止めた時計では、画面の切り替えのタイマーが進まない。最後のキーの時刻には影響しない小さな刻みだけ進める。
  await page.clock.runFor(20).catch(() => undefined);
  await expect(resultScreen(page)).toBeVisible();
  return { words, keys };
}

/** 結果の画面の 4 つの数字。 */
async function resultNumbers(page: Page) {
  const read = async (label: string) => (await page.locator('.result-item').filter({ hasText: label }).locator('dd').textContent())?.trim() ?? '';
  return { score: await read('とくてん'), accuracy: await read('せいかくさ'), speed: await read('はやさ'), misses: await read('ミス') };
}

/** 仕様の式どおりの結果（時間は 1 秒に満たなければ 1 秒）。 */
function expected(keys: number, misses: number, elapsedMs: number) {
  const ms = Math.max(1000, elapsedMs);
  const accuracy = Math.floor((keys * 100) / (keys + misses));
  const speed = Math.floor((keys * 60 * 1000) / ms);
  const score = Math.floor((speed * accuracy) / 100);
  return { score: String(score), accuracy: `${String(accuracy)}%`, speed: String(speed), misses: String(misses) };
}

test.describe('ステージの一覧', () => {
  test('GAME-5/6: 7 つのステージが番号順に表の名前で並び、遊んだことのない人でもどれも選べる', async ({ page }) => {
    await start(page);
    await openStages(page);
    for (let i = 0; i < 7; i++) {
      const row = stageRows(page).nth(i);
      await expect(row.locator('.lesson-number')).toHaveText(String(i + 1));
      await expect(row.locator('.lesson-name')).toHaveText(NAMES[i] ?? '');
      await expect(row.getByRole('button')).toBeEnabled();
    }
  });

  test('GAME-4: 「ホームへ」でホーム画面になる', async ({ page }) => {
    await start(page);
    await openStages(page);
    await homeButton(page).click();
    await expect(changeButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'ことばの ゲーム', exact: true })).toBeVisible();
  });

  test('GAME-27: メダルとじこベストを持つステージにだけそれらが出て、遊んでいないステージには出ない', async ({ page }) => {
    await start(page, {
      '1': { 'game-2': stageRec(rec(210, 95, 220), 'silver'), 'game-5': stageRec(rec(77, 80, 96), 'bronze') },
    });
    await openStages(page);
    await expect(stageRows(page).nth(1).getByTestId('stage-best')).toContainText('210');
    await expect(stageRows(page).nth(1).locator('[data-medal]')).toHaveAttribute('data-medal', 'silver');
    await expect(stageRows(page).nth(4).getByTestId('stage-best')).toContainText('77');
    await expect(stageRows(page).nth(4).locator('[data-medal]')).toHaveAttribute('data-medal', 'bronze');
    for (const i of [0, 2, 3, 5, 6]) {
      await expect(stageRows(page).nth(i).getByTestId('stage-best')).toHaveCount(0);
      await expect(stageRows(page).nth(i).locator('[data-medal]')).toHaveCount(0);
    }
  });
});

test.describe('じゅんび', () => {
  test('GAME-7: ステージを選ぶとじゅんびの画面になり、ステージの名前が出て、ことばはまだ出ない', async ({ page }) => {
    await start(page);
    await openReady(page, 3);
    await expect(guide(page)).toHaveCount(0);
  });

  test('GAME-8: スペースキーで 1 つめのことばが表示される', async ({ page }) => {
    await start(page);
    await openReady(page, 2);
    await begin(page);
    await expect(progressOf(page)).toHaveText('1 / 10');
  });

  test('GAME-9: スペース以外の英字のキーではじゅんびのまま、ことばは出ない', async ({ page }) => {
    await start(page);
    await openReady(page, 2);
    for (const key of ['a', 'k', 'Enter']) await page.keyboard.press(key);
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await expect(prompt(page)).toHaveCount(0);
    await expect(guide(page)).toHaveCount(0);
    await begin(page); // そのあと、スペースでは始まる
  });
});

test.describe('ことばを打つ', () => {
  test('GAME-1: ことばがひらがなで出て、その下にローマ字のガイドが出る', async ({ page }) => {
    await start(page);
    await openTyping(page, 3);
    expect((await prompt(page).textContent())?.trim()).toMatch(HIRAGANA);
    expect((await guide(page).textContent())?.trim()).toMatch(/^[a-z-]+$/);
    const word = await prompt(page).boundingBox();
    const romaji = await guide(page).boundingBox();
    expect(romaji?.y ?? 0).toBeGreaterThan((word?.y ?? 0) + (word?.height ?? 0) - 1);
    await expect(page.locator('[data-key], [data-finger]')).toHaveCount(0); // キーボードの絵・手の絵は出さない
  });

  test('GAME-2: 最後まで打つと Enter なしで次のことばが出て、何問めかが 1 つ進む', async ({ page }) => {
    await start(page);
    await openTyping(page, 2);
    const first = (await prompt(page).textContent()) ?? '';
    const romaji = (await guide(page).textContent()) ?? '';
    for (const ch of romaji) await page.keyboard.press(ch);
    await expect(progressOf(page)).toHaveText('2 / 10');
    expect(await prompt(page).textContent()).not.toBe(first);
    expect(await numberOf(page, 'misses')).toBe(0);
  });

  test('GAME-10: ミスになるキーでミスが 1 つ増え、ことばと何問めかは変わらない', async ({ page }) => {
    await start(page);
    await openTyping(page, 2);
    const word = await prompt(page).textContent();
    await wrongKeys(page, 1);
    expect(await numberOf(page, 'misses')).toBe(1);
    await wrongKeys(page, 1);
    expect(await numberOf(page, 'misses')).toBe(2);
    await expect(prompt(page)).toHaveText(word ?? '');
    await expect(progressOf(page)).toHaveText('1 / 10');
  });

  test('GAME-16: ことばが出たまま何も押さずに 5 分たっても何も変わらない', async ({ page }) => {
    await start(page, {}, true);
    await openReady(page, 3);
    await freeze(page);
    await begin(page);
    await wrongKeys(page, 2);
    const before = [await prompt(page).textContent(), await progressOf(page).textContent(), await numberOf(page, 'misses')];
    await page.clock.fastForward('05:00');
    expect([await prompt(page).textContent(), await progressOf(page).textContent(), await numberOf(page, 'misses')]).toEqual(before);
    await expect(prompt(page)).toBeVisible();
    await expect(resultScreen(page)).toHaveCount(0);
  });
});

test.describe('出題', () => {
  test('GAME-11: ステージ 1 は 20 回、どれもひらがな 1 文字で、同じ文字は 2 回出ない', async ({ page }) => {
    await start(page);
    await openTyping(page, 1);
    const { words } = await playOut(page);
    expect(words).toHaveLength(20);
    for (const w of words) expect(w).toMatch(/^[ぁ-ん]$/);
    expect(new Set(words).size).toBe(20);
  });

  for (const n of [2, 3, 4, 5, 6, 7]) {
    test(`GAME-12: ステージ ${String(n)} は 10 回、同じことばは 2 回出ない`, async ({ page }) => {
      await start(page);
      await openTyping(page, n);
      const { words } = await playOut(page);
      expect(words).toHaveLength(10);
      for (const w of words) expect(w).toMatch(HIRAGANA);
      expect(new Set(words).size).toBe(10);
    });
  }
});

test.describe('結果', () => {
  test('GAME-17: 最後のことばを打ち終えると結果の画面になり、得点・正確さ・速さ・ミスが出る', async ({ page }) => {
    await start(page);
    await openTyping(page, 2);
    await wrongKeys(page, 2);
    await playOut(page);
    await expect(prompt(page)).toHaveCount(0);
    const t = await text(page);
    for (const label of ['とくてん', 'せいかくさ', 'はやさ', 'ミス']) expect(t).toContain(label);
    expect((await resultNumbers(page)).misses).toBe('2');
  });

  test('GAME-18: ミス 0 で、速さがちょうど 120 になる時間（キー数 ÷ 2 秒。60 キーなら 30 秒）で終えると、速さ 120・正確さ 100%・得点 120', async ({ page }) => {
    await start(page, {}, true);
    await openReady(page, 1);
    await freeze(page);
    await begin(page);
    await playOut(page, { beforeLastKey: (keys) => page.clock.runFor(keys * 500) });
    expect(await resultNumbers(page)).toEqual({ score: '120', accuracy: '100%', speed: '120', misses: '0' });
  });

  test('GAME-19: ミス 3 なら正確さ キー ÷（キー + 3）の切り捨て、得点 = 速さ × 正確さ ÷ 100 の切り捨て（60 キー・30 秒なら 120 / 95% / 114）', async ({ page }) => {
    await start(page, {}, true);
    await openReady(page, 1);
    await freeze(page);
    await begin(page);
    await wrongKeys(page, 3);
    // 30 秒のゲーム。キー数はことば次第なので、仕様の式で期待を出す。
    const { keys } = await playOut(page, { beforeLastKey: () => page.clock.runFor(30_000) });
    expect(await resultNumbers(page)).toEqual(expected(keys, 3, 30_000));
  });

  test('GAME-20: 45 秒・ミス 10 でも、仕様の式（切り捨て）どおりの速さ・正確さ・得点になる', async ({ page }) => {
    await start(page, {}, true);
    await openReady(page, 1);
    await freeze(page);
    await begin(page);
    await wrongKeys(page, 10);
    const { keys } = await playOut(page, { beforeLastKey: () => page.clock.runFor(45_000) });
    expect(await resultNumbers(page)).toEqual(expected(keys, 10, 45_000));
  });

  test('GAME-7-1: 1 秒たたずに終えても、時間は 1 秒として計算する（速さ = キー数 × 60、正確さ 100%、得点 = 速さ）', async ({ page }) => {
    await start(page, {}, true);
    await openReady(page, 1);
    await freeze(page);
    await begin(page);
    const { keys } = await playOut(page, { beforeLastKey: () => page.clock.runFor(300) });
    expect(await resultNumbers(page)).toEqual({ score: String(keys * 60), accuracy: '100%', speed: String(keys * 60), misses: '0' });
  });

  test('GAME-21: じゅんびの画面で 1 分待っても、その時間は速さの計算に入らない', async ({ page }) => {
    await start(page, {}, true);
    await openReady(page, 1);
    await freeze(page);
    await page.clock.runFor(60_000);
    await begin(page);
    const { keys } = await playOut(page, { beforeLastKey: () => page.clock.runFor(30_000) });
    expect(await resultNumbers(page)).toEqual(expected(keys, 0, 30_000));
  });
});

test.describe('結果からの行き先', () => {
  test('GAME-22: 「もういちど」で同じステージのじゅんびになり、何問めかとミスは最初から', async ({ page }) => {
    await start(page);
    await openTyping(page, 2);
    await wrongKeys(page, 2);
    await playOut(page);
    await page.getByRole('button', { name: 'もういちど' }).click();
    await expectReady(page, 2);
    await begin(page);
    await expect(progressOf(page)).toHaveText('1 / 10');
    expect(await numberOf(page, 'misses')).toBe(0);
  });

  for (const n of [1, 2, 3, 4, 5, 6]) {
    test(`GAME-23: ステージ ${String(n)} の結果で「つぎへ」を選ぶとステージ ${String(n + 1)} のじゅんびになる`, async ({ page }) => {
      await start(page);
      await openTyping(page, n);
      await playOut(page);
      await page.getByRole('button', { name: 'つぎへ' }).click();
      await expectReady(page, n + 1);
    });
  }

  test('GAME-24: ステージ 7 の結果には「つぎへ」が出ず、「もういちど」と「いちらんへ」が出る', async ({ page }) => {
    await start(page);
    await openTyping(page, 7);
    await playOut(page);
    await expect(page.getByRole('button', { name: 'もういちど' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'いちらんへ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'つぎへ' })).toHaveCount(0);
  });

  test('GAME-25: 「いちらんへ」でステージの一覧になる', async ({ page }) => {
    await start(page);
    await openTyping(page, 2);
    await playOut(page);
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await expect(page.getByRole('heading', { name: 'ことばの ゲーム' })).toBeVisible();
    await expect(stageRows(page)).toHaveCount(7);
  });
});

test.describe('とちゅうでやめる', () => {
  test('GAME-3/26: じゅんびでもとちゅうでも、「やめる」でも Esc でもステージの一覧にもどる', async ({ page }) => {
    await start(page);
    await openStages(page);
    for (const how of ['button', 'esc'] as const) {
      for (const typing of [false, true]) {
        await pick(page, 2);
        await expect(quit(page)).toBeVisible();
        if (typing) {
          await begin(page);
          await expect(quit(page)).toBeVisible();
        }
        if (how === 'button') await quit(page).click();
        else await page.keyboard.press('Escape');
        await expect(stageRows(page)).toHaveCount(7);
        await expect(gameScreen(page)).toHaveCount(0);
      }
    }
  });
});

test.describe('ほかの仕様の、ゲームでの確かめ', () => {
  test('PLAYER-18: じゅんびとゲームのとちゅうでは、遊ぶ人を切り替える操作が出ない', async ({ page }) => {
    await start(page);
    await openReady(page, 1);
    await expect(changeButton(page)).toHaveCount(0);
    await begin(page);
    await expect(changeButton(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'かえる' })).toHaveCount(0);
  });

  test('PLAYER-31: ホームの「ことばの ゲーム」でステージの一覧が出て、「じゅんびちゅう」の仮の画面ではない', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
    await expect(stageRows(page)).toHaveCount(7);
    await expect(page.getByText('じゅんびちゅう')).toHaveCount(0);
  });
});

const recordRow = (page: Page, n: number) => page.locator('.record-row').filter({ hasText: new RegExp(`^${String(n)}\\. `) });

/** 「きろく」の画面（ことばの ゲーム）のステージ n の じこベスト の数字。 */
async function bestNumbers(page: Page, n: number) {
  const row = recordRow(page, n);
  const dts = await row.locator('dt').allTextContents();
  const dds = await row.locator('dd').allTextContents();
  const out: Record<string, string> = {};
  dts.forEach((dt, i) => (out[dt.trim()] = (dds[i] ?? '').trim()));
  return out;
}

async function toRecords(page: Page) {
  await page.getByRole('button', { name: 'いちらんへ' }).click();
  await homeButton(page).click();
  await page.getByRole('button', { name: 'きろく', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'きろく', exact: true })).toBeVisible();
}

test.describe('ゲームの記録', () => {
  test('RECORD-1: ステージを終えると、その結果が「きろく」の画面のそのステージに出る', async ({ page }) => {
    await start(page);
    await openTyping(page, 2);
    await wrongKeys(page, 1);
    await playOut(page);
    const result = await resultNumbers(page);
    await toRecords(page);
    const nums = await bestNumbers(page, 2);
    expect(nums['とくてん']).toBe(result.score);
    expect(nums['せいかくさ']).toBe(result.accuracy);
    expect(nums['はやさ']).toBe(result.speed);
    await expect(recordRow(page, 2).getByText('まだ あそんでいないよ')).toHaveCount(0);
    await expect(recordRow(page, 3).getByText('まだ あそんでいないよ')).toBeVisible();
  });

  test('RECORD-3: 結果の画面が出る前にやめたプレイは「きろく」の画面に増えない（Esc・「やめる」）', async ({ page }) => {
    await start(page, { '1': { 'game-1': stageRec(rec(500, 100, 500), 'gold') } });
    await openStages(page);
    for (const how of ['esc', 'button'] as const) {
      await pick(page, 1);
      await begin(page);
      await page.keyboard.press('v');
      if (how === 'esc') await page.keyboard.press('Escape');
      else await quit(page).click();
      await expect(stageRows(page)).toHaveCount(7);
    }
    await pick(page, 2); // 1 回も遊んでいないステージも、じゅんびでやめる
    await page.keyboard.press('Escape');
    await homeButton(page).click();
    await page.getByRole('button', { name: 'きろく', exact: true }).click();
    expect((await bestNumbers(page, 1))['とくてん']).toBe('500');
    await expect(recordRow(page, 1).locator('ul li, ol li')).toHaveCount(1);
    await expect(recordRow(page, 2).getByText('まだ あそんでいないよ')).toBeVisible();
  });

  test('RECORD-7: じこベストより高い得点なら「じこベスト こうしん」が出て、「きろく」のじこベストが今回の結果になる', async ({ page }) => {
    await start(page, { '1': { 'game-1': stageRec(rec(1, 50, 2)) } });
    await openTyping(page, 1);
    await playOut(page);
    expect(await text(page)).toContain('じこベスト こうしん');
    const result = await resultNumbers(page);
    await toRecords(page);
    const nums = await bestNumbers(page, 1);
    expect(nums['とくてん']).toBe(result.score);
    expect(nums['せいかくさ']).toBe(result.accuracy);
    expect(nums['はやさ']).toBe(result.speed);
  });

  test('RECORD-8: じこベストより低い得点なら「じこベスト こうしん」は出ず、じこベストは変わらない', async ({ page }) => {
    await start(page, { '1': { 'game-1': stageRec(rec(9_999_999, 100, 9_999_999), 'gold') } });
    await openTyping(page, 1);
    await playOut(page);
    expect(await text(page)).not.toContain('じこベスト こうしん');
    await toRecords(page);
    const nums = await bestNumbers(page, 1);
    expect(nums['とくてん']).toBe('9999999');
    expect(nums['はやさ']).toBe('9999999');
  });

  test('RECORD-9: 前回の記録があると、得点・正確さ・速さの前回との差が出て、上がったものには「アップ」がつく', async ({ page }) => {
    await start(page, { '1': { 'game-1': stageRec(rec(10, 50, 5)) } });
    await openTyping(page, 1);
    await playOut(page);
    const result = await resultNumbers(page);
    const diff = async (name: string) => (await page.locator(`[data-diff="${name}"] dd`).textContent())?.trim();
    expect(await diff('score')).toBe(`+${String(Number(result.score) - 10)} アップ`);
    expect(await diff('accuracy')).toBe(`+${String(Number.parseInt(result.accuracy, 10) - 50)} アップ`);
    expect(await diff('speed')).toBe(`+${String(Number(result.speed) - 5)} アップ`);
  });

  test('RECORD-9: 前回より下がったものには「アップ」がつかず、同じなら 0 と出る', async ({ page }) => {
    await start(page, { '1': { 'game-1': stageRec(rec(9_999_999, 100, 9_999_999), 'gold') } });
    await openTyping(page, 1);
    await playOut(page);
    const result = await resultNumbers(page);
    expect((await page.locator('[data-diff="score"] dd').textContent())?.trim()).toBe(`-${String(9_999_999 - Number(result.score))}`);
    expect((await page.locator('[data-diff="accuracy"] dd').textContent())?.trim()).toBe('0');
    expect(await text(page)).not.toContain('アップ');
  });
});
