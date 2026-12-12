// 単体テストで使う、localStorage の代わり。
import type { StorageBackend } from './kv';

export class FakeStorage implements StorageBackend {
  readonly items = new Map<string, string>();
  /** true のあいだ、setItem と removeItem は例外を投げる（保存がいっぱい・禁止のとき）。 */
  failWrites = false;
  /** true のあいだ、getItem も例外を投げる。 */
  failReads = false;

  getItem(key: string): string | null {
    if (this.failReads) throw new Error('読めない');
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    if (this.failWrites) throw new Error('SecurityError');
    this.items.delete(key);
  }
}
