// E2E のキー入力の助け。お題を画面から読み、正しいキー（またはちがうキー）を打つ。
// きほんの練習（docs/spec/lessons.md）の画面に合わせてある。ゲームの Issue もお題の読み方を足して使う。
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { BASE_PATH } from './lib/dist-checks';

/** 今のお題のキー（画面の表示のまま。英字は大文字、; はそのまま）。 */
export async function promptKey(page: Page): Promise<string> {
  const text = (await page.getByTestId('prompt-key').textContent())?.trim() ?? '';
  if (text === '') throw new Error('お題のキーが出ていない');
  return text;
}

/** 画面に出たキーの表示を、keyboard.press に渡す名前にする（英字は小文字のキー、; はそのまま）。 */
export function keyToPress(label: string): string {
  return /^[A-Z]$/.test(label) ? label.toLowerCase() : label;
}

/** label とはちがう英字のキー（ミスを起こすのに使う）。 */
export function otherLetter(label: string): string {
  return label === 'Q' ? 'w' : 'q';
}

/** 今のお題のキーを正しく打つ。打ったお題のキーを返す。 */
export async function typePrompt(page: Page): Promise<string> {
  const label = await promptKey(page);
  await page.keyboard.press(keyToPress(label));
  return label;
}

/** 今のお題とちがう英字のキーを 1 回打つ（ミスになる）。 */
export async function typeWrong(page: Page): Promise<void> {
  await page.keyboard.press(otherLetter(await promptKey(page)));
}

/** 「何問め / 全部の数」の表示。 */
export async function progress(page: Page): Promise<{ current: number; total: number }> {
  const text = (await page.getByTestId('progress').textContent()) ?? '';
  const match = /^(\d+) \/ (\d+)$/.exec(text.trim());
  if (!match) throw new Error(`何問めかの表示が読めない: ${text}`);
  return { current: Number(match[1]), total: Number(match[2]) };
}

/**
 * じゅんびの画面からスペースキーで始め、最後のお題まで打つ。出たお題のキーを順に返す。
 * misses 回だけ、最初のお題でちがうキーを打つ。
 */
export async function playLesson(page: Page, { misses = 0 }: { misses?: number } = {}): Promise<string[]> {
  await page.keyboard.press(' ');
  const { total } = await progress(page);
  for (let i = 0; i < misses; i++) await typeWrong(page);
  const prompts: string[] = [];
  for (let i = 1; i <= total; i++) {
    await expect(page.getByTestId('progress')).toHaveText(`${String(i)} / ${String(total)}`);
    prompts.push(await typePrompt(page));
  }
  await expect(page.getByTestId('prompt-key')).toHaveCount(0);
  return prompts;
}

// ---- 遊ぶ人の用意と、すべての画面をめぐる助け（見た目の E2E と PLAT の E2E が同じものを使う） ----

export const PLAYERS_KEY = 'unk-typing:v1:players';

export interface SeedPlayer {
  readonly id: number;
  readonly nickname: string;
  readonly mark: string;
}

/** 保存を空にして、players だけを ADR local-storage-format の形で入れ、開き直す。 */
export async function seedPlayers(page: Page, players: readonly SeedPlayer[]): Promise<void> {
  await page.goto('./');
  await page.evaluate(
    ([pk, value]) => {
      localStorage.clear();
      if (value !== '') localStorage.setItem(pk, value);
    },
    [
      PLAYERS_KEY,
      players.length === 0
        ? ''
        : JSON.stringify({ players, lastSelectedId: players[0]?.id ?? null, nextId: Math.max(...players.map((p) => p.id)) + 1 }),
    ] as const,
  );
  await page.reload();
}

/** えらぶ画面の、遊ぶ人を選ぶボタン（目じるしの名前とニックネーム）。 */
export const playerChoice = (page: Page, nickname: string) => page.getByRole('button', { name: new RegExp(`^\\S+ ${nickname}$`) });
export const lessonRows = (page: Page) => page.locator('section.lessons li');
export const stageRows = (page: Page) => page.locator('section.stages li');

/** ホーム画面から、きほんの練習のレッスンの一覧を開く。 */
export async function openLessonList(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'きほんの れんしゅう', exact: true }).click();
  await expect(lessonRows(page)).toHaveCount(9);
}

/** ゲームの打つ画面から、最後のことばまで正しく打って結果の画面を出す。 */
export async function playGameOut(page: Page): Promise<void> {
  const total = Number(/\/ (\d+)$/.exec((await page.getByTestId('progress').textContent())?.trim() ?? '')?.[1]);
  for (let i = 1; i <= total; i++) {
    await expect(page.getByTestId('progress')).toHaveText(`${String(i)} / ${String(total)}`);
    const romaji = (await page.getByTestId('guide').textContent())?.trim() ?? '';
    for (const c of romaji) await page.keyboard.press(c);
  }
  // 時計を止めているテストでは、結果を出すまでの描画を進める。止めていなければ何もしない。
  await page.clock.runFor(20).catch(() => undefined);
  await expect(page.locator('section.result')).toBeVisible();
}

/** visitAllScreens が開く画面の名前。 */
export type ScreenName =
  | 'create'
  | 'home'
  | 'select'
  | 'edit'
  | 'lessons'
  | 'lessonReady'
  | 'lessonTyping'
  | 'lessonResult'
  | 'games'
  | 'gameReady'
  | 'gameTyping'
  | 'gameResult'
  | 'records'
  | 'recordsClear'
  | 'remove';

/** visitAllScreens が開く画面（開く順。同じ画面を何度か開く）。 */
export const ALL_SCREENS: readonly ScreenName[] = [
  'create',
  'home',
  'select',
  'edit',
  'lessons',
  'lessonReady',
  'lessonTyping',
  'lessonResult',
  'games',
  'gameReady',
  'gameTyping',
  'gameResult',
  'records',
  'recordsClear',
  'remove',
];

const VISIT_BASE = new Date('2030-01-01T00:00:00.000Z');

/**
 * 保存が空の状態から、すべての画面を順に開き、画面ごとに visit を呼ぶ。
 * つくる → ホーム → えらぶ → 変える（目じるしを変えて決定）→ レッスンの一覧 → じゅんび → 打つ（ミス・正しいキー）→ 結果
 * → ゲームの一覧 → じゅんび → 打つ（ミス）→ 結果 → 「きろく」→ 記録を消す確認 → 消す → 遊ぶ人を消す確認 → 消す → つくる。
 * 遊ぶ人をつくる・えらぶ・変える・消す、練習・ゲームの記録を残す、「きろく」を開く、記録を消す、をすべて通る（PLAT-4 の操作）。
 * 時計は止めて動かす（ゲームの時間を決めるため）。
 */
export async function visitAllScreens(
  page: Page,
  visit: (screen: ScreenName) => Promise<void>,
  { nickname = 'たろう' }: { nickname?: string } = {},
): Promise<void> {
  const changeButton = page.getByRole('button', { name: 'あそぶ ひとを かえる' });
  await page.clock.install({ time: VISIT_BASE });
  await seedPlayers(page, []);
  await expect(page.getByRole('heading', { name: 'あそぶ ひとを つくろう' })).toBeVisible();
  await visit('create');
  await page.getByRole('textbox').fill(nickname);
  await page.getByRole('radio', { name: 'さかな' }).check();
  await page.getByRole('button', { name: 'けってい' }).click();
  await expect(changeButton).toBeVisible();
  await visit('home');

  await changeButton.click();
  await expect(page.getByRole('heading', { name: 'だれが あそぶ？' })).toBeVisible();
  await visit('select');
  await page.getByRole('button', { name: `${nickname} を かえる` }).click();
  await expect(page.getByRole('heading', { name: 'ニックネームと めじるしを かえる' })).toBeVisible();
  await visit('edit');
  await page.getByRole('radio', { name: 'ねこ' }).check();
  await page.getByRole('button', { name: 'けってい' }).click();
  await expect(playerChoice(page, nickname)).toBeVisible();
  await playerChoice(page, nickname).click();
  await expect(changeButton).toBeVisible();

  // レッスン: 一覧・じゅんび・打つ・結果
  await openLessonList(page);
  await visit('lessons');
  await lessonRows(page).nth(0).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.lesson')).toBeFocused();
  await visit('lessonReady');
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-key')).toBeVisible();
  await visit('lessonTyping');
  await typeWrong(page);
  await visit('lessonTyping');
  await typePrompt(page);
  await visit('lessonTyping');
  await page.keyboard.press('Escape'); // 一覧にもどる
  await expect(lessonRows(page)).toHaveCount(9);
  await lessonRows(page).nth(0).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.lesson')).toBeFocused();
  await playLesson(page, { misses: 1 });
  await expect(page.locator('section.result')).toBeVisible();
  await visit('lessonResult');
  await page.getByRole('button', { name: 'いちらんへ' }).click();
  await expect(lessonRows(page)).toHaveCount(9);
  await visit('lessons');
  await page.getByRole('button', { name: 'ホームへ' }).click();

  // ゲーム: 一覧・じゅんび・打つ・結果
  await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
  await expect(stageRows(page)).toHaveCount(7);
  await visit('games');
  await stageRows(page).nth(0).getByRole('button').click();
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.game')).toBeFocused();
  await visit('gameReady');
  await page.clock.pauseAt(new Date(VISIT_BASE.getTime() + 10 * 60 * 1000));
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-word')).toBeVisible();
  await visit('gameTyping');
  await page.keyboard.press('v');
  await expect(page.locator('[data-feedback="miss"]')).toBeVisible();
  await visit('gameTyping');
  await playGameOut(page);
  await visit('gameResult');
  await page.getByRole('button', { name: 'いちらんへ' }).click();
  await expect(stageRows(page)).toHaveCount(7);
  await visit('games');
  await page.getByRole('button', { name: 'ホームへ' }).click();

  // きろく・記録を消す
  await page.getByRole('button', { name: 'きろく', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'きろく' })).toBeVisible();
  await visit('records');
  await page.getByRole('button', { name: 'きろくを けす' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await visit('recordsClear');
  await page.getByRole('alertdialog').getByRole('button', { name: 'けす', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'きろく' })).toBeVisible();
  await visit('records');
  await page.getByRole('button', { name: 'ホームへ' }).click();

  // 遊ぶ人を消す
  await changeButton.click();
  await page.getByRole('button', { name: `${nickname} を けす` }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await visit('remove');
  await page.getByRole('alertdialog').getByRole('button', { name: 'けす', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'あそぶ ひとを つくろう' })).toBeVisible();
  await visit('create');
}

/** 公開するファイル（npm run build の出力 dist）の、配られるパス（/unk-typing/ の下）。ディレクトリの index.html はディレクトリのパスでも配られる。 */
export function publishedPaths(): Set<string> {
  const distDir = fileURLToPath(new URL('../dist/', import.meta.url));
  const paths = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        walk(path);
        continue;
      }
      const published = BASE_PATH + relative(distDir, path).split(sep).join('/');
      paths.add(published);
      if (published.endsWith('/index.html')) paths.add(published.slice(0, -'index.html'.length));
    }
  };
  walk(distDir);
  return paths;
}
