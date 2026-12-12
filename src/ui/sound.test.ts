// 効果音の作り（docs/spec/presentation.md「音」、LOOK-19）。本物の音の代わりに、呼ばれたことを残す Web Audio の代わりを渡して確かめる。
// どの場面でどの効果音が鳴るか（LOOK-10〜18）は E2E が確かめる。
import { describe, expect, it } from 'vitest';
import { createSoundPlayer, scheduleSound, SOUND_LOG_LIMIT, type SoundKind, type SoundProbe } from './sound';

interface RecordedOscillator {
  type: string;
  frequencies: number[];
  connectedTo: unknown;
  started: number | null;
  stopped: number | null;
}

interface RecordedGain {
  values: number[];
  connectedTo: unknown;
}

/** 呼ばれたことを残す AudioContext の代わり。OscillatorNode と GainNode のほかを作ろうとすると例外になる。 */
function recordingContext(currentTime = 10, state: AudioContextState = 'running') {
  const oscillators: RecordedOscillator[] = [];
  const gains: RecordedGain[] = [];
  const destination = { name: 'destination' };
  const ctx = {
    currentTime,
    state,
    destination,
    resumed: 0,
    resume() {
      ctx.resumed += 1;
      return Promise.resolve();
    },
    createOscillator() {
      const o: RecordedOscillator = { type: 'sine', frequencies: [], connectedTo: null, started: null, stopped: null };
      oscillators.push(o);
      return {
        set type(value: string) {
          o.type = value;
        },
        frequency: {
          setValueAtTime(value: number) {
            o.frequencies.push(value);
          },
        },
        connect(target: unknown) {
          o.connectedTo = target;
        },
        start(at: number) {
          o.started = at;
        },
        stop(at: number) {
          o.stopped = at;
        },
      };
    },
    createGain() {
      const g: RecordedGain = { values: [], connectedTo: null };
      gains.push(g);
      const record = (value: number) => {
        g.values.push(value);
      };
      const node = {
        gain: { setValueAtTime: record, linearRampToValueAtTime: record, exponentialRampToValueAtTime: record },
        connect(target: unknown) {
          g.connectedTo = target;
        },
      };
      return node;
    },
  };
  return { ctx, audio: ctx as unknown as AudioContext, oscillators, gains, destination };
}

const KINDS: readonly SoundKind[] = ['correct', 'miss', 'finish', 'reward'];
const newProbe = (): SoundProbe => ({ soundLog: [], audioCreated: false });

describe('効果音の作り', () => {
  for (const kind of KINDS) {
    it(`LOOK-19: ${kind} は OscillatorNode と GainNode だけで作り、どの音も終わりの時刻がある`, () => {
      const { audio, oscillators, gains, destination } = recordingContext();
      scheduleSound(audio, kind);
      expect(oscillators.length).toBeGreaterThan(0);
      expect(gains).toHaveLength(oscillators.length);
      oscillators.forEach((o, i) => {
        expect(o.started).not.toBeNull();
        expect(o.stopped).not.toBeNull();
        expect(o.connectedTo).not.toBeNull();
        expect(gains[i]?.connectedTo).toBe(destination);
      });
    });

    it(`${kind} の長さは ${kind === 'reward' ? '1' : '0.5'} 秒以内で、大きさは 0.2 以下`, () => {
      const { audio, oscillators, gains } = recordingContext(10);
      scheduleSound(audio, kind);
      const limit = kind === 'reward' ? 1 : 0.5;
      for (const o of oscillators) {
        expect(o.started ?? -1).toBeGreaterThanOrEqual(10);
        expect((o.stopped ?? Infinity) - 10).toBeLessThanOrEqual(limit);
        expect(o.stopped ?? -1).toBeGreaterThan(o.started ?? Infinity);
      }
      for (const g of gains) {
        expect(Math.max(...g.values)).toBeLessThanOrEqual(0.2);
        expect(Math.max(...g.values)).toBeGreaterThan(0);
      }
    });
  }

  it('miss はサイン波で、約 0.15 秒', () => {
    const { audio, oscillators } = recordingContext(0);
    scheduleSound(audio, 'miss');
    expect(oscillators.map((o) => o.type)).toEqual(['sine']);
    const [o] = oscillators;
    expect((o?.stopped ?? 0) - (o?.started ?? 0)).toBeCloseTo(0.15, 5);
  });

  it('miss は correct とちがう音', () => {
    const correct = recordingContext();
    const miss = recordingContext();
    scheduleSound(correct.audio, 'correct');
    scheduleSound(miss.audio, 'miss');
    expect(miss.oscillators.map((o) => [o.type, o.frequencies])).not.toEqual(correct.oscillators.map((o) => [o.type, o.frequencies]));
  });
});

describe('効果音を鳴らすもの', () => {
  it('鳴らすまで AudioContext を作らない。最初に鳴らすときに 1 回だけ作る', () => {
    const probe = newProbe();
    let created = 0;
    const { audio, oscillators } = recordingContext();
    const player = createSoundPlayer(() => {
      created += 1;
      return audio;
    }, probe);
    expect(created).toBe(0);
    expect(probe.audioCreated).toBe(false);
    player.play('correct');
    player.play('miss');
    expect(created).toBe(1);
    expect(probe.audioCreated).toBe(true);
    expect(probe.soundLog).toEqual(['correct', 'miss']);
    expect(oscillators).toHaveLength(2);
  });

  it('スイッチが「なし」なら鳴らさず、soundLog にも足さず、AudioContext も作らない', () => {
    const probe = newProbe();
    let created = 0;
    const player = createSoundPlayer(() => {
      created += 1;
      return recordingContext().audio;
    }, probe);
    player.setEnabled(false);
    player.play('correct');
    expect(probe.soundLog).toEqual([]);
    expect(created).toBe(0);
    player.setEnabled(true);
    player.play('finish');
    expect(probe.soundLog).toEqual(['finish']);
  });

  it('AudioContext が作れないときは音なしで続け、作り直さず、soundLog には足す', () => {
    const probe = newProbe();
    let tried = 0;
    const player = createSoundPlayer(() => {
      tried += 1;
      throw new Error('no audio');
    }, probe);
    expect(() => {
      player.play('correct');
      player.play('reward');
    }).not.toThrow();
    expect(tried).toBe(1);
    expect(probe.audioCreated).toBe(false);
    expect(probe.soundLog).toEqual(['correct', 'reward']);
  });

  it('鳴らすときに例外が出ても外に出さず、soundLog には足す', () => {
    const probe = newProbe();
    const broken = {
      currentTime: 0,
      state: 'running',
      createOscillator() {
        throw new Error('cannot play');
      },
    } as unknown as AudioContext;
    const player = createSoundPlayer(() => broken, probe);
    expect(() => {
      player.play('miss');
    }).not.toThrow();
    expect(probe.soundLog).toEqual(['miss']);
  });

  it('止まった状態の AudioContext は動かしてから鳴らす。動かせなくても例外を出さない', async () => {
    const suspended = recordingContext(0, 'suspended');
    const player = createSoundPlayer(() => suspended.audio, newProbe());
    player.play('correct');
    expect(suspended.ctx.resumed).toBe(1);
    expect(suspended.oscillators).toHaveLength(1);

    const rejecting = recordingContext(0, 'suspended');
    rejecting.ctx.resume = () => Promise.reject(new Error('not allowed'));
    const other = createSoundPlayer(() => rejecting.audio, newProbe());
    expect(() => {
      other.play('correct');
    }).not.toThrow();
    // 拒否された Promise が「処理されていない」にならないことを、次のマイクロタスクまで待って確かめる。
    await Promise.resolve();
  });

  it(`soundLog は ${String(SOUND_LOG_LIMIT)} 個をこえたら古いものから捨てる`, () => {
    const probe = newProbe();
    const player = createSoundPlayer(() => recordingContext().audio, probe);
    for (let i = 0; i < SOUND_LOG_LIMIT; i++) player.play('correct');
    player.play('miss');
    expect(probe.soundLog).toHaveLength(SOUND_LOG_LIMIT);
    expect(probe.soundLog[SOUND_LOG_LIMIT - 1]).toBe('miss');
  });
});
