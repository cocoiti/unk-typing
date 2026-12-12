// 受け入れテスト: docs/spec/lessons.md の LESSON-*（と、きほんの練習にかかわる PLAYER-18・RECORD-20・LOOK-5）。画面（ブラウザ）だけを操作する。
// お題の読み取りは helpers.ts。キーボードの絵・手の絵は、画面の data-key / data-mark / data-finger の印で確かめる。
import { expect, test, type Page } from '@playwright/test';
import { playLesson, progress, promptKey, typePrompt, typeWrong } from './helpers';

const PLAYERS_KEY = 'unk-typing:v1:players';

const KEYS: Record<number, string> = {
  1: 'FJ',
  2: 'ASDF',
  3: 'JKL;',
  4: 'ASDFGHJKL;',
  5: 'QWERT',
  6: 'YUIOP',
  7: 'ZXCVB',
  8: 'NM',
  9: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
};
const LENGTH = (n: number) => (n === 9 ? 52 : 20);
const LESSONS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const FINGERS: Record<string, string> = {};
for (const [finger, keys] of [
  ['leftPinky', 'QAZ'],
  ['leftRing', 'WSX'],
  ['leftMiddle', 'EDC'],
  ['leftIndex', 'RTFGVB'],
  ['rightIndex', 'YUHJNM'],
  ['rightMiddle', 'IK'],
  ['rightRing', 'OL'],
  ['rightPinky', 'P;'],
] as const) {
  for (const key of keys) FINGERS[key] = finger;
}

/** 遊ぶ人を 1 人つくって選んだ状態で開く（保存は毎回まっさら）。 */
async function open(page: Page) {
  await page.goto('./');
  await page.evaluate((k) => {
    localStorage.clear();
    localStorage.setItem(k, JSON.stringify({ players: [{ id: 1, nickname: 'たろう', mark: 'fish' }], lastSelectedId: 1, nextId: 2 }));
  }, PLAYERS_KEY);
  await page.reload();
  await page.getByRole('button', { name: /^\S+ たろう$/ }).click();
}

const lessonsHeading = (page: Page) => page.getByRole('heading', { name: 'きほんの れんしゅう' });
const rows = (page: Page) => page.getByRole('list').getByRole('listitem');
const screenOf = (page: Page) => page.locator('section.lesson');
const startButton = (page: Page) => page.getByText('スペースキーで はじめる');

async function openList(page: Page) {
  await page.getByRole('button', { name: 'きほんの れんしゅう', exact: true }).click();
  await expect(lessonsHeading(page)).toBeVisible();
  await expect(rows(page)).toHaveCount(9);
}

/** 一覧からレッスンを選び、じゅんびの画面（キー入力を受け付ける状態）まで進む。 */
async function pick(page: Page, n: number) {
  await rows(page).nth(n - 1).getByRole('button').click();
  await expectReady(page, n);
}

async function expectReady(page: Page, n: number) {
  await expect(startButton(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(new RegExp(`^${String(n)}\\. `));
  // 画面が最初のフォーカスを受け取ってから打つ（その前のキーは届かないことがある）。
  await expect(screenOf(page)).toBeFocused();
}

async function start(page: Page, n: number) {
  await pick(page, n);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('prompt-key')).toBeVisible();
}

async function openAndStart(page: Page, n: number) {
  await open(page);
  await openList(page);
  await start(page, n);
}

const misses = async (page: Page) => Number(await page.getByTestId('misses').textContent());
const mainText = async (page: Page) => (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
const quit = (page: Page) => page.getByRole('button', { name: 'やめる' });

/** 画面の状態: お題・何問め・ミスの数。 */
async function snapshot(page: Page) {
  return { prompt: await promptKey(page), progress: await progress(page), misses: await misses(page) };
}

async function expectResultNumbers(page: Page, typed: number, missCount: number, accuracy: number) {
  await expect(page.getByRole('main')).toContainText(/おわり/);
  const text = await mainText(page);
  expect(text).toMatch(new RegExp(`うった キー ${String(typed)} `));
  expect(text).toMatch(new RegExp(`ミス ${String(missCount)} `));
  expect(text).toMatch(new RegExp(`せいかくさ ${String(accuracy)}%`));
}

test.describe('レッスンの一覧', () => {
  test('LESSON-1: 9 つのレッスンが番号順（1〜9）に並ぶ', async ({ page }) => {
    await open(page);
    await openList(page);
    for (let i = 0; i < 9; i++) await expect(rows(page).nth(i)).toContainText(new RegExp(`^\\s*${String(i + 1)}\\D`));
  });

  test('LESSON-2: どのレッスンも選んで始められる', async ({ page }) => {
    await open(page);
    await openList(page);
    for (const n of LESSONS) {
      const button = rows(page).nth(n - 1).getByRole('button');
      await expect(button).toBeEnabled();
      await pick(page, n);
      await quit(page).click();
      await expect(lessonsHeading(page)).toBeVisible();
    }
  });

  test('LESSON-26: 「ホームへ」でホーム画面になる', async ({ page }) => {
    await open(page);
    await openList(page);
    await page.getByRole('button', { name: 'ホームへ' }).click();
    await expect(page.getByRole('button', { name: 'あそぶ ひとを かえる' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'きほんの れんしゅう', exact: true })).toBeVisible();
  });
});

test.describe('じゅんび', () => {
  test('LESSON-3: じゅんびの画面にホームポジションの 8 キーと「スペースキーで はじめる」が出る', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 5);
    const home = await page.locator('svg.keyboard .key[data-mark="home"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-key')).sort());
    expect(home).toEqual(['a', 'd', 'f', 'j', 'k', 'l', 's', ';'].sort());
    await expect(startButton(page)).toBeVisible();
    await expect(page.getByTestId('prompt-key')).toHaveCount(0);
  });

  test('LESSON-4: じゅんびの画面でスペースキーを押すと 1 つめのお題のキーが出る', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 1);
    await page.keyboard.press(' ');
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    expect(await progress(page)).toEqual({ current: 1, total: 20 });
  });

  test('LESSON-5: スペース以外の英字を押してもじゅんびのまま', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 1);
    for (const key of ['f', 'j', 'a', 'q']) await page.keyboard.press(key);
    await expect(startButton(page)).toBeVisible();
    await expect(page.getByTestId('prompt-key')).toHaveCount(0);
  });
});

test.describe('お題を打つ', () => {
  for (const n of LESSONS) {
    test(`LESSON-6: レッスン ${String(n)} のお題は、文字・キーボードの絵・手の絵で示される`, async ({ page }) => {
      await openAndStart(page, n);
      for (let i = 0; i < LENGTH(n); i++) {
        const label = await promptKey(page);
        expect(label).toMatch(/^[A-Z;]$/);
        await expect(page.locator('svg.keyboard .key[data-mark="target"]')).toHaveAttribute('data-key', label.toLowerCase());
        await expect(page.locator('svg.hands .finger[data-active="true"]')).toHaveAttribute('data-finger', FINGERS[label] ?? 'none');
        await expect(page.locator('svg.hands .finger[data-active="true"]')).toHaveCount(1);
        await typePrompt(page);
      }
    });
  }

  test('LESSON-7: お題と同じキーで、何問めかが進み次のお題が出る', async ({ page }) => {
    await openAndStart(page, 2);
    expect(await progress(page)).toEqual({ current: 1, total: 20 });
    await typePrompt(page);
    await expect(page.getByTestId('progress')).toHaveText('2 / 20');
    expect(await misses(page)).toBe(0);
    await expect(page.getByTestId('prompt-key')).toBeVisible();
  });

  test('LESSON-8: ちがう英字でミスが 1 増え、「まちがい」が示され、お題と何問めかは変わらない', async ({ page }) => {
    await openAndStart(page, 1);
    const before = await snapshot(page);
    const wrong = before.prompt === 'F' ? 'j' : 'f';
    await page.keyboard.press(wrong);
    await expect(page.getByTestId('misses')).toHaveText('1');
    await expect(page.locator('svg.keyboard .key[data-mark="wrong"]')).toHaveAttribute('data-key', wrong);
    expect(await promptKey(page)).toBe(before.prompt);
    expect((await progress(page)).current).toBe(before.progress.current);
  });

  test('LESSON-9: ミスのあとで正しく押すと次へ進み、ミスの数はへらない', async ({ page }) => {
    await openAndStart(page, 5);
    await typeWrong(page);
    await expect(page.getByTestId('misses')).toHaveText('1');
    await typePrompt(page);
    await expect(page.getByTestId('progress')).toHaveText('2 / 20');
    expect(await misses(page)).toBe(1);
  });

  test('LESSON-10: Shift を押しながら、または Caps Lock のように大文字で押しても正解になる', async ({ page }) => {
    await openAndStart(page, 2);
    const first = await promptKey(page);
    await page.keyboard.press(`Shift+${first.toLowerCase()}`);
    await expect(page.getByTestId('progress')).toHaveText('2 / 20');
    // Caps Lock オンでは Shift なしで大文字のキーが届く。
    const second = await promptKey(page);
    await page.keyboard.press(second.toUpperCase());
    await expect(page.getByTestId('progress')).toHaveText('3 / 20');
    expect(await misses(page)).toBe(0);
  });

  test('LESSON-11: Enter・Tab・矢印キー・Shift だけではミスも何問めかも変わらない', async ({ page }) => {
    await openAndStart(page, 2);
    const before = await snapshot(page);
    for (const key of ['Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Shift', 'Tab']) await page.keyboard.press(key);
    expect(await snapshot(page)).toEqual(before);
  });

  test('LESSON-12: Ctrl・Alt・Meta を押しながらの英字は、同じでもちがっても数えない', async ({ page }) => {
    await openAndStart(page, 2);
    const before = await snapshot(page);
    const same = before.prompt.toLowerCase();
    const other = before.prompt === 'A' ? 's' : 'a';
    for (const modifier of ['Control', 'Alt', 'Meta']) {
      await page.keyboard.press(`${modifier}+${same}`);
      await page.keyboard.press(`${modifier}+${other}`);
    }
    expect(await snapshot(page)).toEqual(before);
  });

  test('LESSON-13: 押しっぱなし（くり返し）で進むのは 1 問だけで、ミスは増えない', async ({ page }) => {
    await openAndStart(page, 2);
    const key = (await promptKey(page)).toLowerCase();
    await page.keyboard.down(key);
    for (let i = 0; i < 5; i++) await page.keyboard.down(key); // 2 回めからは repeat のキーイベントになる
    await expect(page.getByTestId('progress')).toHaveText('2 / 20');
    expect(await misses(page)).toBe(0);
    await page.keyboard.up(key);
    expect(await progress(page)).toEqual({ current: 2, total: 20 });
    expect(await misses(page)).toBe(0);
  });

  for (const [label, key] of [
    ['スペース', ' '],
    ['セミコロン', ';'],
    ['数字', '5'],
  ] as const) {
    test(`LESSON-14: お題が英字のとき ${label} でミスが 1 増える`, async ({ page }) => {
      await openAndStart(page, 1);
      const before = await snapshot(page);
      await page.keyboard.press(key);
      await expect(page.getByTestId('misses')).toHaveText('1');
      expect(await promptKey(page)).toBe(before.prompt);
      expect((await progress(page)).current).toBe(before.progress.current);
    });
  }

  test('LESSON-19: 何も押さずに 5 分たっても何も変わらない', async ({ page }) => {
    await page.clock.install();
    await openAndStart(page, 3);
    await typeWrong(page);
    const before = await snapshot(page);
    await page.clock.fastForward('05:00');
    expect(await snapshot(page)).toEqual(before);
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    await expect(page.locator('section.result')).toHaveCount(0);
  });
});

test.describe('出題', () => {
  for (const n of LESSONS) {
    test(`LESSON-15〜18: レッスン ${String(n)} を打ち切ると、数・対象キー・全部出る・続けて同じキーが出ない`, async ({ page }) => {
      await openAndStart(page, n);
      // start() でスペースを押したあとなので、playLesson に渡す前に 1 問めから打つ。
      const prompts: string[] = [];
      const total = LENGTH(n);
      for (let i = 1; i <= total; i++) {
        await expect(page.getByTestId('progress')).toHaveText(`${String(i)} / ${String(total)}`);
        prompts.push(await typePrompt(page));
      }
      expect(prompts).toHaveLength(total); // LESSON-15 / 16: 20 回、レッスン 9 は 52 回
      const targets = KEYS[n] ?? '';
      for (const p of prompts) expect(targets).toContain(p); // LESSON-15 / 16: 対象キーだけ（レッスン 9 に ; は出ない）
      for (const t of targets) expect(prompts).toContain(t); // LESSON-16 / 17: 対象キーがどれも 1 回以上
      if (targets.length >= 3) {
        for (let i = 1; i < prompts.length; i++) expect(prompts[i]).not.toBe(prompts[i - 1]); // LESSON-18
      }
    });
  }
});

test.describe('結果', () => {
  test('LESSON-20/22: 最後のお題を打つと結果の画面になり、ミス 0 回なら正確さ 100%', async ({ page }) => {
    await openAndStart(page, 1);
    for (let i = 0; i < 20; i++) await typePrompt(page);
    await expectResultNumbers(page, 20, 0, 100);
    await expect(page.getByTestId('prompt-key')).toHaveCount(0);
  });

  test('LESSON-21: ミス 5 回で終えると 20 キー・ミス 5・正確さ 80%', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 2);
    await playLesson(page, { misses: 5 });
    await expectResultNumbers(page, 20, 5, 80);
  });

  test('LESSON-23: ミス 1 回で終えると正確さ 95%', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 2);
    await playLesson(page, { misses: 1 });
    await expectResultNumbers(page, 20, 1, 95);
  });

  test('LESSON-24/25: ミスが打ったキーより多くても「クリア」になり、一覧に印が付く', async ({ page }) => {
    await open(page);
    await openList(page);
    await expect(page.getByText('クリア')).toHaveCount(0);
    await pick(page, 4);
    await playLesson(page, { misses: 25 });
    await expectResultNumbers(page, 20, 25, 44);
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await expect(lessonsHeading(page)).toBeVisible();
    await expect(rows(page).nth(3)).toContainText('クリア');
    await expect(page.getByText('クリア')).toHaveCount(1);
  });

  test('LESSON-27: 「もういちど」で同じレッスンのじゅんびになり、何問めかとミスは最初から', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 3);
    await playLesson(page, { misses: 2 });
    await page.getByRole('button', { name: 'もういちど' }).click();
    await expectReady(page, 3);
    await page.keyboard.press(' ');
    await expect(page.getByTestId('progress')).toHaveText('1 / 20');
    await expect(page.getByTestId('misses')).toHaveText('0');
  });

  test('LESSON-28: 「つぎへ」で次の番号のレッスンのじゅんびになる', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 7);
    await playLesson(page);
    await page.getByRole('button', { name: 'つぎへ' }).click();
    await expectReady(page, 8);
  });

  test('LESSON-29: レッスン 9 の結果には「つぎへ」が出ず、「もういちど」と「いちらんへ」が出る', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 9);
    await playLesson(page);
    await expect(page.getByRole('button', { name: 'もういちど' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'いちらんへ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'つぎへ' })).toHaveCount(0);
  });

  test('LESSON-30: 「いちらんへ」でレッスンの一覧になる', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 1);
    await playLesson(page);
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await expect(lessonsHeading(page)).toBeVisible();
    await expect(rows(page)).toHaveCount(9);
  });
});

test.describe('とちゅうでやめる', () => {
  test('LESSON-31: じゅんびの画面とレッスンのとちゅうで、Esc でも「やめる」でも一覧にもどる', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 2);
    await page.keyboard.press('Escape');
    await expect(lessonsHeading(page)).toBeVisible();
    await pick(page, 2);
    await quit(page).click();
    await expect(lessonsHeading(page)).toBeVisible();
    await start(page, 2);
    await typePrompt(page);
    await page.keyboard.press('Escape');
    await expect(lessonsHeading(page)).toBeVisible();
    await start(page, 2);
    await quit(page).click();
    await expect(lessonsHeading(page)).toBeVisible();
  });

  test('LESSON-32: まだ終わらせていないレッスンを Esc でやめても「クリア」は付かない', async ({ page }) => {
    await open(page);
    await openList(page);
    await start(page, 3);
    for (let i = 0; i < 5; i++) await typePrompt(page);
    await page.keyboard.press('Escape');
    await expect(lessonsHeading(page)).toBeVisible();
    await expect(page.getByText('クリア')).toHaveCount(0);
  });

  test('LESSON-33: 「クリア」のレッスンをもう一度始めて Esc でやめても、印は付いたまま', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 8);
    await playLesson(page);
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await expect(rows(page).nth(7)).toContainText('クリア');
    await start(page, 8);
    await typePrompt(page);
    await page.keyboard.press('Escape');
    await expect(lessonsHeading(page)).toBeVisible();
    await expect(rows(page).nth(7)).toContainText('クリア');
  });
});

test.describe('日本語入力（IME）', () => {
  // IME がオンのキー入力: key は "Process"、keyCode は 229、isComposing が true。キーの位置は code で届く。
  async function imeKey(page: Page, code: string) {
    await page.evaluate((c) => {
      const init = { key: 'Process', code: c, keyCode: 229, isComposing: true, bubbles: true, cancelable: true };
      const target = document.activeElement ?? document.body;
      target.dispatchEvent(new KeyboardEvent('keydown', init));
      target.dispatchEvent(new KeyboardEvent('keyup', init));
    }, code);
  }
  const codeOf = (label: string) => (label === ';' ? 'Semicolon' : `Key${label}`);

  test('LESSON-35: IME オンでもスペースで始められ、お題のキーで正解になり、変換の途中の文字は出ない', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 2);
    await imeKey(page, 'Space');
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    for (let i = 1; i <= 3; i++) {
      await expect(page.getByTestId('progress')).toHaveText(`${String(i)} / 20`);
      await imeKey(page, codeOf(await promptKey(page)));
    }
    await expect(page.getByTestId('progress')).toHaveText('4 / 20');
    expect(await misses(page)).toBe(0);
    await expect(page.locator('input, textarea, [contenteditable="true"]')).toHaveCount(0);
  });
});

test.describe('ほかの仕様の、きほんの練習での確かめ', () => {
  test('PLAYER-18: じゅんびとレッスンのとちゅうでは、遊ぶ人を切り替える操作が出ない', async ({ page }) => {
    await open(page);
    await openList(page);
    await pick(page, 1);
    await expect(page.getByRole('button', { name: 'あそぶ ひとを かえる' })).toHaveCount(0);
    await page.keyboard.press(' ');
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    await expect(page.getByRole('button', { name: 'あそぶ ひとを かえる' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'かえる' })).toHaveCount(0);
  });

  test('RECORD-20: ブラウザの保存が使えなくても、レッスンを終えると結果とお知らせが出て、エラーにならない', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const fail = () => {
        throw new DOMException('denied', 'SecurityError');
      };
      Storage.prototype.setItem = fail;
      Storage.prototype.getItem = fail;
      Storage.prototype.removeItem = fail;
    });
    await page.goto('./');
    await page.getByRole('textbox').fill('たろう');
    await page.getByRole('button', { name: 'けってい' }).click();
    await openList(page);
    await pick(page, 1);
    await playLesson(page, { misses: 1 });
    await expectResultNumbers(page, 20, 1, 95);
    await expect(page.getByText('この たんまつでは きろくを のこせないよ')).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('LOOK-5: レッスンの一覧・じゅんび・練習・結果の画面に、ふりがなのない漢字がない', async ({ page }) => {
    // ふりがな付き（ruby）の漢字は許す。それ以外の文章（読み上げ用のラベルもふくむ）に漢字があれば失敗にする。
    const KANJI = /[㐀-䶿一-鿿々〆]/;
    async function unreadable(): Promise<string[]> {
      return page.evaluate(() => {
        const found: string[] = [];
        const re = /[㐀-䶿一-鿿々〆]/;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (n.parentElement?.closest('ruby, rt, script, style')) continue;
          if (re.test(n.textContent ?? '')) found.push(n.textContent ?? '');
        }
        for (const el of document.querySelectorAll('[aria-label], [title], [alt]')) {
          if (el.closest('ruby')) continue;
          for (const attr of ['aria-label', 'title', 'alt']) {
            const v = el.getAttribute(attr);
            if (v && re.test(v)) found.push(v);
          }
        }
        return found;
      });
    }
    expect(KANJI.test('ひらがな')).toBe(false);
    await open(page);
    await openList(page);
    expect(await unreadable()).toEqual([]);
    await pick(page, 5);
    expect(await unreadable()).toEqual([]);
    await page.keyboard.press(' ');
    await expect(page.getByTestId('prompt-key')).toBeVisible();
    await typeWrong(page);
    expect(await unreadable()).toEqual([]);
    await page.keyboard.press('Escape');
    await pick(page, 5);
    await playLesson(page, { misses: 1 });
    await expect(page.getByRole('button', { name: 'いちらんへ' })).toBeVisible();
    expect(await unreadable()).toEqual([]);
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await expect(rows(page).nth(4)).toContainText('クリア');
    expect(await unreadable()).toEqual([]);
  });
});
