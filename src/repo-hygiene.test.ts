import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files', '-z'], { cwd: repoRoot, encoding: 'utf8' })
    .split('\0')
    .filter((path) => path !== '');
}

/** リポジトリに入れてはいけない場所のファイルか（.env で始まるファイル・node_modules/・dist/）。 */
function isForbiddenPath(path: string): boolean {
  const segments = path.split('/');
  const name = segments[segments.length - 1] ?? '';
  return name.startsWith('.env') || segments.includes('node_modules') || segments[0] === 'dist';
}

// このファイル自身に当たらないよう、パターンは分けた文字列から組み立てる。
const SECRET_PATTERNS: readonly RegExp[] = [
  new RegExp(['gh', 'p_'].join('') + '[A-Za-z0-9]{36}'),
  new RegExp(['github', '_pat_'].join('') + '[A-Za-z0-9_]{20,}'),
  new RegExp(['AK', 'IA'].join('') + '[0-9A-Z]{16}'),
  new RegExp(['-----BEGIN ', '[A-Z ]*', 'PRIVATE KEY-----'].join('')),
  new RegExp(['xo', 'x[baprs]-'].join('') + '[0-9A-Za-z-]{10,}'),
];

/** text の中の秘密の形の文字列。 */
function secretsIn(text: string): string[] {
  return SECRET_PATTERNS.flatMap((pattern) => {
    const m = pattern.exec(text);
    return m ? [m[0]] : [];
  });
}

// package-lock.json はハッシュの偶然の一致をさけるため、文字列の検査から外す。
const SKIP_CONTENT = new Set(['package-lock.json']);

describe('PLAT-10: 追跡されているファイルに秘密や入れてはいけないものがない', () => {
  it('PLAT-10: .env で始まるファイル・node_modules/・dist/ が追跡されていない', () => {
    const files = trackedFiles();
    expect(files).toContain('README.md');
    expect(files.filter(isForbiddenPath)).toEqual([]);
  });

  it('PLAT-10: API キー・トークン・秘密鍵の形の文字列がない', () => {
    const found = trackedFiles()
      .filter((path) => !SKIP_CONTENT.has(path) && existsSync(join(repoRoot, path)))
      .flatMap((path) => secretsIn(readFileSync(join(repoRoot, path), 'utf8')).map(() => path));
    expect(found).toEqual([]);
  });

  it('PLAT-10: 検査は入れてはいけない場所のファイルを見つける', () => {
    expect(
      ['.env', '.env.local', 'app/.env.production', 'node_modules/x/index.js', 'a/node_modules/b', 'dist/index.html'].filter(
        (path) => !isForbiddenPath(path),
      ),
    ).toEqual([]);
    expect(['src/env.ts', 'docs/environment.md', 'src/distance.ts', 'src/dist/x.ts', 'README.md'].filter(isForbiddenPath)).toEqual(
      [],
    );
  });

  it('PLAT-10: 検査は秘密の形の文字列を見つける', () => {
    const samples = [
      ['gh', 'p_', 'a'.repeat(36)].join(''),
      ['github', '_pat_', 'A1'.repeat(15)].join(''),
      ['AK', 'IA', 'ABCDEFGHIJ234567'].join(''),
      ['-----BEGIN ', 'RSA ', 'PRIVATE KEY-----'].join(''),
      ['-----BEGIN ', 'PRIVATE KEY-----'].join(''),
      ['xo', 'xb-', '1234567890-abc'].join(''),
    ];
    for (const sample of samples) expect(secretsIn(`token = "${sample}"`), sample).toHaveLength(1);
    expect(secretsIn('ghp_short AKIAlower github_pat_ xoxz-1234567890')).toEqual([]);
  });
});
