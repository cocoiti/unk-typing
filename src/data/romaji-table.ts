// ローマ字の打ち方の表（docs/spec/romaji-input.md「複数の打ち方」）。
// どの並びも、先頭がガイドに出す打ち方（訓令式）。

/** 表にないひらがなの、訓令式の 1 通りの打ち方（五十音・濁音・半濁音。「ゐ」「ゑ」「ゔ」はお題に使えないので入れない）。 */
const KUNREI: Readonly<Record<string, string>> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'si', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'ti', つ: 'tu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'hu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'zi', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'di', づ: 'du', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
};

/** 1 つのひらがなで、訓令式のほかにも打ち方があるもの（SPEC の表）。 */
const SINGLE_ALTERNATIVES: Readonly<Record<string, readonly string[]>> = {
  し: ['si', 'shi', 'ci'],
  ち: ['ti', 'chi'],
  つ: ['tu', 'tsu'],
  ふ: ['hu', 'fu'],
  じ: ['zi', 'ji'],
  か: ['ka', 'ca'],
  く: ['ku', 'cu', 'qu'],
  こ: ['ko', 'co'],
  せ: ['se', 'ce'],
};

/** 小さい字を単独で打つ打ち方（「っ」をのぞく）。 */
const SMALL: Readonly<Record<string, readonly string[]>> = {
  ぁ: ['la', 'xa'],
  ぃ: ['li', 'xi'],
  ぇ: ['le', 'xe'],
  ぉ: ['lo', 'xo'],
  ゃ: ['lya', 'xya'],
  ゅ: ['lyu', 'xyu'],
  ょ: ['lyo', 'xyo'],
};

/** 1 つのひらがな（と「ー」）の打ち方。「っ」「ん」は次の字で変わるので入れない。 */
export const SINGLE_ROMAJI: Readonly<Record<string, readonly string[]>> = {
  ...Object.fromEntries(Object.entries(KUNREI).map(([kana, romaji]) => [kana, [romaji]])),
  ...SINGLE_ALTERNATIVES,
  ...SMALL,
  ー: ['-'],
};

/** 拗音を作れるひらがなと、子音 + y + 母音 の子音の部分。 */
const YOON_HEADS: Readonly<Record<string, string>> = {
  き: 'k', し: 's', ち: 't', に: 'n', ひ: 'h', み: 'm', り: 'r', ぎ: 'g', じ: 'z', ぢ: 'd', び: 'b', ぴ: 'p',
};

/** 拗音で、子音 + y + 母音 のほかにも打ち方があるもの（SPEC の表）。 */
const YOON_ALTERNATIVES: Readonly<Record<string, readonly string[]>> = {
  しゃ: ['sya', 'sha'], しゅ: ['syu', 'shu'], しょ: ['syo', 'sho'],
  ちゃ: ['tya', 'cha', 'cya'], ちゅ: ['tyu', 'chu', 'cyu'], ちょ: ['tyo', 'cho', 'cyo'],
  じゃ: ['zya', 'ja', 'jya'], じゅ: ['zyu', 'ju', 'jyu'], じょ: ['zyo', 'jo', 'jyo'],
};

const YOON_VOWELS: Readonly<Record<string, string>> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };

/** 小さい字をふくむ 2 文字のまとまり（拗音と「ふぁ」「ふぃ」「ふぇ」「ふぉ」）の打ち方。 */
export const PAIR_ROMAJI: Readonly<Record<string, readonly string[]>> = {
  ...Object.fromEntries(
    Object.entries(YOON_HEADS).flatMap(([head, consonant]) =>
      Object.entries(YOON_VOWELS).map(([small, vowel]) => [head + small, [`${consonant}y${vowel}`]]),
    ),
  ),
  ...YOON_ALTERNATIVES,
  ふぁ: ['fa'],
  ふぃ: ['fi'],
  ふぇ: ['fe'],
  ふぉ: ['fo'],
};

/** 「っ」だけを打つ打ち方。 */
export const SOKUON_ROMAJI: readonly string[] = ['ltu', 'xtu', 'ltsu', 'xtsu'];

/** 「ん」をいつでも打てる打ち方。 */
export const HATSUON_ROMAJI: readonly string[] = ['nn', 'xn'];

/** 次がこれらのとき「ん」を n 1 つで打てない（あ行・な行・や行・「ん」）。 */
export const HATSUON_NEEDS_NN_BEFORE: ReadonlySet<string> = new Set(Array.from('あいうえおなにぬねのやゆよん'));

/** 次がこれらのとき「っ」を子音を重ねて打てない（「ー」「っ」「ん」。あ行・な行は打ち方の頭の字で見分ける）。 */
export const SOKUON_NO_DOUBLE_BEFORE: ReadonlySet<string> = new Set(Array.from('ーっん'));
