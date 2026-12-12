// 受け入れテスト: docs/spec/players.md の PLAYER-*、docs/spec/records.md の RECORD-24。画面（ブラウザ）だけを操作する。
// 保存の中身を仕込む・確かめるときは、ADR local-storage-format の localStorage のキーを使う。
import { expect, test, type Page } from '@playwright/test';

const PLAYERS_KEY = 'unk-typing:v1:players';
const RECORDS_KEY = 'unk-typing:v1:records';

type Seed = { id: number; nickname: string; mark: string };

function playersValue(players: Seed[], lastSelectedId: number | null) {
  const nextId = Math.max(0, ...players.map((p) => p.id)) + 1;
  return { players, lastSelectedId, nextId };
}

/** 保存に値を書いて読み込み直す（addInitScript だと読み込み直しのたびに上書きされるので使わない）。 */
async function seed(page: Page, values: Record<string, string>) {
  await page.goto('./');
  await page.evaluate((v) => {
    localStorage.clear();
    for (const [k, val] of Object.entries(v)) localStorage.setItem(k, val);
  }, values);
  await page.reload();
}

async function seedPlayers(page: Page, players: Seed[], lastSelectedId: number | null, extra: Record<string, string> = {}) {
  await seed(page, { [PLAYERS_KEY]: JSON.stringify(playersValue(players, lastSelectedId)), ...extra });
}

const MARKS = ['cat', 'bread', 'train', 'fish', 'apple', 'airplane', 'bear', 'riceball'];
function many(n: number): Seed[] {
  return Array.from({ length: n }, (_, i) => ({ id: i + 1, nickname: `ひと${String(i + 1)}`, mark: MARKS[i % MARKS.length] ?? 'cat' }));
}

const taro: Seed = { id: 1, nickname: 'たろう', mark: 'fish' };
const hanako: Seed = { id: 2, nickname: 'はなこ', mark: 'airplane' };

const createHeading = (page: Page) => page.getByRole('heading', { name: 'あそぶ ひとを つくろう' });
const selectHeading = (page: Page) => page.getByRole('heading', { name: 'だれが あそぶ？' });
const nicknameBox = (page: Page) => page.getByRole('textbox');
const decide = (page: Page) => page.getByRole('button', { name: 'けってい' });
const changeButton = (page: Page) => page.getByRole('button', { name: 'あそぶ ひとを かえる' });
/** えらぶ画面の、遊ぶ人を選ぶボタン（「<目じるし> <ニックネーム>」）。 */
const choice = (page: Page, nickname: string) => page.getByRole('button', { name: new RegExp(`^\\S+ ${nickname}$`) });

async function create(page: Page, nickname: string, mark?: string) {
  await nicknameBox(page).fill(nickname);
  if (mark) await page.getByRole('radio', { name: mark }).check();
  await decide(page).click();
}

/** ホーム画面（今の遊ぶ人のニックネームと目じるし、「あそぶ ひとを かえる」）が出ている。 */
async function expectHome(page: Page, nickname: string, markLabel: string) {
  await expect(changeButton(page)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText(nickname, { exact: true })).toBeVisible();
  await expect(main.getByRole('img', { name: markLabel })).toBeVisible();
}

async function savedPlayers(page: Page): Promise<Seed[]> {
  const raw = await page.evaluate((k) => localStorage.getItem(k), PLAYERS_KEY);
  return raw === null ? [] : (JSON.parse(raw) as { players: Seed[] }).players;
}

async function editPlayer(page: Page, nickname: string) {
  await page.getByRole('button', { name: `${nickname} を かえる` }).click();
  await expect(page.getByRole('heading', { name: 'ニックネームと めじるしを かえる' })).toBeVisible();
}

test.describe('遊ぶ人をつくる', () => {
  test('PLAYER-1: 1 人もいないときは、つくる画面が出て、練習やゲームを選ぶ操作は出ない', async ({ page }) => {
    await seed(page, {});
    await expect(createHeading(page)).toBeVisible();
    for (const name of ['きほんの れんしゅう', 'ことばの ゲーム', 'きろく']) {
      await expect(page.getByRole('button', { name })).toHaveCount(0);
      await expect(page.getByRole('link', { name })).toHaveCount(0);
    }
  });

  test('PLAYER-2: 「たろう」と目じるしを選んで決定すると、ホーム画面に「たろう」と選んだ目じるしが出る', async ({ page }) => {
    await seed(page, {});
    await create(page, 'たろう', 'さかな');
    await expectHome(page, 'たろう', 'さかな');
    expect((await savedPlayers(page)).map((p) => [p.nickname, p.mark])).toEqual([['たろう', 'fish']]);
  });

  test('PLAYER-3: ほんとうの名前ではなくニックネームを入れる案内が出て、入力欄はニックネームと目じるしだけ', async ({ page }) => {
    await seed(page, {});
    await expect(page.getByText('ほんとうの なまえじゃなくて、ニックネームを いれてね')).toBeVisible();
    await expect(page.locator('textarea, select')).toHaveCount(0);
    await expect(page.locator('input:not([type="radio"])')).toHaveCount(1);
    await expect(page.locator('input[type="radio"]')).toHaveCount(8);
    await expect(nicknameBox(page)).toHaveCount(1);
  });

  for (const [id, label, value] of [
    ['PLAYER-4', '空', ''],
    ['PLAYER-4', '空白だけ', '   '],
  ] as const) {
    test(`${id}: ニックネームが${label}だと登録されず、ニックネームを入れるよう求める表示が出る`, async ({ page }) => {
      await seed(page, {});
      await create(page, value);
      await expect(page.getByRole('alert')).toContainText('ニックネームを いれてね');
      await expect(createHeading(page)).toBeVisible();
      expect(await savedPlayers(page)).toEqual([]);
    });
  }

  test('PLAYER-5: 9 文字以上だと登録されず、8 文字までであることが出る', async ({ page }) => {
    await seed(page, {});
    await create(page, 'あいうえおかきくけ');
    await expect(page.getByRole('alert')).toContainText('8もじまで');
    expect(await savedPlayers(page)).toEqual([]);
  });

  test('PLAYER-6: ちょうど 8 文字なら登録される', async ({ page }) => {
    await seed(page, {});
    await create(page, 'あいうえおかきく');
    await expectHome(page, 'あいうえおかきく', 'ねこ');
    expect((await savedPlayers(page)).map((p) => p.nickname)).toEqual(['あいうえおかきく']);
  });

  for (const dup of ['たろう', ' たろう ']) {
    test(`PLAYER-7: 「たろう」がいるとき「${dup}」は登録されず、同じニックネームがあると出る`, async ({ page }) => {
      await seedPlayers(page, [taro], 1);
      await page.getByRole('button', { name: 'あたらしくつくる' }).click();
      await create(page, dup);
      await expect(page.getByRole('alert')).toContainText('おなじ ニックネーム');
      expect(await savedPlayers(page)).toHaveLength(1);
    });
  }

  test('PLAYER-8: 目じるしを選ばないと、最初の目じるしで登録される', async ({ page }) => {
    await seed(page, {});
    await expect(page.getByRole('radio').first()).toBeChecked();
    await create(page, 'たろう');
    await expectHome(page, 'たろう', 'ねこ');
    expect((await savedPlayers(page)).map((p) => p.mark)).toEqual(['cat']);
  });

  test('PLAYER-9: すでにいる人と同じ目じるしを選んでも、別のニックネームなら登録される', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await page.getByRole('button', { name: 'あたらしくつくる' }).click();
    await create(page, 'はなこ', 'さかな');
    await expectHome(page, 'はなこ', 'さかな');
    expect((await savedPlayers(page)).map((p) => p.mark)).toEqual(['fish', 'fish']);
  });
});

test.describe('えらぶ画面', () => {
  test('PLAYER-10: 5 人以下なら「あたらしくつくる」が出る', async ({ page }) => {
    for (const n of [1, 5]) {
      await seedPlayers(page, many(n), 1);
      await expect(selectHeading(page)).toBeVisible();
      await expect(page.getByRole('button', { name: 'あたらしくつくる' })).toBeVisible();
    }
  });

  test('PLAYER-11: 6 人なら「あたらしくつくる」は出ない', async ({ page }) => {
    await seedPlayers(page, many(6), 1);
    await expect(selectHeading(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'あたらしくつくる' })).toHaveCount(0);
  });

  test('PLAYER-12: 1 人以上いればえらぶ画面が出て、全員が登録した順に並ぶ', async ({ page }) => {
    const players = many(4);
    await seedPlayers(page, players, 3);
    await expect(selectHeading(page)).toBeVisible();
    const names = await page.getByRole('main').getByRole('button', { name: /^\S+ ひと\d$/ }).allTextContents();
    expect(names.map((t) => t.trim())).toEqual(players.map((p) => p.nickname));
    await expect(page.getByRole('main').locator('img[data-mark]')).toHaveCount(players.length);
  });

  test('PLAYER-13: 1 人だけでも、ホーム画面ではなくえらぶ画面が出る', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await expect(selectHeading(page)).toBeVisible();
    await expect(changeButton(page)).toHaveCount(0);
  });

  test('PLAYER-14: 最後に選んだ「はなこ」に選択の位置があり、Enter で「はなこ」のホーム画面に進む', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 2);
    await expect(choice(page, 'はなこ')).toBeFocused();
    await page.keyboard.press('Enter');
    await expectHome(page, 'はなこ', 'ひこうき');
  });

  test('PLAYER-15: 遊ぶ人をクリックすると、その人のホーム画面になる', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 2);
    await choice(page, 'たろう').click();
    await expectHome(page, 'たろう', 'さかな');
  });

  test.describe('タッチ', () => {
    test.use({ hasTouch: true });
    test('PLAYER-15: 遊ぶ人をタップすると、その人のホーム画面になる', async ({ page }) => {
      await seedPlayers(page, [taro, hanako], 2);
      await choice(page, 'たろう').tap();
      await expectHome(page, 'たろう', 'さかな');
    });
  });

  test('PLAYER-16: 矢印キーで選択の位置を動かして Enter を押すと、その人でホーム画面に進む', async ({ page }) => {
    const players = many(3);
    await seedPlayers(page, players, 1);
    await expect(choice(page, 'ひと1')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(choice(page, 'ひと2')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(choice(page, 'ひと3')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(choice(page, 'ひと2')).toBeFocused();
    await page.keyboard.press('Enter');
    await expectHome(page, 'ひと2', 'パン');
  });

  test('PLAYER-17: ホーム画面で「あそぶ ひとを かえる」を選ぶと、えらぶ画面が出る', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1);
    await choice(page, 'たろう').click();
    await changeButton(page).click();
    await expect(selectHeading(page)).toBeVisible();
  });
});

test.describe('ニックネーム・目じるしを変える', () => {
  const rec = { score: 10, accuracy: 100, speed: 5, playedAt: '2026-01-01T00:00:00.000Z' };
  const records = JSON.stringify({ '1': { 'game-1': { recent: [rec], best: rec, medal: 'gold' } } });

  test('PLAYER-21: 「たろう」を「タロー」・別の目じるしに変えると、えらぶ画面とホーム画面に出て、記録は変わらない', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1, { [RECORDS_KEY]: records });
    const before = await page.evaluate((k) => localStorage.getItem(k), RECORDS_KEY);
    await editPlayer(page, 'たろう');
    await nicknameBox(page).fill('タロー');
    await page.getByRole('radio', { name: 'パン' }).check();
    await decide(page).click();
    await expect(selectHeading(page)).toBeVisible();
    await expect(choice(page, 'タロー')).toBeVisible();
    await expect(choice(page, 'タロー').getByRole('img', { name: 'パン' })).toBeVisible();
    await choice(page, 'タロー').click();
    await expectHome(page, 'タロー', 'パン');
    expect(await page.evaluate((k) => localStorage.getItem(k), RECORDS_KEY)).toBe(before);
  });

  test('PLAYER-22: ニックネームを変えずに目じるしだけ変えると、重複の表示は出ず保存される', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1);
    await editPlayer(page, 'たろう');
    await page.getByRole('radio', { name: 'でんしゃ' }).check();
    await decide(page).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(selectHeading(page)).toBeVisible();
    expect((await savedPlayers(page)).map((p) => [p.nickname, p.mark])).toEqual([['たろう', 'train'], ['はなこ', 'airplane']]);
  });

  for (const [label, value, message] of [
    ['ほかの人と同じ', 'はなこ', 'おなじ ニックネーム'],
    ['空の', '', 'ニックネームを いれてね'],
    ['9 文字以上の', 'あいうえおかきくけ', '8もじまで'],
  ] as const) {
    test(`PLAYER-23: ニックネームを${label}ものに変えると保存されず、理由が出て、元のまま残る`, async ({ page }) => {
      await seedPlayers(page, [taro, hanako], 1);
      await editPlayer(page, 'たろう');
      await nicknameBox(page).fill(value);
      await decide(page).click();
      await expect(page.getByRole('alert')).toContainText(message);
      expect((await savedPlayers(page)).map((p) => p.nickname)).toEqual(['たろう', 'はなこ']);
      await page.getByRole('button', { name: 'やめる' }).click();
      await expect(selectHeading(page)).toBeVisible();
      await expect(choice(page, 'たろう')).toBeVisible();
    });
  }
});

test.describe('遊ぶ人を消す', () => {
  const rec = { score: 10, accuracy: 100, speed: 5, playedAt: '2026-01-01T00:00:00.000Z' };
  const stage = { recent: [rec], best: rec, medal: 'gold' };
  const records = JSON.stringify({ '1': { 'game-1': stage }, '2': { 'game-1': stage } });

  test('PLAYER-24: 消す操作を選ぶと、ニックネームと「もどせない」確認が出て、まだ何も消えない', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1, { [RECORDS_KEY]: records });
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('たろう');
    await expect(dialog).toContainText('きろくも いっしょに きえて、もう もとに もどせないよ');
    expect((await savedPlayers(page)).map((p) => p.nickname)).toEqual(['たろう', 'はなこ']);
    expect(await page.evaluate((k) => localStorage.getItem(k), RECORDS_KEY)).toBe(records);
  });

  test('PLAYER-25: 確認で「やめる」を選ぶと、遊ぶ人も記録も残る', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1, { [RECORDS_KEY]: records });
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'やめる' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(choice(page, 'たろう')).toBeVisible();
    expect((await savedPlayers(page)).map((p) => p.nickname)).toEqual(['たろう', 'はなこ']);
    expect(await page.evaluate((k) => localStorage.getItem(k), RECORDS_KEY)).toBe(records);
  });

  test('PLAYER-26: 「けす」を選ぶと「たろう」がいなくなり、「はなこ」とその記録は変わらない', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1, { [RECORDS_KEY]: records });
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'けす' }).click();
    await expect(selectHeading(page)).toBeVisible();
    await expect(choice(page, 'たろう')).toHaveCount(0);
    await expect(choice(page, 'はなこ')).toBeVisible();
    const left = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, unknown>, RECORDS_KEY);
    expect(left).toEqual({ '2': { 'game-1': stage } });
  });

  test('PLAYER-27: 消したあと同じ「たろう」をつくると登録され、消す前の記録は出ない', async ({ page }) => {
    await seedPlayers(page, [taro, hanako], 1, { [RECORDS_KEY]: records });
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'けす' }).click();
    await page.getByRole('button', { name: 'あたらしくつくる' }).click();
    await create(page, 'たろう');
    await expectHome(page, 'たろう', 'ねこ');
    const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, unknown>, RECORDS_KEY);
    const ids = (await savedPlayers(page)).filter((p) => p.nickname === 'たろう').map((p) => String(p.id));
    expect(ids).toHaveLength(1);
    expect(Object.keys(stored)).not.toContain(ids[0]);
    expect(Object.keys(stored)).not.toContain('1');
  });

  test('PLAYER-28: 最後の 1 人を消すと、つくる画面が出る', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'けす' }).click();
    await expect(createHeading(page)).toBeVisible();
  });

  test('PLAYER-29: 最後に選ばれていた人を消すと、先頭の人に選択の位置がある', async ({ page }) => {
    const players = many(3);
    await seedPlayers(page, players, 3);
    await page.getByRole('button', { name: 'ひと3 を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'けす' }).click();
    await expect(selectHeading(page)).toBeVisible();
    await expect(choice(page, 'ひと1')).toBeFocused();
    await page.reload();
    await expect(choice(page, 'ひと1')).toBeFocused();
  });
});

test.describe('保存', () => {
  test('PLAYER-30: 登録したあと、読み込み直しても、開き直しても、同じ人が同じ見た目・順番で並ぶ', async ({ page, context }) => {
    await seed(page, {});
    await create(page, 'たろう', 'さかな');
    await changeButton(page).click();
    await page.getByRole('button', { name: 'あたらしくつくる' }).click();
    await create(page, 'はなこ', 'ひこうき');
    await expectHome(page, 'はなこ', 'ひこうき');

    const order = async (p: Page) => {
      await expect(selectHeading(p)).toBeVisible();
      return {
        names: (await p.getByRole('main').getByRole('button', { name: /^\S+ \S+$/ }).filter({ hasNotText: /^おと / }).allTextContents()).map((t) => t.trim()),
        marks: await p.getByRole('main').locator('img[data-mark]').evaluateAll((els) => els.map((e) => e.getAttribute('alt'))),
      };
    };
    const expected = { names: ['たろう', 'はなこ'], marks: ['さかな', 'ひこうき'] };

    await page.reload();
    expect(await order(page)).toEqual(expected);

    await page.close();
    const reopened = await context.newPage();
    await reopened.goto('./');
    expect(await order(reopened)).toEqual(expected);
  });

  test('PLAYER-32: つくる画面の「やめる」では何も登録されず、えらぶ画面が出る', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await page.getByRole('button', { name: 'あたらしくつくる' }).click();
    await nicknameBox(page).fill('はなこ');
    await page.getByRole('button', { name: 'やめる' }).click();
    await expect(selectHeading(page)).toBeVisible();
    expect((await savedPlayers(page)).map((p) => p.nickname)).toEqual(['たろう']);
  });

  test('PLAYER-32: 変える画面の「やめる」では何も変わらず、えらぶ画面が出る', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await editPlayer(page, 'たろう');
    await nicknameBox(page).fill('タロー');
    await page.getByRole('radio', { name: 'でんしゃ' }).check();
    await page.getByRole('button', { name: 'やめる' }).click();
    await expect(selectHeading(page)).toBeVisible();
    expect(await savedPlayers(page)).toEqual([taro]);
    await expect(choice(page, 'たろう')).toBeVisible();
  });
});

test.describe('RECORD-24: こわれた遊ぶ人の情報', () => {
  const broken = [
    ['JSON ではない', '{broken'],
    ['形がちがう', '{"players":"x"}'],
    ['ニックネームが決まりに合わない', JSON.stringify({ players: [{ id: 1, nickname: '', mark: 'cat' }], lastSelectedId: 1, nextId: 2 })],
    ['知らない目じるし', JSON.stringify({ players: [{ id: 1, nickname: 'たろう', mark: 'nothing' }], lastSelectedId: 1, nextId: 2 })],
  ] as const;

  for (const [label, raw] of broken) {
    test(`${label}状態で開いても、エラーの画面にならず、つくる画面が出る`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await seed(page, { [PLAYERS_KEY]: raw, [RECORDS_KEY]: '{"1":{"game-1":{}}}' });
      await expect(createHeading(page)).toBeVisible();
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      expect(errors).toEqual([]);
      // そのまま遊ぶ人をつくれる。
      await create(page, 'たろう');
      await expectHome(page, 'たろう', 'ねこ');
    });
  }
});

test.describe('ホームの 3 つのボタン', () => {
  test('PLAYER-31: ホームの「きほんの れんしゅう」はレッスンの一覧に行き、「ホームへ」でホームにもどる', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await choice(page, 'たろう').click();
    await page.getByRole('button', { name: 'きほんの れんしゅう', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'きほんの れんしゅう' })).toBeVisible();
    await page.getByRole('button', { name: 'ホームへ' }).click();
    await expectHome(page, 'たろう', 'さかな');
  });

  test('PLAYER-31: ホームの「きろく」は「きろく」の画面に行き、「ホームへ」でホームにもどる', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await choice(page, 'たろう').click();
    await page.getByRole('button', { name: 'きろく', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'きろく' })).toBeVisible();
    await page.getByRole('button', { name: 'ホームへ' }).click();
    await expectHome(page, 'たろう', 'さかな');
  });

  test('PLAYER-31: ホームの「ことばの ゲーム」はステージの一覧に行き、「ホームへ」でホームにもどる', async ({ page }) => {
    await seedPlayers(page, [taro], 1);
    await choice(page, 'たろう').click();
    await page.getByRole('button', { name: 'ことばの ゲーム', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'ことばの ゲーム' })).toBeVisible();
    await expect(page.getByRole('button', { name: /ひらがな 1 もじ/ })).toBeVisible();
    await page.getByRole('button', { name: 'ホームへ' }).click();
    await expectHome(page, 'たろう', 'さかな');
  });
});
