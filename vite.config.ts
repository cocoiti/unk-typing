import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

// PLAT-17: 公開元以外からの読み込みと、公開元以外への通信をブラウザに止めさせる。
// img の data: は Vite が小さい SVG を埋め込むために許す。
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "media-src 'self'",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

// CSP の meta は本番ビルドにだけ入れる。開発サーバーは style の差しこみと HMR を使うので入れない。
function contentSecurityPolicy(): Plugin {
  return {
    name: 'unk-typing:content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  base: '/unk-typing/',
  // GitHub Pages と同じく、ないファイルには index.html でなく 404 を返す（PLAT-2 の読み込みの失敗が E2E で見える）。
  appType: 'mpa',
  plugins: [contentSecurityPolicy()],
  build: {
    outDir: 'dist',
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    env: { TZ: 'Asia/Tokyo' },
  },
});
