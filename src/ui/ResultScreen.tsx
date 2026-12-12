// 結果の画面の共通の部品（docs/spec/lessons.md「レッスンの終わり」、docs/spec/records.md「伸びの表示」「保存できないとき」）。
// きほんの練習もゲームも使う。出す数字（items）と選べる操作（actions）は使う側が決める。
// 前回との差・じこベスト・メダルなどの記録の表示は children に入れる（ResultRecord）。
// よい結果（scene が good）のときは、記録の表示の横に、にじいろの うんちを出す（docs/spec/presentation.md「結果の画面のごほうび」）。
import type { ComponentChildren } from 'preact';
import type { LineScene } from '../data/lines';
import { Guide } from './Guide';
import { RainbowReward } from './RainbowReward';
import { TEXT } from './text';

export interface ResultItem {
  readonly label: string;
  readonly value: string;
}

export interface ResultAction {
  readonly label: string;
  readonly onSelect: () => void;
}

interface Props {
  readonly heading: string;
  /** 案内役のせりふの場面（よい結果は good、よくない結果は bad。resultScene で決める）。 */
  readonly scene: Extract<LineScene, 'good' | 'bad'>;
  /** 今回の結果の数字（例: うった キー 20）。 */
  readonly items: readonly ResultItem[];
  /** false なら「この たんまつでは きろくを のこせないよ」を出す。 */
  readonly saved: boolean;
  /** 選べる操作。先頭を目立たせる。打ち終わりのキーで押してしまわないよう、どれも選択の位置にはしない。 */
  readonly actions: readonly ResultAction[];
  readonly children?: ComponentChildren;
}

export function ResultScreen({ heading, scene, items, saved, actions, children }: Props) {
  return (
    <section class="screen result">
      <h2>{heading}</h2>
      <div class="result-top">
        <Guide scene={scene} />
        <dl class="result-items">
          {items.map(({ label, value }) => (
            <div key={label} class="result-item">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div class="result-middle">
        {children}
        {scene === 'good' && <RainbowReward />}
      </div>
      {!saved && (
        <p class="notice" role="status">
          {TEXT.result.cannotSave}
        </p>
      )}
      <div class="actions">
        {actions.map(({ label, onSelect }, index) => (
          <button key={label} type="button" class={index === 0 ? 'primary' : undefined} onClick={onSelect}>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
