import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKeyValueStore, openBrowserStore } from './kv';
import { FakeStorage } from './testing';

describe('RECORD-20: ブラウザの保存が使えないときは、メモリに切りかえて読み書きを続ける', () => {
  it('RECORD-20: setItem が例外を投げると isPersistent() が false になり、書いた値はそのまま読める', () => {
    const backend = new FakeStorage();
    backend.failWrites = true;
    const store = createKeyValueStore(backend);
    expect(store.isPersistent()).toBe(true);
    expect(() => {
      store.set('k', 'v');
    }).not.toThrow();
    expect(store.isPersistent()).toBe(false);
    expect(store.get('k')).toBe('v');
    expect(backend.items.has('k')).toBe(false);
  });

  it('RECORD-20: 切りかえたあとは、書き込みがもどっても backend には書かず、消したものは消えたまま読める', () => {
    const backend = new FakeStorage();
    backend.items.set('old', 'x');
    const store = createKeyValueStore(backend);
    backend.failWrites = true;
    store.set('a', '1');
    backend.failWrites = false;
    store.set('b', '2');
    store.remove('old');
    expect([store.get('a'), store.get('b'), store.get('old')]).toEqual(['1', '2', null]);
    expect([...backend.items.keys()]).toEqual(['old']);
    expect(store.isPersistent()).toBe(false);
  });

  it('RECORD-20: removeItem が例外を投げても、消したとして読める', () => {
    const backend = new FakeStorage();
    backend.items.set('k', 'v');
    backend.failWrites = true;
    const store = createKeyValueStore(backend);
    store.remove('k');
    expect(store.get('k')).toBeNull();
    expect(store.isPersistent()).toBe(false);
  });

  it('RECORD-20: getItem が例外を投げると、まだ書いていないキーは値なしとして読める', () => {
    const backend = new FakeStorage();
    backend.items.set('k', 'v');
    backend.failReads = true;
    expect(createKeyValueStore(backend).get('k')).toBeNull();
  });

  it('RECORD-20: backend がないときは、はじめからメモリに書く', () => {
    const store = createKeyValueStore(null);
    expect(store.isPersistent()).toBe(false);
    expect(store.get('k')).toBeNull();
    store.set('k', 'v');
    expect(store.get('k')).toBe('v');
  });
});

describe('保存が使えるとき（records.md「記録の保存」）', () => {
  it('書いた値は backend に残り、あとから開いた store でも読める', () => {
    const backend = new FakeStorage();
    createKeyValueStore(backend).set('k', 'v');
    const reopened = createKeyValueStore(backend);
    expect(reopened.get('k')).toBe('v');
    expect(reopened.isPersistent()).toBe(true);
    reopened.remove('k');
    expect(backend.items.has('k')).toBe(false);
  });
});

describe('openBrowserStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('localStorage にさわると例外になるときは、メモリに書く', () => {
    vi.stubGlobal('localStorage', undefined);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    const store = openBrowserStore();
    expect(store.isPersistent()).toBe(false);
    store.set('k', 'v');
    expect(store.get('k')).toBe('v');
  });

  it('localStorage があるときは、そこに書く', () => {
    const backend = new FakeStorage();
    vi.stubGlobal('localStorage', backend);
    openBrowserStore().set('k', 'v');
    expect(backend.items.get('k')).toBe('v');
  });
});
