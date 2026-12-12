// 音のスイッチの保存（docs/spec/records.md）。スイッチの画面は src/ui/SoundSwitch.tsx。読めない・保存できないときは on。
import type { KeyValueStore } from './kv';

export const SOUND_KEY = 'unk-typing:v1:sound';
export type SoundSetting = 'on' | 'off';

export function loadSound(store: KeyValueStore): SoundSetting {
  return store.get(SOUND_KEY) === '"off"' ? 'off' : 'on';
}

export function saveSound(store: KeyValueStore, value: SoundSetting): void {
  store.set(SOUND_KEY, JSON.stringify(value));
}
