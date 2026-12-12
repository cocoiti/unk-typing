import { describe, expect, it } from 'vitest';
import { createKeyValueStore } from './kv';
import { loadSound, saveSound, SOUND_KEY } from './sound';
import { FakeStorage } from './testing';

describe('音のスイッチの保存', () => {
  it('何もなければ on', () => {
    expect(loadSound(createKeyValueStore(new FakeStorage()))).toBe('on');
  });
  it('off を保存して読める', () => {
    const store = createKeyValueStore(new FakeStorage());
    saveSound(store, 'off');
    expect(loadSound(store)).toBe('off');
  });
  it('こわれた値は on', () => {
    const b = new FakeStorage();
    b.items.set(SOUND_KEY, '{x');
    expect(loadSound(createKeyValueStore(b))).toBe('on');
  });
  it('保存できなくてもメモリで続けられる', () => {
    const b = new FakeStorage();
    b.failWrites = true;
    const store = createKeyValueStore(b);
    saveSound(store, 'off');
    expect(loadSound(store)).toBe('off');
  });
});
