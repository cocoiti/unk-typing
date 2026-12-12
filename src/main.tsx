import { render } from 'preact';
import { openBrowserStore } from './storage/kv';
import { App } from './ui/App';
import { applyColors } from './ui/colors';
import './ui/app.css';

const root = document.getElementById('app');
if (!root) {
  throw new Error('#app が見つからない');
}
// 色は colors.ts にだけ書き、CSS のカスタムプロパティとして入れる（app.css はそれを使う）。
applyColors(document.documentElement.style);
render(<App store={openBrowserStore()} />, root);
