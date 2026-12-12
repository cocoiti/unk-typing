// 画面に出すことば。画面の文言はこのファイルに集める（docs/spec/presentation.md「画面のことば」）。
// SPEC で「」に入っていることばは、そのまま出す。
import type { Finger, LessonNumber } from '../data/lessons';
import type { MarkId } from '../domain/marks';
import type { NicknameError, PlayerError } from '../domain/players';
import type { PressResult } from '../domain/romaji';
import type { Medal } from '../domain/records';

export const TEXT = {
  appName: 'unk-typing',
  cancel: 'やめる',
  backHome: 'ホームへ',
  marks: {
    cat: 'ねこ',
    bread: 'パン',
    train: 'でんしゃ',
    fish: 'さかな',
    apple: 'りんご',
    airplane: 'ひこうき',
    bear: 'くま',
    riceball: 'おにぎり',
  } satisfies Record<MarkId, string>,
  // 打ったときの記号の読み上げ。まちがいでも、しかることばにしない。
  feedback: {
    correct: 'あってる',
    miss: 'おしい',
  } satisfies Record<PressResult, string>,
  // 音のスイッチ（presentation.md「音」）。今の状態をそのまま読める字にする。
  sound: {
    on: 'おと あり',
    off: 'おと なし',
  },
  // タッチだけで操作する端末の、最初の画面の案内（platform.md「対応する端末と入力」）。
  platform: {
    connectKeyboard: 'キーボードを つないで あそんでね',
  },
  form: {
    createTitle: 'あそぶ ひとを つくろう',
    editTitle: 'ニックネームと めじるしを かえる',
    guide: 'ほんとうの なまえじゃなくて、ニックネームを いれてね',
    nickname: 'ニックネーム（8もじまで）',
    mark: 'めじるし',
    submit: 'けってい',
  },
  playerErrors: {
    empty: 'ニックネームを いれてね',
    tooLong: 'ニックネームは 8もじまでだよ',
    duplicate: 'おなじ ニックネームの ひとが もう いるよ',
    full: 'あそぶ ひとは 6にんまでだよ',
    notFound: 'その ひとは もう いないよ',
  } satisfies Record<NicknameError | PlayerError, string>,
  select: {
    title: 'だれが あそぶ？',
    create: 'あたらしくつくる',
    edit: 'かえる',
    remove: 'けす',
    editLabel: (nickname: string) => `${nickname} を かえる`,
    removeLabel: (nickname: string) => `${nickname} を けす`,
  },
  remove: {
    question: (nickname: string) => `「${nickname}」を けす？`,
    warning: 'きろくも いっしょに きえて、もう もとに もどせないよ',
    confirm: 'けす',
  },
  home: {
    lessons: 'きほんの れんしゅう',
    games: 'ことばの ゲーム',
    records: 'きろく',
    switchPlayer: 'あそぶ ひとを かえる',
  },
  game: {
    title: 'ことばの ゲーム',
    prompt: 'うつ ことば',
    guide: 'ローマじの うちかた',
  },
  lessons: {
    title: 'きほんの れんしゅう',
    // lessons.md「レッスンの一覧」の内容を、ひらがなに開いたもの。
    names: {
      1: 'ホームポジション（ひとさしゆび）',
      2: 'ホームの だん（ひだりて）',
      3: 'ホームの だん（みぎて）',
      4: 'ホームの だん（まとめ）',
      5: 'うえの だん（ひだりて）',
      6: 'うえの だん（みぎて）',
      7: 'したの だん（ひだりて）',
      8: 'したの だん（みぎて）',
      9: 'えいじ ぜんぶ',
    } satisfies Record<LessonNumber, string>,
    cleared: 'クリア',
  },
  lesson: {
    homePosition: 'ホームポジションに ゆびを おいてね',
    pressSpace: 'スペースキーで はじめる',
    prompt: 'おだいの キー',
    progress: 'なんもんめ',
    misses: 'ミス',
    space: 'スペース',
    keyboard: 'キーボード',
    hands: 'て',
    homeKeys: (keys: string) => `ホームポジションは ${keys}`,
    target: (key: string) => `おだいは ${key}`,
    wrong: (key: string) => `まちがいは ${key}`,
    fingers: {
      leftPinky: 'ひだりての こゆび',
      leftRing: 'ひだりての くすりゆび',
      leftMiddle: 'ひだりての なかゆび',
      leftIndex: 'ひだりての ひとさしゆび',
      rightIndex: 'みぎての ひとさしゆび',
      rightMiddle: 'みぎての なかゆび',
      rightRing: 'みぎての くすりゆび',
      rightPinky: 'みぎての こゆび',
    } satisfies Record<Finger, string>,
  },
  result: {
    title: 'おわり！',
    typed: 'うった キー',
    misses: 'ミス',
    accuracy: 'せいかくさ',
    score: 'とくてん',
    speed: 'はやさ',
    cannotSave: 'この たんまつでは きろくを のこせないよ',
    retry: 'もういちど',
    next: 'つぎへ',
    toList: 'いちらんへ',
    firstRecord: 'はじめての きろく',
    bestUpdated: 'じこベスト こうしん',
    previous: 'まえの かいと くらべると',
    up: 'アップ',
    newMedal: 'あたらしい メダル',
    medal: 'メダル',
    /** よい結果のときに出す、にじいろの うんちの ことば（docs/spec/presentation.md「結果の画面のごほうび」）。 */
    rainbow: 'にじいろ うんち でた！',
    /** にじいろの うんちの絵の代わりの文。 */
    rainbowAlt: 'にじいろの うんち',
  },
  medals: {
    bronze: 'どう',
    silver: 'ぎん',
    gold: 'きん',
  } satisfies Record<Medal, string>,
  records: {
    title: 'きろく',
    games: 'ことばの ゲーム',
    lessons: 'きほんの れんしゅう',
    score: 'とくてん',
    accuracy: 'せいかくさ',
    speed: 'はやさ',
    best: 'じこベスト',
    day: 'ひづけ',
    recent: 'さいきんの 10かい',
    notPlayed: 'まだ あそんでいないよ',
    clear: 'きろくを けす',
    clearQuestion: 'ほんとうに けす？',
    clearWarning: 'いまの あそぶ ひとの きろくと メダルが ぜんぶ きえるよ',
    clearConfirm: 'けす',
  },
} as const;
