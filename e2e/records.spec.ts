// 受け入れテスト: docs/spec/records.md の RECORD-*（と、記録にかかわる LESSON-34・PLAYER-19〜27・PLAYER-31・PLAT-14）。画面（ブラウザ）だけを操作する。
// ゲームのステージの記録はまだ作れないので、ゲーム側は ADR local-storage-format の localStorage の形で保存に直接入れて確かめる。
// 日付は表示の決まり（端末のローカル時刻の M/D）を確かめるため、固定の ISO 文字列を入れる（playwright.config.ts の timezoneId は Asia/Tokyo）。
import { expect, test, type Locator, type Page } from '@playwright/test';
import { playLesson } from './helpers';

const PLAYERS_KEY = 'unk-typing:v1:players';
const RECORDS_KEY = 'unk-typing:v1:records';

type Seed = { id: number; nickname: string; mark: string };
const taro: Seed = { id: 1, nickname: 'たろう', mark: 'fish' };
const hanako: Seed = { id: 2, nickname: 'はなこ', mark: 'rocket' };

type Rec = { score?: number; accuracy: number; speed?: number; playedAt: string };
type StageRec = { recent: Rec[]; best: Rec; medal: 'bronze' | 'silver' | 'gold' };

const GAME_NAMES = ['ひらがな 1 もじ', 'みじかい ことば', 'ことば', 'にごる おと', 'ちいさい ゃ・ゅ・ょ', 'っ と ー', 'ぜんぶ まぜ'];
const NOT_PLAYED = 'まだ あそんでいないよ';

const game = (score: number, accuracy: number, speed: number, playedAt: string): Rec => ({ score, accuracy, speed, playedAt });
const lessonRec = (accuracy: number, playedAt: string): Rec => ({ accuracy, playedAt });
const stage = (recent: Rec[], medal: StageRec['medal'], best?: Rec): StageRec => ({ recent, best: best ?? recent[recent.length - 1] as Rec, medal });
/** 古い順に n 回ぶん。accuracy は start から 1 ずつ上がる（日付も 1 日ずつ新しくなる）。 */
function lessonSeries(n: number, start: number): Rec[] {
  return Array.from({ length: n }, (_, i) => lessonRec(start + i, `2026-03-${String(10 + i)}T03:00:00.000Z`));
}

async function seed(page: Page, players: Seed[], records: Record<string, Record<string, StageRec>> | string = {}) {
  const recordsRaw = typeof records === 'string' ? records : JSON.stringify(records);
  await page.goto('./');
  await page.evaluate(
    ([pk, rk, playersRaw, rr]) => {
      localStorage.clear();
      localStorage.setItem(pk, playersRaw);
      localStorage.setItem(rk, rr);
    },
    [
      PLAYERS_KEY,
      RECORDS_KEY,
      JSON.stringify({ players, lastSelectedId: players[0]?.id ?? null, nextId: Math.max(0, ...players.map((p) => p.id)) + 1 }),
      recordsRaw,
    ] as const,
  );
  await page.reload();
}

const choice = (page: Page, nickname: string) => page.getByRole('button', { name: new RegExp(`^\\S+ ${nickname}$`) });
const homeButton = (page: Page) => page.getByRole('button', { name: 'ホームへ' });
const changeButton = (page: Page) => page.getByRole('button', { name: 'あそぶ ひとを かえる' });
const main = (page: Page) => page.getByRole('main');
const text = async (page: Page) => (await main(page).innerText()).replace(/\s+/g, ' ');

async function enter(page: Page, nickname: string) {
  await choice(page, nickname).click();
  await expect(changeButton(page)).toBeVisible();
}

const recordsHeading = (page: Page) => page.getByRole('heading', { name: 'きろく', exact: true });

/** ホーム画面から「きろく」の画面を開く。 */
async function openRecords(page: Page) {
  await page.getByRole('button', { name: 'きろく', exact: true }).click();
  await expect(recordsHeading(page)).toBeVisible();
}

async function tab(page: Page, which: 'game' | 'lesson') {
  await page.getByRole('button', { name: which === 'game' ? 'ことばの ゲーム' : 'きほんの れんしゅう', exact: true }).click();
}

/** 「きろく」の画面の、ステージの行（番号つきの名前で探す）。 */
const row = (page: Page, n: number): Locator => page.getByRole('listitem').filter({ hasText: new RegExp(`^${String(n)}\\. `) });

async function counts(page: Page) {
  const m = /どう (\d+) ぎん (\d+) きん (\d+)/.exec(await text(page));
  if (!m) throw new Error('メダルの数が出ていない');
  return { bronze: Number(m[1]), silver: Number(m[2]), gold: Number(m[3]) };
}

/** 行の数字（見出し → 値）。 */
async function numbers(r: Locator): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const dts = await r.locator('dt').allTextContents();
  const dds = await r.locator('dd').allTextContents();
  dts.forEach((dt, i) => {
    out[dt.trim()] = (dds[i] ?? '').trim();
  });
  return out;
}

const recentOf = async (r: Locator) => (await r.getByRole('list').getByRole('listitem').allTextContents()).map((t) => t.trim());
const medalOf = (r: Locator) => r.locator('[data-medal]');

// --- きほんの練習のレッスンを遊ぶ助け ---
const lessonList = (page: Page) => page.getByRole('list').getByRole('listitem');

async function openLessons(page: Page) {
  await page.getByRole('button', { name: 'きほんの れんしゅう', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'きほんの れんしゅう' })).toBeVisible();
  await expect(lessonList(page)).toHaveCount(9);
}

async function expectReady(page: Page) {
  await expect(page.getByText('スペースキーで はじめる')).toBeVisible();
  await expect(page.locator('section.lesson')).toBeFocused();
}

/** ホームからレッスン n をちがうキー misses 回で最後まで打ち、結果の画面で止まる。 */
async function playFromHome(page: Page, n: number, misses = 0) {
  await openLessons(page);
  await lessonList(page).nth(n - 1).getByRole('button').click();
  await expectReady(page);
  await playLesson(page, { misses });
  await expect(main(page)).toContainText('おわり');
}

/** 結果の画面から「もういちど」で同じレッスンをもう 1 回打つ。 */
async function replay(page: Page, misses = 0) {
  await page.getByRole('button', { name: 'もういちど' }).click();
  await expectReady(page);
  await playLesson(page, { misses });
  await expect(main(page)).toContainText('おわり');
}

/** 結果の画面からホームへもどる。 */
async function resultToHome(page: Page) {
  await page.getByRole('button', { name: 'いちらんへ' }).click();
  await homeButton(page).click();
  await expect(changeButton(page)).toBeVisible();
}

/** 保存を空にして、遊ぶ人「たろう」でホームまで進む。 */
async function startTaro(page: Page, records: Record<string, Record<string, StageRec>> | string = {}) {
  await seed(page, [taro], records);
  await enter(page, 'たろう');
}

/** 今日の M/D（Asia/Tokyo）。 */
function mdToday(): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('month')}/${get('day')}`;
}

test.describe('ステージを終えた結果が「きろく」の画面に出る', () => {
  test('RECORD-1/22: レッスンを終えると「きろく」の画面のそのレッスンに正確さ・日付・メダルが出て、得点と速さは出ない', async ({ page }) => {
    await startTaro(page);
    const before = mdToday();
    await playFromHome(page, 2, 1); // 20 キー・ミス 1 → 正確さ 95%
    const after = mdToday();
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    const r = row(page, 2);
    const nums = await numbers(r);
    expect(nums['せいかくさ']).toBe('95%');
    expect(nums).not.toHaveProperty('とくてん');
    expect(nums).not.toHaveProperty('はやさ');
    expect([before, after]).toContain(nums['ひづけ']);
    await expect(r).toContainText('じこベスト');
    await expect(r).not.toContainText('とくてん');
    await expect(r).not.toContainText('はやさ');
    await expect(medalOf(r)).toHaveAttribute('data-medal', 'silver');
    await expect(r).not.toContainText(NOT_PLAYED);
    expect(await recentOf(r)).toEqual(['95%']);
    // ほかのレッスンは遊んでいない。
    await expect(row(page, 1)).toContainText(NOT_PLAYED);
  });

  test('RECORD-2: 終えたあとにページを読みこみ直し、同じ遊ぶ人を選ぶと、記録が残っている', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 1);
    await page.reload();
    await enter(page, 'たろう');
    await openRecords(page);
    await tab(page, 'lesson');
    expect((await numbers(row(page, 1)))['せいかくさ']).toBe('95%');
    await expect(medalOf(row(page, 1))).toHaveAttribute('data-medal', 'silver');
  });

  test('RECORD-3: 結果の画面が出る前にやめたプレイは「きろく」の画面に増えない（Esc・「やめる」の両方）', async ({ page }) => {
    const done = lessonRec(100, '2026-03-10T03:00:00.000Z');
    await startTaro(page, { '1': { 'lesson-1': stage([done], 'gold') } });
    await openLessons(page);
    for (const how of ['esc', 'button'] as const) {
      await lessonList(page).nth(0).getByRole('button').click();
      await expectReady(page);
      await page.keyboard.press(' ');
      await page.keyboard.press('f'); // 数キー打つが、最後までは打たない
      if (how === 'esc') await page.keyboard.press('Escape');
      else await page.getByRole('button', { name: 'やめる' }).click();
      await expect(lessonList(page)).toHaveCount(9);
    }
    // 1 回も遊んでいないレッスン 2 もとちゅうでやめる。
    await lessonList(page).nth(1).getByRole('button').click();
    await expectReady(page);
    await page.keyboard.press(' ');
    await page.keyboard.press('Escape');
    await expect(lessonList(page)).toHaveCount(9);
    await homeButton(page).click();
    await openRecords(page);
    await tab(page, 'lesson');
    expect(await recentOf(row(page, 1))).toEqual(['100%']);
    await expect(row(page, 2)).toContainText(NOT_PLAYED);
  });

  test('RECORD-4: 11 回目を終えると、ならびは新しいほうから 10 回分で、古い順に左から右', async ({ page }) => {
    const series = lessonSeries(10, 51); // 51〜60%
    await startTaro(page, { '1': { 'lesson-1': stage(series, 'bronze', series[9]) } });
    await playFromHome(page, 1, 0); // 100%
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    expect(await recentOf(row(page, 1))).toEqual(['52%', '53%', '54%', '55%', '56%', '57%', '58%', '59%', '60%', '100%']);
  });

  test('RECORD-4: ゲームのステージ（保存に入れた記録）も、古い順に左から右に、得点で並ぶ', async ({ page }) => {
    const recent = Array.from({ length: 10 }, (_, i) => game(100 + i * 10, 90, 3, `2026-03-${String(10 + i)}T03:00:00.000Z`));
    await startTaro(page, { '1': { 'game-2': stage(recent, 'silver') } });
    await openRecords(page);
    await expect(row(page, 2).getByRole('list').getByRole('listitem')).toHaveCount(10);
    expect(await recentOf(row(page, 2))).toEqual(['100', '110', '120', '130', '140', '150', '160', '170', '180', '190']);
  });

  test('RECORD-5: じこベストが新しいほうから 10 回より前になっても、そのまま出る（レッスン）', async ({ page }) => {
    const oldBest = lessonRec(100, '2026-01-01T03:00:00.000Z');
    const series = lessonSeries(10, 50); // 50〜59%
    await startTaro(page, { '1': { 'lesson-1': { recent: series, best: oldBest, medal: 'gold' } } });
    await playFromHome(page, 1, 5); // 80%
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    const r = row(page, 1);
    expect(await recentOf(r)).toEqual(['51%', '52%', '53%', '54%', '55%', '56%', '57%', '58%', '59%', '80%']);
    const nums = await numbers(r);
    expect(nums['せいかくさ']).toBe('100%');
    expect(nums['ひづけ']).toBe('1/1');
  });

  test('RECORD-5: じこベストが 10 回の外にあるゲームのステージでも、じこベストの得点が出る', async ({ page }) => {
    const best = game(300, 100, 6, '2026-01-02T03:00:00.000Z');
    const recent = Array.from({ length: 10 }, (_, i) => game(50 + i, 80, 2, `2026-03-${String(10 + i)}T03:00:00.000Z`));
    await startTaro(page, { '1': { 'game-1': { recent, best, medal: 'gold' } } });
    await openRecords(page);
    const nums = await numbers(row(page, 1));
    expect(nums['とくてん']).toBe('300');
    expect(nums['せいかくさ']).toBe('100%');
    expect(nums['はやさ']).toBe('6');
    expect(nums['ひづけ']).toBe('1/2');
    expect(await recentOf(row(page, 1))).toEqual(recent.map((r) => String(r.score)));
  });
});

test.describe('結果の画面の伸び・じこベスト', () => {
  test('RECORD-6/15: 初めて終えると「はじめての きろく」と「あたらしい メダル」が出て、前回との差は出ない', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 0);
    const t = await text(page);
    expect(t).toContain('はじめての きろく');
    expect(t).not.toContain('じこベスト こうしん');
    expect(t).toContain('あたらしい メダル');
    expect(t).not.toContain('アップ');
    expect(t.split('せいかくさ')).toHaveLength(2); // 今回の正確さだけで、差の行はない
    const medal = main(page).locator('[data-medal]');
    await expect(medal).toHaveCount(1);
    await expect(medal).toHaveAttribute('data-medal', 'gold');
    await expect(medal).toContainText('きん');
  });

  test('RECORD-7: じこベストより高い正確さで終えると「じこベスト こうしん」が出て、「きろく」のじこベストが変わる', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 5); // 80%
    await replay(page, 0); // 100%
    const t = await text(page);
    expect(t).toContain('じこベスト こうしん');
    expect(t).not.toContain('はじめての きろく');
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    expect((await numbers(row(page, 1)))['せいかくさ']).toBe('100%');
  });

  test('RECORD-8: じこベストと同じか低い正確さで終えると「じこベスト こうしん」は出ず、じこベストは変わらない', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 1); // 95%
    for (const misses of [5, 1]) {
      // 低い（80%）、同じ（95%）
      await replay(page, misses);
      expect(await text(page)).not.toContain('じこベスト こうしん');
      expect(await text(page)).not.toContain('はじめての きろく');
    }
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    expect((await numbers(row(page, 1)))['せいかくさ']).toBe('95%');
    expect(await recentOf(row(page, 1))).toEqual(['95%', '80%', '95%']);
  });

  test('RECORD-9: 前回の記録があると正確さの前回との差が出る（上がったら「+N アップ」、同じは「0」、下がったら「-N」）', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 5); // 80%
    await replay(page, 0); // 100%: +20
    let t = await text(page);
    expect(t).toMatch(/せいかくさ \+20 アップ/);
    expect(t.split('せいかくさ')).toHaveLength(3);
    await replay(page, 0); // 100%: 同じ
    t = await text(page);
    expect(t).toMatch(/せいかくさ 0(\s|$)/);
    expect(t).not.toContain('アップ');
    await replay(page, 1); // 95%: -5
    t = await text(page);
    expect(t).toMatch(/せいかくさ -5(\s|$)/);
    expect(t).not.toContain('アップ');
    // 前回は「いちばん高い」ではなく直前のプレイ（95% のあとの 100% は +5）
    await replay(page, 0);
    expect(await text(page)).toMatch(/せいかくさ \+5 アップ/);
  });
});

test.describe('「きろく」の画面', () => {
  test('RECORD-10: まだ遊んでいないステージは「まだ あそんでいないよ」だけで、数字とメダルは出ない（ゲーム・レッスン）', async ({ page }) => {
    await startTaro(page);
    await openRecords(page);
    for (const [which, count] of [['game', 7], ['lesson', 9]] as const) {
      await tab(page, which);
      for (let n = 1; n <= count; n++) {
        const r = row(page, n);
        await expect(r).toContainText(NOT_PLAYED);
        await expect(r.locator('dd')).toHaveCount(0);
        await expect(medalOf(r)).toHaveCount(0);
        await expect(r).not.toContainText(/\d%/);
      }
    }
    expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 0 });
  });

  test('RECORD-25: 開くとゲームのステージの記録が出ていて、「きほんの れんしゅう」に切りかえるとレッスンの記録が出る', async ({ page }) => {
    const g = game(120, 95, 4, '2026-12-05T01:00:00.000Z');
    await startTaro(page, { '1': { 'game-1': stage([g], 'silver'), 'lesson-3': stage([lessonRec(100, '2026-12-06T01:00:00.000Z')], 'gold') } });
    await openRecords(page);
    await expect(page.getByRole('button', { name: 'ことばの ゲーム', exact: true })).toHaveAttribute('aria-pressed', 'true');
    for (let i = 0; i < GAME_NAMES.length; i++) await expect(row(page, i + 1)).toContainText(GAME_NAMES[i] as string);
    await expect(row(page, 8)).toHaveCount(0);
    expect((await numbers(row(page, 1)))['とくてん']).toBe('120');
    await tab(page, 'lesson');
    await expect(page.getByRole('button', { name: 'きほんの れんしゅう', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('listitem').filter({ hasText: /^\d\. / })).toHaveCount(9);
    expect((await numbers(row(page, 3)))['せいかくさ']).toBe('100%');
    await expect(row(page, 1)).toContainText(NOT_PLAYED);
    await tab(page, 'game');
    expect((await numbers(row(page, 1)))['とくてん']).toBe('120');
  });

  test('完了条件: 上に遊ぶ人のニックネームと目じるし、どう・ぎん・きんの数が出て、数は切りかえにかかわらず同じ', async ({ page }) => {
    const d = '2026-12-05T01:00:00.000Z';
    await startTaro(page, {
      '1': {
        'game-1': stage([game(100, 100, 3, d)], 'gold'),
        'game-2': stage([game(100, 95, 3, d)], 'silver'),
        'game-3': stage([game(100, 95, 3, d)], 'silver'),
        'lesson-1': stage([lessonRec(80, d)], 'bronze'),
        'lesson-2': stage([lessonRec(100, d)], 'gold'),
        'lesson-3': stage([lessonRec(100, d)], 'gold'),
        'lesson-4': stage([lessonRec(100, d)], 'gold'),
      },
    });
    await openRecords(page);
    await expect(main(page).getByText('たろう', { exact: true })).toBeVisible();
    await expect(main(page).getByRole('img', { name: 'さかな' })).toBeVisible();
    const expected = { bronze: 1, silver: 2, gold: 4 }; // ステージごとのいちばん上のメダルで数える（RECORD-16）
    expect(await counts(page)).toEqual(expected);
    await tab(page, 'lesson');
    expect(await counts(page)).toEqual(expected);
    await tab(page, 'game');
    expect(await counts(page)).toEqual(expected);
  });

  test('RECORD-16: 1 つのステージでメダルが上がっても、数えるのはそのステージのいちばん上のメダル 1 つだけ', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 5); // どう
    await replay(page, 1); // ぎん
    await replay(page, 0); // きん
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await lessonList(page).nth(1).getByRole('button').click();
    await expectReady(page);
    await playLesson(page, { misses: 5 }); // レッスン 2: どう
    await resultToHome(page);
    await openRecords(page);
    expect(await counts(page)).toEqual({ bronze: 1, silver: 0, gold: 1 });
  });

  test('完了条件: 「ことばの ゲーム」には 7 ステージの名前が出て、保存に入れたゲームの記録が得点・正確さ・速さ・日付・メダル・ならびで出る', async ({ page }) => {
    const rs = [
      game(80, 85, 2, '2026-12-05T01:00:00.000Z'),
      game(150, 92, 4, '2026-12-06T01:00:00.000Z'),
      game(90, 85, 3, '2027-01-05T01:00:00.000Z'), // 1 桁の月・日は 0 でうめない
      game(140, 100, 5, '2026-12-05T16:00:00.000Z'), // 日本時間では 12/6 の 1 時
    ];
    await startTaro(page, { '1': { 'game-4': stage(rs, 'gold', rs[1]) } });
    await openRecords(page);
    for (let i = 0; i < GAME_NAMES.length; i++) {
      const r = row(page, i + 1);
      await expect(r).toContainText(GAME_NAMES[i] as string);
      if (i !== 3) {
        await expect(r).toContainText(NOT_PLAYED);
        await expect(r.locator('dd')).toHaveCount(0);
      }
    }
    const r = row(page, 4);
    await expect(r).toContainText('じこベスト');
    const dts = (await r.locator('dt').allTextContents()).map((t) => t.trim());
    expect(dts.slice(0, 3)).toEqual(['とくてん', 'せいかくさ', 'はやさ']);
    const nums = await numbers(r);
    expect(nums['とくてん']).toBe('150');
    expect(nums['せいかくさ']).toBe('92%');
    expect(nums['はやさ']).toBe('4');
    expect(nums['ひづけ']).toBe('12/6');
    await expect(r).not.toContainText(NOT_PLAYED);
    await expect(medalOf(r)).toHaveAttribute('data-medal', 'gold');
    await expect(medalOf(r)).toContainText('きん');
    expect(await recentOf(r)).toEqual(['80', '150', '90', '140']);
    // 日付の見た目: 年・「月」「日」は出ない。
    expect(await r.innerText()).not.toMatch(/年|月|日|2026|2027/);
  });

  test('完了条件: 日付は端末のローカル時刻の M/D（0 うめなし、日本時間で日がかわるものも）', async ({ page }) => {
    await startTaro(page, {
      '1': {
        'game-1': stage([game(10, 100, 1, '2027-01-05T01:00:00.000Z')], 'gold'),
        'game-2': stage([game(10, 100, 1, '2026-12-05T16:00:00.000Z')], 'gold'),
        'game-3': stage([game(10, 100, 1, '2026-12-31T15:30:00.000Z')], 'gold'),
      },
    });
    await openRecords(page);
    expect((await numbers(row(page, 1)))['ひづけ']).toBe('1/5');
    expect((await numbers(row(page, 2)))['ひづけ']).toBe('12/6');
    expect((await numbers(row(page, 3)))['ひづけ']).toBe('1/1');
  });
});

test.describe('記録を消す', () => {
  const d = '2026-12-05T01:00:00.000Z';
  const records = () => ({
    '1': {
      'game-1': stage([game(100, 100, 3, d)], 'gold'),
      'game-5': stage([game(70, 85, 2, d)], 'bronze'),
      'lesson-1': stage([lessonRec(95, d)], 'silver'),
      'lesson-9': stage([lessonRec(100, d)], 'gold'),
    },
    '2': { 'game-1': stage([game(55, 90, 2, d)], 'silver'), 'lesson-2': stage([lessonRec(100, d)], 'gold') },
  });
  const clearButton = (page: Page) => page.getByRole('button', { name: 'きろくを けす' });
  const dialog = (page: Page) => page.getByRole('alertdialog');

  test('RECORD-17: 「けす」をえらぶと、すべてのステージが「まだ あそんでいないよ」になり、メダルの数が 0 になり、「きろく」の画面にもどる', async ({ page }) => {
    await seed(page, [taro, hanako], records());
    await enter(page, 'たろう');
    await openRecords(page);
    expect(await counts(page)).toEqual({ bronze: 1, silver: 1, gold: 2 });
    await clearButton(page).click();
    await expect(dialog(page)).toContainText('ほんとうに けす？');
    await dialog(page).getByRole('button', { name: 'けす' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(recordsHeading(page)).toBeVisible();
    for (const [which, count] of [['game', 7], ['lesson', 9]] as const) {
      await tab(page, which);
      for (let n = 1; n <= count; n++) {
        await expect(row(page, n)).toContainText(NOT_PLAYED);
        await expect(medalOf(row(page, n))).toHaveCount(0);
      }
    }
    expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 0 });
  });

  test('RECORD-18: 確認で「やめる」でも Esc でも、記録は何も変わらない', async ({ page }) => {
    await seed(page, [taro, hanako], records());
    await enter(page, 'たろう');
    await openRecords(page);
    const before = await text(page);
    const beforeCounts = await counts(page);
    for (const how of ['button', 'esc'] as const) {
      await clearButton(page).click();
      await expect(dialog(page)).toBeVisible();
      if (how === 'button') await dialog(page).getByRole('button', { name: 'やめる' }).click();
      else await page.keyboard.press('Escape');
      await expect(dialog(page)).toHaveCount(0);
      await expect(recordsHeading(page)).toBeVisible();
      expect(await text(page)).toBe(before);
      expect(await counts(page)).toEqual(beforeCounts);
    }
    await page.reload();
    await enter(page, 'たろう');
    await openRecords(page);
    expect(await counts(page)).toEqual(beforeCounts);
  });

  test('RECORD-19: たろうの記録をぜんぶ消しても、はなこの記録は変わらない', async ({ page }) => {
    await seed(page, [taro, hanako], records());
    await enter(page, 'はなこ');
    await openRecords(page);
    const hanakoGame = await text(page);
    await tab(page, 'lesson');
    const hanakoLesson = await text(page);
    await homeButton(page).click();
    await changeButton(page).click();
    await enter(page, 'たろう');
    await openRecords(page);
    await clearButton(page).click();
    await dialog(page).getByRole('button', { name: 'けす' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await homeButton(page).click();
    await changeButton(page).click();
    await enter(page, 'はなこ');
    await openRecords(page);
    expect(await text(page)).toBe(hanakoGame);
    await tab(page, 'lesson');
    expect(await text(page)).toBe(hanakoLesson);
  });

  test('完了条件: 記録が 1 つもなくても「きろくを けす」が出て、「けす」を選んでも表示は変わらず、「きろく」の画面にもどる', async ({ page }) => {
    await startTaro(page);
    await openRecords(page);
    await expect(clearButton(page)).toBeVisible();
    const before = await text(page);
    await clearButton(page).click();
    await dialog(page).getByRole('button', { name: 'けす' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(recordsHeading(page)).toBeVisible();
    expect(await text(page)).toBe(before);
  });

  test('RECORD-23: レッスンの記録をぜんぶ消すと、レッスンの一覧の「クリア」の印とメダルがなくなる', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 0);
    await resultToHome(page);
    await openLessons(page);
    await expect(lessonList(page).nth(0)).toContainText('クリア');
    await homeButton(page).click();
    await openRecords(page);
    await clearButton(page).click();
    await dialog(page).getByRole('button', { name: 'けす' }).click();
    await homeButton(page).click();
    await openLessons(page);
    await expect(page.getByText('クリア')).toHaveCount(0);
    await expect(page.locator('[data-medal]')).toHaveCount(0);
  });
});

test.describe('こわれた記録', () => {
  const broken = [
    ['JSON ではない', '{broken'],
    ['全体の形がちがう', '[1,2,3]'],
    ['遊ぶ人の記録の形がちがう', '{"1":"x"}'],
    ['ステージの記録の形がちがう', JSON.stringify({ '1': { 'game-1': {}, 'lesson-1': { recent: 'x', best: 1, medal: 'platinum' } } })],
    ['数字が文字', JSON.stringify({ '1': { 'game-1': { recent: [{ score: 'a', accuracy: 'b', speed: 'c', playedAt: 'd' }], best: {}, medal: 'gold' } } })],
  ] as const;

  for (const [label, raw] of broken) {
    test(`RECORD-21: ${label}状態で開いても、エラーの画面にならず、「まだ あそんでいないよ」と出て、そのまま遊べる`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await startTaro(page, raw);
      await expect(changeButton(page)).toBeVisible();
      await openRecords(page);
      for (let n = 1; n <= 7; n++) await expect(row(page, n)).toContainText(NOT_PLAYED);
      await tab(page, 'lesson');
      for (let n = 1; n <= 9; n++) await expect(row(page, n)).toContainText(NOT_PLAYED);
      expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 0 });
      await homeButton(page).click();
      await playFromHome(page, 1, 0);
      await expect(main(page)).toContainText('はじめての きろく');
      await resultToHome(page);
      await openRecords(page);
      await tab(page, 'lesson');
      expect((await numbers(row(page, 1)))['せいかくさ']).toBe('100%');
      expect(errors).toEqual([]);
    });
  }
});

test.describe('メダル', () => {
  const medalCases = [
    { id: 'RECORD-11', misses: 5, accuracy: '80%', medal: 'bronze', name: 'どう' },
    { id: 'RECORD-12', misses: 1, accuracy: '95%', medal: 'silver', name: 'ぎん' },
    { id: 'RECORD-13', misses: 0, accuracy: '100%', medal: 'gold', name: 'きん' },
  ] as const;

  for (const c of medalCases) {
    test(`${c.id}: 正確さ ${c.accuracy} で終えると、メダルは「${c.name}」（data-medal=${c.medal}）になる`, async ({ page }) => {
      await startTaro(page);
      await playFromHome(page, 1, c.misses);
      const resultMedal = main(page).locator('[data-medal]');
      await expect(resultMedal).toHaveAttribute('data-medal', c.medal);
      await expect(resultMedal).toContainText(c.name);
      await resultToHome(page);
      await openRecords(page);
      await tab(page, 'lesson');
      expect((await numbers(row(page, 1)))['せいかくさ']).toBe(c.accuracy);
      await expect(medalOf(row(page, 1))).toHaveAttribute('data-medal', c.medal);
      await expect(medalOf(row(page, 1))).toContainText(c.name);
      const n = await counts(page);
      expect(n).toEqual({ bronze: 0, silver: 0, gold: 0, [c.medal]: 1 });
    });
  }

  test('RECORD-14: 「きん」を持つステージを 90% 未満で終えても、メダルは「きん」のまま', async ({ page }) => {
    await startTaro(page);
    await playFromHome(page, 1, 0);
    await replay(page, 5); // 80%
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    await expect(medalOf(row(page, 1))).toHaveAttribute('data-medal', 'gold');
    expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 1 });
  });

  test('RECORD-15: メダルが初めてついた・上がったときは「あたらしい メダル」が出て、そうでなければ持っているメダルをそのまま出す', async ({ page }) => {
    await startTaro(page);
    const resultMedal = main(page).locator('[data-medal]');
    await playFromHome(page, 1, 5); // 初めて: どう
    expect(await text(page)).toContain('あたらしい メダル');
    await expect(resultMedal).toHaveAttribute('data-medal', 'bronze');
    await replay(page, 5); // 同じ: どう
    expect(await text(page)).not.toContain('あたらしい メダル');
    await expect(resultMedal).toHaveAttribute('data-medal', 'bronze');
    await replay(page, 1); // 上がった: ぎん
    expect(await text(page)).toContain('あたらしい メダル');
    await expect(resultMedal).toHaveAttribute('data-medal', 'silver');
    await expect(resultMedal).toContainText('ぎん');
    await replay(page, 5); // 下がった: ぎんのまま
    expect(await text(page)).not.toContain('あたらしい メダル');
    await expect(resultMedal).toHaveAttribute('data-medal', 'silver');
    await replay(page, 0); // 上がった: きん
    expect(await text(page)).toContain('あたらしい メダル');
    await expect(resultMedal).toHaveAttribute('data-medal', 'gold');
    await replay(page, 0); // 同じ: きん
    expect(await text(page)).not.toContain('あたらしい メダル');
    await expect(resultMedal).toHaveAttribute('data-medal', 'gold');
    await expect(resultMedal).toContainText('きん');
  });

  test('LESSON-34: メダルを持つレッスンの一覧の行にそのメダルが出て、まだ終わらせていないレッスンには出ない', async ({ page }) => {
    const d = '2026-12-05T01:00:00.000Z';
    await startTaro(page, { '1': { 'lesson-3': stage([lessonRec(80, d)], 'bronze'), 'lesson-5': stage([lessonRec(95, d)], 'silver') } });
    await playFromHome(page, 1, 0);
    await page.getByRole('button', { name: 'いちらんへ' }).click();
    await expect(lessonList(page)).toHaveCount(9);
    const expected: Record<number, string> = { 1: 'gold', 3: 'bronze', 5: 'silver' };
    for (let n = 1; n <= 9; n++) {
      const medal = lessonList(page).nth(n - 1).locator('[data-medal]');
      const want = expected[n];
      if (want) await expect(medal).toHaveAttribute('data-medal', want);
      else await expect(medal).toHaveCount(0);
    }
  });
});

test.describe('遊ぶ人ごとの記録', () => {
  const d = '2026-12-05T01:00:00.000Z';
  const taroRecords = { 'game-1': stage([game(100, 100, 3, d)], 'gold'), 'lesson-1': stage([lessonRec(95, d)], 'silver') };

  async function recordsText(page: Page, nickname: string): Promise<string> {
    await enter(page, nickname);
    await openRecords(page);
    const g = await text(page);
    await tab(page, 'lesson');
    const l = await text(page);
    await homeButton(page).click();
    await changeButton(page).click();
    return `${g}\n${l}`;
  }

  test('PLAYER-19/20: はなこで記録を残しても、たろうの記録ははなこの前と同じで、はなこの記録にたろうのものは入らない', async ({ page }) => {
    await seed(page, [taro, hanako], { '1': taroRecords });
    const taroBefore = await recordsText(page, 'たろう');
    await enter(page, 'はなこ');
    await openRecords(page);
    for (let n = 1; n <= 7; n++) await expect(row(page, n)).toContainText(NOT_PLAYED);
    expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 0 });
    await homeButton(page).click();
    await playFromHome(page, 2, 0);
    await resultToHome(page);
    await openRecords(page);
    await tab(page, 'lesson');
    await expect(row(page, 1)).toContainText(NOT_PLAYED);
    expect((await numbers(row(page, 2)))['せいかくさ']).toBe('100%');
    expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 1 });
    await homeButton(page).click();
    await changeButton(page).click();
    expect(await recordsText(page, 'たろう')).toBe(taroBefore);
    expect(taroBefore).toContain('95%');
  });

  test('PLAYER-21: ニックネームと目じるしを変えても、その人の記録は変える前と同じ', async ({ page }) => {
    await seed(page, [taro, hanako], { '1': taroRecords });
    const strip = (s: string) => s.replace(/たろう|タロー/g, '').replace(/\s+/g, ' ');
    const before = strip(await recordsText(page, 'たろう'));
    await page.getByRole('button', { name: 'たろう を かえる' }).click();
    await page.getByRole('textbox').fill('タロー');
    await page.getByRole('radio', { name: 'うさぎ' }).check();
    await page.getByRole('button', { name: 'けってい' }).click();
    await expect(choice(page, 'タロー')).toBeVisible();
    await enter(page, 'タロー');
    await expect(main(page).getByRole('img', { name: 'うさぎ' })).toBeVisible();
    await openRecords(page);
    await expect(main(page).getByText('タロー', { exact: true })).toBeVisible();
    await expect(main(page).getByRole('img', { name: 'うさぎ' })).toBeVisible();
    await homeButton(page).click();
    await changeButton(page).click();
    expect(strip(await recordsText(page, 'タロー'))).toBe(before);
  });

  test('PLAYER-25: 消す確認で「やめる」を選ぶと、遊ぶ人もその人の記録も残る', async ({ page }) => {
    await seed(page, [taro, hanako], { '1': taroRecords });
    const before = await recordsText(page, 'たろう');
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'やめる' }).click();
    await expect(choice(page, 'たろう')).toBeVisible();
    expect(await recordsText(page, 'たろう')).toBe(before);
  });

  test('PLAYER-26: 「たろう」を消すと、「はなこ」とその記録は変わらない', async ({ page }) => {
    await seed(page, [taro, hanako], { '1': taroRecords, '2': { 'lesson-4': stage([lessonRec(100, d)], 'gold') } });
    const hanakoBefore = await recordsText(page, 'はなこ');
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'けす' }).click();
    await expect(choice(page, 'たろう')).toHaveCount(0);
    expect(await recordsText(page, 'はなこ')).toBe(hanakoBefore);
  });

  test('PLAYER-27: 「たろう」を消して同じ名前でつくり直すと、消す前の記録は出ない', async ({ page }) => {
    await seed(page, [taro, hanako], { '1': taroRecords });
    await page.getByRole('button', { name: 'たろう を けす' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'けす' }).click();
    await page.getByRole('button', { name: 'あたらしくつくる' }).click();
    await page.getByRole('textbox').fill('たろう');
    await page.getByRole('button', { name: 'けってい' }).click();
    await expect(changeButton(page)).toBeVisible();
    await openRecords(page);
    for (let n = 1; n <= 7; n++) await expect(row(page, n)).toContainText(NOT_PLAYED);
    await tab(page, 'lesson');
    for (let n = 1; n <= 9; n++) await expect(row(page, n)).toContainText(NOT_PLAYED);
    expect(await counts(page)).toEqual({ bronze: 0, silver: 0, gold: 0 });
  });
});

test.describe('画面の行き来・大きさ', () => {
  test('RECORD-26/PLAYER-31: ホームの「きろく」で「きろく」の画面（仮の画面ではない）が出て、「ホームへ」でホーム画面にもどる', async ({ page }) => {
    await startTaro(page);
    await openRecords(page);
    await expect(page.getByText('じゅんびちゅう')).toHaveCount(0);
    await expect(row(page, 1)).toBeVisible();
    await homeButton(page).click();
    await expect(changeButton(page)).toBeVisible();
    await expect(recordsHeading(page)).toHaveCount(0);
  });

  test('PLAT-14: 横 1024 × 縦 600 で、横のスクロールが出ず、「ホームへ」「きろくを けす」が見えて、ステージの行のならびはその中で縦にスクロールする', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 });
    const d = '2026-12-05T01:00:00.000Z';
    const games: Record<string, StageRec> = {};
    for (let i = 1; i <= 7; i++) games[`game-${String(i)}`] = stage(lessonSeries(10, 90).map((r) => game(100 + r.accuracy, r.accuracy, 3, d)), 'gold');
    const lessons: Record<string, StageRec> = {};
    for (let i = 1; i <= 9; i++) lessons[`lesson-${String(i)}`] = stage(lessonSeries(10, 90), 'gold');
    await startTaro(page, { '1': { ...games, ...lessons } });
    await openRecords(page);
    for (const which of ['game', 'lesson'] as const) {
      await tab(page, which);
      const last = row(page, which === 'game' ? 7 : 9);
      await expect(last).toBeAttached();
      const noHorizontal = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(await noHorizontal()).toBe(true);
      await expect(homeButton(page)).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: 'きろくを けす' })).toBeInViewport({ ratio: 1 });
      // ステージの行のならびの入れもの（行を持つ list）が縦にスクロールする。
      const scroller = page.getByRole('list').filter({ has: row(page, 1) }).first();
      const info = await scroller.evaluate((el) => ({ overflowY: getComputedStyle(el).overflowY, scrollable: el.scrollHeight > el.clientHeight }));
      expect(['auto', 'scroll']).toContain(info.overflowY);
      expect(info.scrollable).toBe(true);
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      expect(await noHorizontal()).toBe(true);
      await expect(homeButton(page)).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: 'きろくを けす' })).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    }
  });
});
