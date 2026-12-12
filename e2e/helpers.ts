// E2E のキー入力の助け。お題を画面から読み、正しいキー（またはちがうキー）を打つ。
// きほんの練習（docs/spec/lessons.md）の画面に合わせてある。ゲームの Issue もお題の読み方を足して使う。
import { expect, type Page } from '@playwright/test';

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
