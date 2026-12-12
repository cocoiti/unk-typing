// ブラウザの保存（localStorage）の読み書き。localStorage に触るのはこのフォルダ（src/storage/）だけ。
// 保存が使えないとき（docs/spec/records.md「保存できないとき」）は、ページを開いているあいだだけのメモリに切りかえる。

/** Storage のうち、使うところ。 */
export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  /** 書いたものがページを閉じたあとも残るか。一度でも書けなかったら false のまま。 */
  isPersistent(): boolean;
}

/**
 * backend に読み書きする。backend がない、または書き込みが例外を投げたら、そのあとはメモリに書く。
 * メモリに書いたキーはメモリから読み、まだ書いていないキーは backend から読む（読めなければ null）。
 */
export function createKeyValueStore(backend: StorageBackend | null): KeyValueStore {
  let persistent = backend !== null;
  /** メモリに書いたもの。null は消したことを表す。 */
  const memory = new Map<string, string | null>();

  function write(key: string, value: string | null): void {
    if (persistent && backend) {
      try {
        if (value === null) backend.removeItem(key);
        else backend.setItem(key, value);
        return;
      } catch {
        persistent = false;
      }
    }
    memory.set(key, value);
  }

  return {
    get(key) {
      if (memory.has(key)) return memory.get(key) ?? null;
      if (!backend) return null;
      try {
        return backend.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      write(key, value);
    },
    remove(key) {
      write(key, null);
    },
    isPersistent() {
      return persistent;
    },
  };
}

/** このブラウザの localStorage を使う保存。localStorage にさわるだけで例外になるブラウザでは、はじめからメモリに書く。 */
export function openBrowserStore(): KeyValueStore {
  let backend: StorageBackend | null = null;
  try {
    backend = (globalThis as { localStorage?: StorageBackend }).localStorage ?? null;
  } catch {
    backend = null;
  }
  const store = createKeyValueStore(backend);
  // 起動時に書きこみと削除を試し、書けなければここでメモリに切りかえる。
  store.set(PROBE_KEY, '1');
  store.remove(PROBE_KEY);
  return store;
}

export const PROBE_KEY = 'unk-typing:v1:probe';
