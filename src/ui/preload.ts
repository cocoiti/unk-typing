// 絵を、ページを開いたときに読みこんでおく。
// 開いたあとで通信が切れても、あとで出す画面（結果の画面など）の絵が出る（PLAT-15）。読みこんだ絵は手ばなさないよう、ここで持つ。
const preloaded: HTMLImageElement[] = [];

/** srcs の絵を読みこみ始める。Image がない場所（単体テストなど）では何もしない。 */
export function preloadImages(srcs: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const src of srcs) {
    const image = new Image();
    image.src = src;
    preloaded.push(image);
  }
}
