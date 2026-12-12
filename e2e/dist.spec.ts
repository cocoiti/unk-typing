import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  cspMetas,
  cspProblems,
  cssRefs,
  externalUrlsInScript,
  htmlRefs,
  isAllowedRef,
  trackerMarkers,
} from './lib/dist-checks';

// ブラウザを使わず、npm run build の出力（dist）を読む。
const distDir = fileURLToPath(new URL('../dist/', import.meta.url));

function distFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(relative(distDir, path).split(sep).join('/'));
    }
  };
  walk(distDir);
  return files;
}

const read = (file: string) => readFileSync(join(distDir, file), 'utf8');
const TEXT_FILE = /\.(html|css|js|mjs|svg|json|webmanifest|txt)$/i;

test.describe('PLAT-6: 公開されるファイルが公開元の外を読み込まない', () => {
  test('PLAT-6: HTML の src・href と CSS の url()・@import が公開元の /unk-typing/ の下だけを指す', () => {
    const files = distFiles();
    expect(files.filter((f) => f.endsWith('.html'))).not.toHaveLength(0);
    const bad: string[] = [];
    for (const file of files) {
      if (file.endsWith('.html')) {
        for (const ref of htmlRefs(read(file))) if (!isAllowedRef(ref, file, false)) bad.push(`${file}: ${ref}`);
      } else if (file.endsWith('.css')) {
        for (const ref of cssRefs(read(file))) if (!isAllowedRef(ref, file, true)) bad.push(`${file}: ${ref}`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('PLAT-6: JS に公開元の外を指す URL がない', () => {
    const scripts = distFiles().filter((f) => /\.m?js$/.test(f));
    expect(scripts).not.toHaveLength(0);
    const bad = scripts.flatMap((file) => externalUrlsInScript(read(file)).map((url) => `${file}: ${url}`));
    expect(bad).toEqual([]);
  });

  test('PLAT-6: 広告・アクセス解析のタグの行き先の文字列がない', () => {
    const bad = distFiles()
      .filter((f) => TEXT_FILE.test(f))
      .flatMap((file) => trackerMarkers(read(file)).map((marker) => `${file}: ${marker}`));
    expect(bad).toEqual([]);
  });

  test('PLAT-6: dist に音のファイルがない（効果音はブラウザの中で作る）', () => {
    expect(distFiles().filter((f) => /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba|mid|midi)$/i.test(f))).toEqual([]);
  });

  test('PLAT-6: 検査は公開元の外や /unk-typing/ の外を指す読み込みを見つける', () => {
    const html =
      '<script src="https://cdn.example/a.js"></script><link href="//fonts.example/x.css">' +
      '<img src="/other/a.png"><img src="/unk-typing/../a.png"><img src="/unk-typing%2F..%2Fa.png">' +
      '<img srcset="/unk-typing/a.png 1x, http://img.example/b.png 2x"><img src="data:image/png;base64,AA">' +
      '<img src=""><script src="/unk-typing/assets/ok.js"></script><link href="assets/ok.css">';
    const rejected = htmlRefs(html).filter((ref) => !isAllowedRef(ref, 'index.html', false));
    expect(rejected).toEqual([
      'https://cdn.example/a.js',
      '//fonts.example/x.css',
      '/other/a.png',
      '/unk-typing/../a.png',
      '/unk-typing%2F..%2Fa.png',
      'http://img.example/b.png',
      'data:image/png;base64,AA',
      '',
    ]);
    const css = '@import "https://fonts.example/a.css"; a{background:url(../../x.png)} b{background:url("data:image/svg+xml,AA")}';
    expect(cssRefs(css).filter((ref) => !isAllowedRef(ref, 'assets/a.css', true))).toEqual([
      '../../x.png',
      'https://fonts.example/a.css',
    ]);
    expect(externalUrlsInScript('a="http://www.w3.org/2000/svg";b=`https://cdn.example/x.js`')).toEqual([
      'https://cdn.example/x.js',
    ]);
    expect(trackerMarkers('<script src="https://www.googletagmanager.com/gtag/js"></script>')).toEqual([
      'googletagmanager',
    ]);
  });
});

test.describe('PLAT-17: 配られる HTML に CSP の meta がある', () => {
  test('PLAT-17: どの HTML にも CSP の meta が 1 つ、script より前にあり、Issue の指示がすべてそろい、行き先は公開元だけ', () => {
    const htmlFiles = distFiles().filter((f) => f.endsWith('.html'));
    expect(htmlFiles).toContain('index.html');
    for (const file of htmlFiles) {
      const { contents, firstMetaIndex, firstScriptIndex } = cspMetas(read(file));
      expect(contents, file).toHaveLength(1);
      if (firstScriptIndex >= 0) expect(firstMetaIndex, file).toBeLessThan(firstScriptIndex);
      expect(cspProblems(contents[0] ?? ''), file).toEqual([]);
    }
  });

  test('PLAT-17: 検査は指示の不足と公開元の外を許す行き先を見つける', () => {
    expect(
      cspProblems(
        "default-src 'none'; script-src 'self' https://cdn.example 'unsafe-inline'; style-src 'self'; " +
          "img-src 'self' data:; font-src 'self' data:; media-src 'self'; connect-src *; base-uri 'self'",
      ),
    ).toEqual([
      "connect-src に 'self' がない",
      'form-action がない',
      'script-src が https://cdn.example を許している',
      "script-src が 'unsafe-inline' を許している",
      'font-src が data: を許している',
      'connect-src が * を許している',
    ]);
    expect(cspProblems("default-src 'none'; img-src 'self'")).toContain('img-src に data: がない');
    const metaFirst = cspMetas('<meta http-equiv="content-security-policy" content="a &#39;self&#39;"><script></script>');
    expect(metaFirst.contents).toEqual(["a 'self'"]);
    expect(metaFirst.firstMetaIndex).toBeLessThan(metaFirst.firstScriptIndex);
    const scriptFirst = cspMetas('<script></script><meta http-equiv="Content-Security-Policy" content="x">');
    expect(scriptFirst.firstMetaIndex).toBeGreaterThan(scriptFirst.firstScriptIndex);
    expect(cspMetas('<script></script><meta name="x">').contents).toEqual([]);
  });
});
