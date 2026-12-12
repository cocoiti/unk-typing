// 効果音（docs/spec/presentation.md「音」）。音はこのファイルの playSound(kind) からだけ鳴らす。
// 録音した音のファイルは使わず、Web Audio の OscillatorNode と GainNode でブラウザの中で作る。どの音も終わりの時刻を決めて止める。
// AudioContext は最初に音を鳴らすとき（遊ぶ人がキーを打ったあと）に 1 つだけ作る。作れない・鳴らせないときは音なしで続ける。
// どの種類の効果音を鳴らそうとしたかを window.__unkTyping.soundLog に残す（docs/spec/README.md「テストの決まり」）。
// ここに入れるのは効果音の種類の名前と、AudioContext を作ったかどうかだけ。遊ぶ人の情報は入れない。

export type SoundKind = 'correct' | 'miss' | 'finish' | 'reward';

/** 1 つの音。start は鳴らしはじめてからの秒、duration は長さ（秒）、gain は音の大きさのいちばん上（0〜1）。 */
export interface Tone {
  readonly type: OscillatorType;
  readonly frequency: number;
  readonly start: number;
  readonly duration: number;
  readonly gain: number;
}

/**
 * 効果音ごとの音。どれも 0.5 秒以内（ごほうびは 1 秒以内）で、大きさは 0.2 以下。
 * まちがいは、おどろかせないよう、低めのサイン波を短く小さく鳴らす。
 * ごほうびは終わりの音（finish）と重ならないよう、少し遅れて始める。
 */
export const SOUND_TONES: Readonly<Record<SoundKind, readonly Tone[]>> = {
  correct: [{ type: 'triangle', frequency: 880, start: 0, duration: 0.08, gain: 0.12 }],
  miss: [{ type: 'sine', frequency: 247, start: 0, duration: 0.15, gain: 0.12 }],
  finish: [
    { type: 'triangle', frequency: 523.25, start: 0, duration: 0.12, gain: 0.15 },
    { type: 'triangle', frequency: 659.25, start: 0.12, duration: 0.12, gain: 0.15 },
    { type: 'triangle', frequency: 783.99, start: 0.24, duration: 0.2, gain: 0.15 },
  ],
  reward: [
    { type: 'triangle', frequency: 783.99, start: 0.45, duration: 0.1, gain: 0.15 },
    { type: 'triangle', frequency: 1046.5, start: 0.55, duration: 0.1, gain: 0.15 },
    { type: 'triangle', frequency: 1318.51, start: 0.65, duration: 0.1, gain: 0.15 },
    { type: 'triangle', frequency: 1567.98, start: 0.75, duration: 0.2, gain: 0.15 },
  ],
};

/** 音の立ち上がりの時間（秒）。ぷつっという音が出ないよう、0 から少しずつ大きくする。 */
const ATTACK = 0.01;
/** 指数で小さくするときの行き先（0 にはできない）。 */
const SILENT = 0.0001;

/** kind の効果音を、ctx の今の時刻から鳴らす予約をする。OscillatorNode と GainNode だけを使う。 */
export function scheduleSound(ctx: BaseAudioContext, kind: SoundKind): void {
  const now = ctx.currentTime;
  for (const tone of SOUND_TONES[kind]) {
    const begin = now + tone.start;
    const end = begin + tone.duration;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.frequency, begin);
    gain.gain.setValueAtTime(0, begin);
    gain.gain.linearRampToValueAtTime(tone.gain, begin + ATTACK);
    gain.gain.exponentialRampToValueAtTime(SILENT, end);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(begin);
    oscillator.stop(end);
  }
}

/** テストから見る記録。window.__unkTyping に置く。 */
export interface SoundProbe {
  /** 鳴らそうとした効果音の種類（古い順）。SOUND_LOG_LIMIT 個をこえたら古いものから捨てる。 */
  readonly soundLog: SoundKind[];
  /** AudioContext を作ったか。 */
  audioCreated: boolean;
}

/** soundLog に残す数の上限。ページを開いたまま長く遊んでも、記録が増えつづけないようにする。 */
export const SOUND_LOG_LIMIT = 1000;

export interface SoundPlayer {
  play(kind: SoundKind): void;
  /** 音のスイッチ。false のあいだは鳴らさず、soundLog にも足さない。 */
  setEnabled(enabled: boolean): void;
}

/**
 * 効果音を鳴らすもの。createContext は最初に鳴らすときに 1 回だけ呼ぶ。
 * createContext が例外を投げたら、そのあとは作り直さず、音なしで続ける（soundLog には足す）。
 * 鳴らすときの例外も外に出さない。
 */
export function createSoundPlayer(createContext: () => AudioContext, probe: SoundProbe): SoundPlayer {
  let enabled = true;
  let context: AudioContext | null = null;
  let unavailable = false;

  function contextOrNull(): AudioContext | null {
    if (context || unavailable) return context;
    try {
      context = createContext();
      probe.audioCreated = true;
    } catch {
      unavailable = true;
    }
    return context;
  }

  return {
    play(kind) {
      if (!enabled) return;
      probe.soundLog.push(kind);
      if (probe.soundLog.length > SOUND_LOG_LIMIT) probe.soundLog.splice(0, probe.soundLog.length - SOUND_LOG_LIMIT);
      const ctx = contextOrNull();
      if (!ctx) return;
      try {
        // ブラウザが止めた状態で作ったときは動かす。動かせなくても音なしで続ける。
        if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
        scheduleSound(ctx, kind);
      } catch {
        // 鳴らせなくても、遊ぶのは続けられる。画面にエラーを出さない。
      }
    },
    setEnabled(value) {
      enabled = value;
    },
  };
}

declare global {
  interface Window {
    __unkTyping?: SoundProbe;
  }
}

const probe: SoundProbe = { soundLog: [], audioCreated: false };
if (typeof window !== 'undefined') window.__unkTyping = probe;

const player = createSoundPlayer(() => new AudioContext(), probe);

/** kind の効果音を鳴らす。音のスイッチが「なし」なら何もしない。音はこの関数からだけ鳴らす。 */
export function playSound(kind: SoundKind): void {
  player.play(kind);
}

/** 音のスイッチの状態を、鳴らすかどうかに入れる。 */
export function setSoundEnabled(enabled: boolean): void {
  player.setEnabled(enabled);
}
