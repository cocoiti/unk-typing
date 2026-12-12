// 画面に出すことば。画面の文言はこのファイルに集める（docs/spec/presentation.md「画面のことば」）。
// SPEC で「」に入っていることばは、そのまま出す。
import type { MarkId } from '../domain/marks';
import type { NicknameError, PlayerError } from '../domain/players';

export const TEXT = {
  appName: 'unk-typing',
  cancel: 'やめる',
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
    backHome: 'ホームへ',
  },
} as const;
