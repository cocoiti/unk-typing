// dist（公開するファイル）を読んで調べるための関数。ブラウザを使わない。

/** GitHub Pages で配られるパス。 */
export const BASE_PATH = '/unk-typing/';

// 公開元の代わりに使う架空のオリジン。参照を解決して、同じオリジンか・BASE_PATH の下かを見るためだけに使う。
const ORIGIN = 'https://origin.invalid';

/** 広告・アクセス解析の行き先の文字列。 */
export const TRACKER_MARKERS = [
  'googletagmanager',
  'google-analytics',
  'googlesyndication',
  'googleadservices',
  'doubleclick',
  'adservice.google',
  'facebook.net',
  'connect.facebook',
  'analytics.tiktok',
  'clarity.ms',
  'hotjar',
  'segment.io',
  'segment.com',
  'mixpanel',
  'amplitude.com',
  'plausible.io',
  'matomo',
  'scorecardresearch',
  'adsbygoogle',
] as const;

/**
 * file（dist の中の相対パス）に書かれた参照 ref が、公開元の BASE_PATH の下を指すか。
 * data: は allowData のときだけ許す。
 */
export function isAllowedRef(ref: string, file: string, allowData: boolean): boolean {
  const trimmed = ref.trim();
  if (trimmed === '') return false;
  if (/^data:/i.test(trimmed)) return allowData;
  let url: URL;
  try {
    url = new URL(trimmed, new URL(file, ORIGIN + BASE_PATH));
  } catch {
    return false;
  }
  return url.origin === ORIGIN && url.pathname.startsWith(BASE_PATH);
}

/** HTML の要素の src・href・srcset・poster の値。 */
export function htmlRefs(html: string): string[] {
  const refs: string[] = [];
  for (const m of html.matchAll(/\s(src|href|poster|srcset)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const value = m[3] ?? m[4] ?? m[5] ?? '';
    if (m[1]?.toLowerCase() === 'srcset') {
      for (const part of value.split(',')) {
        const candidate = part.trim().split(/\s+/)[0];
        if (candidate) refs.push(candidate);
      }
    } else {
      refs.push(value);
    }
  }
  return refs;
}

/** CSS の url(...) と @import の行き先。 */
export function cssRefs(css: string): string[] {
  const refs: string[] = [];
  for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi)) {
    refs.push(m[1] ?? m[2] ?? m[3] ?? '');
  }
  for (const m of css.matchAll(/@import\s+(?:"([^"]*)"|'([^']*)')/gi)) {
    refs.push(m[1] ?? m[2] ?? '');
  }
  return refs;
}

/** JS の中の http(s) の URL のうち、名前空間（http://www.w3.org/）でないもの。 */
export function externalUrlsInScript(js: string): string[] {
  return [...js.matchAll(/https?:\/\/[^\s"'`)]+/gi)]
    .map((m) => m[0])
    .filter((url) => !url.startsWith('http://www.w3.org/'));
}

/** text に含まれる広告・解析の行き先の文字列。 */
export function trackerMarkers(text: string): string[] {
  const lower = text.toLowerCase();
  return TRACKER_MARKERS.filter((marker) => lower.includes(marker));
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  if (!m) return undefined;
  return decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
}

/** HTML の中の Content-Security-Policy の meta の content（あらわれた順）と、最初の meta・script の位置。 */
export function cspMetas(html: string): { contents: string[]; firstMetaIndex: number; firstScriptIndex: number } {
  const contents: string[] = [];
  let firstMetaIndex = -1;
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (attr(m[0], 'http-equiv')?.toLowerCase() !== 'content-security-policy') continue;
    if (firstMetaIndex < 0) firstMetaIndex = m.index;
    contents.push(attr(m[0], 'content') ?? '');
  }
  const script = /<script\b/i.exec(html);
  return { contents, firstMetaIndex, firstScriptIndex: script ? script.index : -1 };
}

/** CSP の文字列を、指示の名前（小文字）→ 値の並びにする。同じ指示が 2 度あれば、ブラウザと同じく最初を使う。 */
export function parseCsp(policy: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of policy.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (!name) continue;
    const key = name.toLowerCase();
    if (!directives.has(key)) directives.set(key, values);
  }
  return directives;
}

/** 公開元のためにあるべき CSP の指示（Issue #2 の指示）。 */
export const REQUIRED_CSP: Readonly<Record<string, readonly string[]>> = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'media-src': ["'self'"],
  'connect-src': ["'self'"],
  'base-uri': ["'self'"],
  'form-action': ["'none'"],
};

/** CSP の問題。空なら、Issue の指示がすべてあり、行き先が 'self'・'none'・img の data: のほかにない。 */
export function cspProblems(policy: string): string[] {
  const problems: string[] = [];
  const directives = parseCsp(policy);
  for (const [name, expected] of Object.entries(REQUIRED_CSP)) {
    const actual = directives.get(name);
    if (!actual) {
      problems.push(`${name} がない`);
      continue;
    }
    const missing = expected.filter((v) => !actual.includes(v));
    if (missing.length > 0) problems.push(`${name} に ${missing.join(' ')} がない`);
  }
  for (const [name, values] of directives) {
    for (const value of values) {
      const lower = value.toLowerCase();
      const allowed = lower === "'self'" || lower === "'none'" || (name === 'img-src' && lower === 'data:');
      if (!allowed) problems.push(`${name} が ${value} を許している`);
    }
    if (values.length === 0) problems.push(`${name} の値がない`);
  }
  return problems;
}
