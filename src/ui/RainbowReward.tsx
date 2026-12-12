// よい結果のときに結果の画面に出す、にじいろの うんち（docs/spec/presentation.md「結果の画面のごほうび」）。
// 絵はこのプロダクトのために画像生成で作ったオリジナルの絵（src/assets/reward/）。動きは app.css（とびはねて出る。動きを減らす設定では止める）。
import rainbow from '../assets/reward/rainbow.webp';
import { preloadImages } from './preload';
import { TEXT } from './text';

// 結果の画面で初めて出すので、ページを開いたときに読みこんでおく（PLAT-15）。
preloadImages([rainbow]);

export function RainbowReward() {
  return (
    <div class="rainbow-reward" data-testid="rainbow-reward">
      <img class="rainbow-image" src={rainbow} alt={TEXT.result.rainbowAlt} width={149} height={128} />
      <p class="rainbow-text">{TEXT.result.rainbow}</p>
    </div>
  );
}
