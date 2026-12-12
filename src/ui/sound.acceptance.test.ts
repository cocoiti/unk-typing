// 受け入れテスト: docs/spec/presentation.md の LOOK-19（音を作る関数に止めない発振がない）と、効果音の作り・音が作れないときの扱い。
// 公開された関数（scheduleSound・createSoundPlayer）に、記録用の Web Audio の代わりを渡して確かめる。画面を使う条件は e2e/sound.spec.ts にある。
import { describe, expect, it } from 'vitest';
import { createSoundPlayer, scheduleSound, type SoundKind, type SoundProbe } from './sound';

const KINDS: SoundKind[] = ['correct', 'miss', 'finish', 'reward'];
const START_AT = 10;

type Call = { method: string; args: unknown[] };

/** AudioParam の代わり。呼ばれた関数と引数、代入された value をすべて記録する。 */
function recordingParam(calls: Call[]): unknown {
  let value = 0;
  return new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'value') return value;
        return (...args: unknown[]) => {
          calls.push({ method: String(prop), args });
          return undefined;
        };
      },
      set(_t, prop, v) {
        if (prop === 'value') {
          value = Number(v);
          calls.push({ method: 'set value', args: [v] });
        }
        return true;
      },
    },
  );
}

interface NodeRecord {
  kind: 'oscillator' | 'gain';
  props: Record<string, unknown>;
  calls: Call[];
  paramCalls: Call[];
}

/** 記録用の Web Audio。OscillatorNode と GainNode 以外を作ろうとしたら others に残す。 */
function recordingContext() {
  const nodes: NodeRecord[] = [];
  const others: string[] = [];
  const node = (kind: NodeRecord['kind']): unknown => {
    const rec: NodeRecord = { kind, props: {}, calls: [], paramCalls: [] };
    nodes.push(rec);
    const param = recordingParam(rec.paramCalls);
    return new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === 'frequency' || prop === 'gain' || prop === 'detune') return param;
          if (prop in rec.props) return rec.props[String(prop)];
          return (...args: unknown[]) => {
            rec.calls.push({ method: String(prop), args });
            return undefined;
          };
        },
        set(_t, prop, v) {
          rec.props[String(prop)] = v;
          return true;
        },
      },
    );
  };
  const ctx = new Proxy(
    { currentTime: START_AT, destination: {}, state: 'running' },
    {
      get(target, prop) {
        if (prop in target) return (target as Record<string | symbol, unknown>)[prop];
        const name = String(prop);
        if (name === 'createOscillator') return () => node('oscillator');
        if (name === 'createGain') return () => node('gain');
        if (name === 'resume') return () => Promise.resolve();
        if (name.startsWith('create')) return () => (others.push(name), node('gain'));
        return () => undefined;
      },
    },
  );
  return { ctx: ctx as unknown as AudioContext, nodes, others };
}

function numbers(values: unknown[]): number[] {
  return values.flat().filter((v): v is number => typeof v === 'number');
}

function describeKind(kind: SoundKind) {
  const { ctx, nodes, others } = recordingContext();
  scheduleSound(ctx, kind);
  const oscillators = nodes.filter((n) => n.kind === 'oscillator');
  const gains = nodes.filter((n) => n.kind === 'gain');
  const starts = oscillators.map((o) => o.calls.find((c) => c.method === 'start'));
  const stops = oscillators.map((o) => o.calls.find((c) => c.method === 'stop'));
  const startTimes = starts.map((s) => (typeof s?.args[0] === 'number' ? s.args[0] : START_AT));
  const stopTimes = stops.map((s) => s?.args[0]);
  // gain の値: gain.value の代入と、AudioParam の関数の「値」の引数（時刻の引数は除く）。
  const gainValues = gains.flatMap((g) =>
    g.paramCalls.flatMap((c) => {
      if (c.method === 'set value') return numbers(c.args);
      if (c.method === 'setValueCurveAtTime') return numbers([c.args[0]]);
      if (c.method === 'setTargetAtTime') return numbers([c.args[0]]);
      return numbers([c.args[0]]);
    }),
  );
  return { oscillators, gains, others, starts, stops, startTimes, stopTimes, gainValues };
}

describe('効果音の作り（presentation.md「音」・LOOK-19）', () => {
  for (const kind of KINDS) {
    describe(kind, () => {
      it('OscillatorNode と GainNode だけで作り、発振器が 1 つ以上ある', () => {
        const d = describeKind(kind);
        expect(d.others).toEqual([]);
        expect(d.oscillators.length).toBeGreaterThan(0);
        expect(d.gains.length).toBeGreaterThan(0);
      });

      it('どの発振器にも始める時刻と、有限の終わりの時刻がある（LOOK-19: 止めない発振がない）', () => {
        const d = describeKind(kind);
        for (const s of d.starts) expect(s).toBeDefined();
        for (const t of d.stopTimes) {
          expect(typeof t).toBe('number');
          expect(Number.isFinite(t as number)).toBe(true);
        }
        d.stopTimes.forEach((t, i) => {
          expect(t as number).toBeGreaterThan(d.startTimes[i] as number);
        });
      });

      it('長さは 0.5 秒以内（reward は 1 秒以内）', () => {
        const d = describeKind(kind);
        const longest = Math.max(...d.stopTimes.map((t) => (t as number) - START_AT));
        expect(longest).toBeLessThanOrEqual(kind === 'reward' ? 1 : 0.5);
        expect(longest).toBeGreaterThan(0);
      });

      it('gain は 0.2 以下', () => {
        const d = describeKind(kind);
        expect(d.gainValues.length).toBeGreaterThan(0);
        for (const v of d.gainValues) expect(v).toBeLessThanOrEqual(0.2);
      });
    });
  }

  it('miss はサイン波で約 0.15 秒', () => {
    const d = describeKind('miss');
    for (const o of d.oscillators) expect(o.props.type).toBe('sine');
    const length = Math.max(...d.stopTimes.map((t) => (t as number) - START_AT));
    expect(length).toBeGreaterThanOrEqual(0.1);
    expect(length).toBeLessThanOrEqual(0.2);
  });

  it('miss は correct とはちがう音（周波数か波形がちがう）', () => {
    const sig = (kind: SoundKind) => {
      const d = describeKind(kind);
      return JSON.stringify(d.oscillators.map((o) => [o.props.type, o.paramCalls.map((c) => c.args)]));
    };
    expect(sig('miss')).not.toBe(sig('correct'));
  });
});

describe('音が作れない・鳴らせないとき', () => {
  function probe(): SoundProbe {
    return { soundLog: [], audioCreated: false };
  }

  it('AudioContext が作れなくても例外は外に出ず、「あり」なら soundLog には足される', () => {
    const p = probe();
    const player = createSoundPlayer(() => {
      throw new Error('no audio');
    }, p);
    expect(() => {
      player.play('correct');
      player.play('miss');
    }).not.toThrow();
    expect(p.soundLog).toEqual(['correct', 'miss']);
  });

  it('鳴らすときに例外が出ても外に出ず、続けて鳴らせる', () => {
    const p = probe();
    const broken = new Proxy(
      {},
      {
        get() {
          return () => {
            throw new Error('boom');
          };
        },
      },
    ) as unknown as AudioContext;
    const player = createSoundPlayer(() => broken, p);
    expect(() => {
      player.play('finish');
      player.play('reward');
    }).not.toThrow();
    expect(p.soundLog).toEqual(['finish', 'reward']);
  });

  it('「なし」のあいだは soundLog に足されず、「あり」にもどすと足される', () => {
    const p = probe();
    const player = createSoundPlayer(() => recordingContext().ctx, p);
    player.setEnabled(false);
    player.play('correct');
    expect(p.soundLog).toEqual([]);
    player.setEnabled(true);
    player.play('correct');
    expect(p.soundLog).toEqual(['correct']);
  });

  it('作るだけでは AudioContext を作らない（最初に鳴らすときに作る）', () => {
    const p = probe();
    let created = 0;
    const player = createSoundPlayer(() => {
      created++;
      return recordingContext().ctx;
    }, p);
    expect(created).toBe(0);
    expect(p.audioCreated).toBe(false);
    player.play('correct');
    player.play('miss');
    expect(created).toBe(1);
    expect(p.audioCreated).toBe(true);
  });
});
