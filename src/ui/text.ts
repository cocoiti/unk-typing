// 画面に出すことば。画面の文言はこのファイルに集める（docs/spec/presentation.md「画面のことば」）。
// SPEC で「」に入っていることばは、そのまま出す。
import type { Finger, LessonNumber } from '../data/lessons';
import type { MarkId } from '../domain/marks';
import type { NicknameError, PlayerError } from '../domain/players';

export const TEXT = {
  appName: 'unk-typing',
  cancel: 'やめる',
  backHome: 'ホームへ',
  marks: {
    cat: 'ねこ',
    rabbit: 'うさぎ',
    fish: 'さかな',
    apple: 'りんご',
    riceball: 'おにぎり',
    rocket: 'ロケット',
    car: 'くるま',
    chick: 'ひよこ',
  } satisfies Record<MarkId, string>,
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
  placeholder: {
    message: 'じゅんびちゅう',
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
    cannotSave: 'この たんまつでは きろくを のこせないよ',
    retry: 'もういちど',
    next: 'つぎへ',
    toList: 'いちらんへ',
  },
} as const;
