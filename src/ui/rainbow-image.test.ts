// にじいろの うんちの絵のファイルの決まり（docs/spec/presentation.md「結果の画面のごほうび」、Issue #26 の決めておくこと）:
// 透明の背景（アルファつき）の WebP で、長い辺は 384px まで、大きさは 40KB まで。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const RAINBOW = fileURLToPath(new URL('../assets/reward/rainbow.webp', import.meta.url));
const MAX_SIDE = 384;
const MAX_BYTES = 40 * 1024;

interface WebpInfo {
  readonly width: number;
  readonly height: number;
  readonly alpha: boolean;
}

/** 拡張の形（VP8X）の WebP の、絵の大きさとアルファの有無を読む。形がちがうときは例外を投げる。 */
function readWebp(bytes: Uint8Array): WebpInfo {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length < 30 || ascii(0, 4) !== 'RIFF' || ascii(8, 12) !== 'WEBP' || ascii(12, 16) !== 'VP8X') {
    throw new Error('VP8X の WebP でない');
  }
  const u24 = (at: number) => (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16);
  return { width: u24(24) + 1, height: u24(27) + 1, alpha: ((bytes[20] ?? 0) & 0x10) !== 0 };
}

describe('にじいろの うんちの絵のファイル', () => {
  const bytes = new Uint8Array(readFileSync(RAINBOW));

  it('アルファつきの WebP で、長い辺が 384px まで、40KB まで', () => {
    const { width, height, alpha } = readWebp(bytes);
    expect(alpha).toBe(true);
    expect(Math.max(width, height)).toBeLessThanOrEqual(MAX_SIDE);
    expect(Math.min(width, height)).toBeGreaterThan(0);
    expect(bytes.length).toBeLessThanOrEqual(MAX_BYTES);
  });

  it('読み方は、WebP でないファイルや、アルファのない WebP を見分ける', () => {
    expect(() => readWebp(new TextEncoder().encode('<svg></svg>'))).toThrow();
    const noAlpha = bytes.slice(0, 30);
    noAlpha[20] = 0;
    expect(readWebp(noAlpha).alpha).toBe(false);
    expect(readWebp(noAlpha).width).toBe(readWebp(bytes).width);
  });
});
