// 受け入れテスト: docs/spec/presentation.md の LOOK-10〜19（音）。画面（ブラウザ）だけを操作する。
// 鳴らそうとした効果音は、ADR sound-synth-and-probe の window.__unkTyping（soundLog・audioCreated）から読む。実際の音は聞かない。
// 音の作り（長さ・gain・例外）は src/ui/sound.acceptance.test.ts（Vitest）が確かめる。
import { expect, test, type Page } from '@playwright/test';
import { playLesson, typePrompt, typeWrong } from './helpers';

const PLAYERS_KEY = 'unk-typing:v1:players';
const SOUND_KEY = 'unk-typing:v1:sound';
const taro = { id: 1, nickname: 'たろう', mark: 'fish' };
const hanako = { id: 2, nickname: 'はなこ', mark: 'airplane' };
const BASE = new Date('2030-01-01T00:00:00.000Z');

type Probe = { soundLog: string[]; audioCreated: boolean };
const probe = (page: Page) =>
  page.evaluate(() => {
    const p = (window as unknown as { __unkTyping?: { soundLog: string[]; audioCreated: boolean } }).__unkTyping;
    return p ? { soundLog: [...p.soundLog], audioCreated: p.audioCreated } : null;
  }) as Promise<Probe | null>;
const soundLog = async (page: Page) => (await probe(page))?.soundLog ?? [];

/** 保存を作り直して読み込み直す。sound が undefined なら音の保存は作らない。 */
async function seed(page: Page, players: { id: number; nickname: string; mark: string }[], sound?: string) {
  await page.goto('./');
  await page.evaluate(
    ([pk, sk, playersRaw, soundRaw]) => {
      localStorage.clear();
      if (playersRaw !== '') localStorage.setItem(pk, playersRaw);
      if (soundRaw !== '') localStorage.setItem(sk, soundRaw);
    },
    [
      PLAYERS_KEY,
      SOUND_KEY,
      players.length === 0 ? '' : JSON.stringify({ players, lastSelectedId: players[0]?.id ?? null, nextId: players.length + 1 }),
      sound ?? '',
    ] as const,
  );
  await page.reload();
}

const sw = (page: Page) => page.getByRole('button', { name: /おと (あり|なし)/ });
const changeButton = (page: Page) => page.getByRole('button', { name: 'あそぶ ひとを かえる' });
const lessonRows = (page: Page) => page.getByRole('list').getByRole('listitem');
const stageRows = (page: Page) => page.locator('section.stages li');

async function toHome(page: Page, sound?: string) {
  await seed(page, [taro], sound);
  await page.getByRole('button', { name: /^\S+ たろう$/ }).click();
  await expect(changeButton(page)).toBeVisible();
}
async function readyLesson(page: Page, n = 1) {
  await page.getByRole('button', { name: 'きほんの れんしゅう', exact: true }).click();
  await expect(lessonRows(page)).toHaveCount(9);
  await lessonRows(page).nth(n - 1).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.lesson')).toBeFocused();
}
async function typingLesson(page: Page) {
  await readyLesson(page);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-key')).toBeVisible();
}
async function readyGame(page: Page) {
  await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
  await expect(stageRows(page)).toHaveCount(7);
  await stageRows(page).nth(0).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.game')).toBeFocused();
}
async function typingGame(page: Page, freeze = false) {
  await readyGame(page);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-word')).toBeVisible();
  // 制限時間で終わらないよう、始めたあとで時計を止める。
  if (freeze) await page.clock.pauseAt(new Date(BASE.getTime() + 10 * 60 * 1000));
}
const gameRomaji = async (page: Page) => ((await page.getByTestId('guide').textContent()) ?? '').trim();
async function gameWrongKey(page: Page) {
  const c = (await gameRomaji(page)).charAt(0);
  await page.keyboard.press(c === 'q' ? 'w' : 'q');
}
/** ゲームを最後のことばまで正しく打つ（時計は止めてある）。 */
async function playGameOut(page: Page) {
  const total = Number(/\/ (\d+)$/.exec(((await page.getByTestId('progress').textContent()) ?? '').trim())?.[1]);
  for (let i = 1; i <= total; i++) {
    await expect(page.getByTestId('progress')).toHaveText(`${String(i)} / ${String(total)}`);
    for (const c of await gameRomaji(page)) await page.keyboard.press(c);
  }
  await page.clock.runFor(20).catch(() => undefined);
  await expect(page.locator('section.result')).toBeVisible();
}
/** 時計を差し替えてホームまで進む（ゲーム用。止めるのは typingGame(page, true)）。 */
async function toHomeFrozen(page: Page, sound?: string) {
  await page.clock.install({ time: BASE });
  await toHome(page, sound);
}

test.describe('効果音（鳴る設定）', () => {
  test('LOOK-10: レッスンで正しいキーを打つと soundLog に correct が足される', async ({ page }) => {
    await toHome(page);
    await typingLesson(page);
    const before = await soundLog(page);
    await typePrompt(page);
    await expect.poll(() => soundLog(page)).toEqual([...before, 'correct']);
  });

  test('LOOK-10: ゲームで正しいキーを打つと soundLog に correct が足される', async ({ page }) => {
    await toHomeFrozen(page);
    await typingGame(page, true);
    const before = await soundLog(page);
    await page.keyboard.press((await gameRomaji(page)).charAt(0));
    await expect.poll(() => soundLog(page)).toEqual([...before, 'correct']);
  });

  test('LOOK-11: レッスンでミスのキーを打つと soundLog に miss が足される', async ({ page }) => {
    await toHome(page);
    await typingLesson(page);
    const before = await soundLog(page);
    await typeWrong(page);
    await expect.poll(() => soundLog(page)).toEqual([...before, 'miss']);
  });

  test('LOOK-11: ゲームでミスのキーを打つと soundLog に miss が足される', async ({ page }) => {
    await toHomeFrozen(page);
    await typingGame(page, true);
    const before = await soundLog(page);
    await gameWrongKey(page);
    await expect.poll(() => soundLog(page)).toEqual([...before, 'miss']);
  });

  test('LOOK-12: レッスンを終えると finish が足される', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await playLesson(page, { misses: 1 });
    await expect(page.locator('section.result')).toBeVisible();
    await expect.poll(async () => (await soundLog(page)).includes('finish')).toBe(true);
  });

  test('LOOK-12: ゲームのステージを終えると finish が足される', async ({ page }) => {
    await toHomeFrozen(page);
    await typingGame(page, true);
    await playGameOut(page);
    await expect.poll(async () => (await soundLog(page)).includes('finish')).toBe(true);
  });

  test('LOOK-13: ミス 0 で初めて終えると finish のあとに reward、同じ結果でもう一度終えると finish だけ', async ({ page }) => {
    await toHome(page);
    await readyLesson(page);
    await playLesson(page);
    await expect(page.locator('section.result')).toBeVisible();
    await expect.poll(() => soundLog(page)).toEqual(expect.arrayContaining(['finish', 'reward']));
    const first = await soundLog(page);
    expect(first.indexOf('reward')).toBeGreaterThan(first.indexOf('finish'));
    expect(first.filter((k) => k === 'reward')).toHaveLength(1);

    await page.getByRole('button', { name: 'もういちど' }).click();
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await expect(page.locator('section.lesson')).toBeFocused();
    const mark = (await soundLog(page)).length;
    await playLesson(page);
    await expect(page.locator('section.result')).toBeVisible();
    await expect.poll(async () => (await soundLog(page)).slice(mark).filter((k) => k === 'finish').length).toBe(1);
    const second = (await soundLog(page)).slice(mark);
    expect(second).not.toContain('reward');
  });
});

test.describe('音のスイッチ', () => {
  test('LOOK-14: どの画面にもスイッチが見え、「おと あり」か「おと なし」が読める', async ({ page }) => {
    const shows = async () => {
      await expect(sw(page)).toHaveCount(1);
      await expect(sw(page)).toBeVisible();
      await expect(sw(page)).toHaveText(/おと (あり|なし)/);
    };
    // つくる画面
    await seed(page, []);
    await expect(page.getByRole('heading', { name: 'あそぶ ひとを つくろう' })).toBeVisible();
    await shows();
    // えらぶ画面・消す確認（遊ぶ人を消す）
    await seed(page, [taro, hanako]);
    await expect(page.getByRole('button', { name: /^\S+ たろう$/ })).toBeVisible();
    await shows();
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await shows();
    await page.getByRole('alertdialog').getByRole('button', { name: 'やめる' }).click();
    // ホーム
    await page.getByRole('button', { name: /^\S+ たろう$/ }).click();
    await expect(changeButton(page)).toBeVisible();
    await shows();
    // 変える（えらぶ）
    await changeButton(page).click();
    await expect(page.getByRole('button', { name: /^\S+ たろう$/ })).toBeVisible();
    await shows();
    await page.getByRole('button', { name: /^\S+ たろう$/ }).click();
    // レッスン一覧・じゅんび・打つ画面・結果
    await page.getByRole('button', { name: 'きほんの れんしゅう', exact: true }).click();
    await expect(lessonRows(page)).toHaveCount(9);
    await shows();
    await lessonRows(page).nth(0).getByRole('button').click();
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await shows();
    await expect(page.locator('section.lesson')).toBeFocused();
    await page.keyboard.press(' ');
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    await shows();
    for (let i = 0; i < 100 && (await page.getByTestId('prompt-key').count()) > 0; i++) await typePrompt(page);
    await expect(page.locator('section.result')).toBeVisible();
    await shows();
    // ゲーム一覧・じゅんび・打つ画面
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await page.getByRole('button', { name: 'ホームへ' }).click();
    await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
    await expect(stageRows(page)).toHaveCount(7);
    await shows();
    await stageRows(page).nth(0).getByRole('button').click();
    await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
    await shows();
    await expect(page.locator('section.game')).toBeFocused();
    await page.keyboard.press(' ');
    await expect(page.getByTestId('prompt-word')).toBeVisible();
    await shows();
    await page.getByRole('button', { name: 'やめる' }).click();
    // 「きろく」・記録を消す確認
    await page.getByRole('button', { name: 'ホームへ' }).click();
    await page.getByRole('button', { name: 'きろく', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'きろく', exact: true })).toBeVisible();
    await shows();
    await page.getByRole('button', { name: 'きろくを けす' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('ほんとうに けす？');
    await shows();
  });

  test('LOOK-15: 「なし」にしてキーを打つと soundLog は増えず、data-feedback で合っている・まちがっているが分かる', async ({ page }) => {
    await toHome(page, '"off"');
    await expect(sw(page)).toContainText('おと なし');
    await typingLesson(page);
    await typePrompt(page);
    await expect(page.locator('[data-feedback="correct"]')).not.toHaveCount(0);
    await typeWrong(page);
    await expect(page.locator('[data-feedback="miss"], [data-feedback="wrong"]')).not.toHaveCount(0);
    expect(await soundLog(page)).toEqual([]);
  });

  test('LOOK-16: 保存が空のとき「おと あり」で、aria-pressed は true', async ({ page }) => {
    await seed(page, []);
    await expect(sw(page)).toContainText('おと あり');
    await expect(sw(page)).toHaveAttribute('aria-pressed', 'true');
  });

  for (const broken of ['{こわれた', '"loud"', 'null', '123']) {
    test(`LOOK-16: 音の保存が ${broken} でも「おと あり」になる`, async ({ page }) => {
      await seed(page, [], broken);
      await expect(sw(page)).toContainText('おと あり');
    });
  }

  test('LOOK-17: ページを開いて何も操作しないと soundLog は空で audioCreated は false', async ({ page }) => {
    await page.goto('./');
    await expect(sw(page)).toBeVisible();
    const p = await probe(page);
    expect(p).not.toBeNull();
    expect(p?.soundLog).toEqual([]);
    expect(p?.audioCreated).toBe(false);
  });

  test('LOOK-18: 「なし」にして読み込み直すと「おと なし」、もう一度「あり」にして読み込み直すと「おと あり」', async ({ page }) => {
    await seed(page, []);
    await expect(sw(page)).toContainText('おと あり');
    await sw(page).click();
    await expect(sw(page)).toContainText('おと なし');
    await page.reload();
    await expect(sw(page)).toContainText('おと なし');
    await expect(sw(page)).toHaveAttribute('aria-pressed', 'false');
    await sw(page).click();
    await expect(sw(page)).toContainText('おと あり');
    await page.reload();
    await expect(sw(page)).toContainText('おと あり');
  });

  test('LOOK-19: 何も操作せず時計を 5 分進めても soundLog は空のまま', async ({ page }) => {
    await page.clock.install({ time: BASE });
    await page.goto('./');
    await expect(sw(page)).toBeVisible();
    await page.clock.runFor(5 * 60 * 1000);
    const p = await probe(page);
    expect(p?.soundLog).toEqual([]);
    expect(p?.audioCreated).toBe(false);
  });

  test('完了条件: Enter とクリックで切りかわり、aria-pressed が状態に合う', async ({ page }) => {
    await toHome(page);
    await expect(sw(page)).toHaveAttribute('aria-pressed', 'true');
    await sw(page).focus();
    await page.keyboard.press('Enter');
    await expect(sw(page)).toContainText('おと なし');
    await expect(sw(page)).toHaveAttribute('aria-pressed', 'false');
    await sw(page).click();
    await expect(sw(page)).toContainText('おと あり');
    await expect(sw(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('完了条件: 打つ画面ではスイッチにフォーカスがあっても Space で切りかわらない', async ({ page }) => {
    await toHome(page);
    await typingLesson(page);
    await sw(page).focus();
    await expect(sw(page)).toBeFocused();
    await page.keyboard.press(' ');
    await expect(sw(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(sw(page)).toContainText('おと あり');
  });

  test('完了条件: AudioContext が作れなくても音なしで続き、エラーを画面に出さず、soundLog には足される', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        value: function () {
          throw new Error('no audio');
        },
      });
      Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: undefined });
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await toHome(page);
    await typingLesson(page);
    await typePrompt(page);
    await typeWrong(page);
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    await expect.poll(() => soundLog(page)).toEqual(['correct', 'miss']);
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
