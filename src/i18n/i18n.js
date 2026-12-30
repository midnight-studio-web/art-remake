// ============================================================================
//  ПЕРЕКЛЮЧАТЕЛЬ ЯЗЫКОВ (RU / UA / EN)
//  Выбор запоминается в браузере и передаётся между страницами через ?lang=xx
// ============================================================================
import ru from './lang-ru.js';
import uk from './lang-uk.js';
import en from './lang-en.js';

export const LANGS = { ru, uk, en };
export const ORDER = ['ru', 'uk', 'en'];

const STORAGE_KEY = 'artremake-lang';
let current = 'ru';
const listeners = new Set();

function detect() {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q && LANGS[q.toLowerCase()]) return q.toLowerCase();
  } catch (_) { /* ignore */ }
  try {
    const s = window.localStorage.getItem(STORAGE_KEY);
    if (s && LANGS[s]) return s;
  } catch (_) { /* localStorage может быть недоступен */ }
  const n = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase();
  if (n.startsWith('uk')) return 'uk';
  if (n.startsWith('ru') || n.startsWith('be')) return 'ru';
  return 'en';
}

export const getLang = () => current;
export const dict = () => LANGS[current];

/** t('about.h1') — значение по пути; если в языке нет — берём русский. {x} подставляется из vars. */
export function t(path, vars) {
  const walk = (obj) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  let v = walk(LANGS[current]);
  if (v == null) v = walk(LANGS.ru);
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return v;
}

export function onLangChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Внутренние ссылки на .html получают ?lang=xx — так язык не теряется даже при открытии файлов с диска. */
function rewriteLinks(root = document) {
  root.querySelectorAll('a[href]').forEach((a) => {
    if (!a.dataset.href0) a.dataset.href0 = a.getAttribute('href');
    const raw = a.dataset.href0;
    if (/^(?:[a-z]+:|#|\/\/)/i.test(raw)) return;
    if (!/(^|\/)[^/?#]*\.html?(?:[?#].*)?$/i.test(raw) && raw !== './' && raw !== '/') return;
    const [pathAndQuery, hash = ''] = raw.split('#');
    const [path] = pathAndQuery.split('?');
    a.setAttribute('href', `${path}?lang=${current}${hash ? '#' + hash : ''}`);
  });
}

/** Подставляет тексты во все элементы с data-i18n* и обновляет заголовок вкладки. */
export function applyStatic(root = document) {
  const d = LANGS[current];
  document.documentElement.lang = d.htmlLang;
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = t(el.dataset.i18n);
    if (v != null) el.textContent = v;
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, path] = pair.split(':').map((s) => s.trim());
      const v = t(path);
      if (attr && v != null) el.setAttribute(attr, v);
    });
  });
  const page = document.body.dataset.page;
  if (page) {
    const title = t(`${page}.title`);
    if (title) document.title = title;
    const desc = t(`${page}.description`);
    const meta = document.querySelector('meta[name="description"]');
    if (meta && desc) meta.setAttribute('content', desc);
  }
  document.querySelectorAll('.lang-btn').forEach((b) => {
    const on = b.dataset.lang === current;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  rewriteLinks();
}

export function setLang(code, { persist = true } = {}) {
  if (!LANGS[code] || code === current) return;
  current = code;
  if (persist) {
    try { window.localStorage.setItem(STORAGE_KEY, code); } catch (_) { /* ignore */ }
  }
  try {
    const u = new URL(window.location.href);
    u.searchParams.set('lang', code);
    window.history.replaceState(null, '', u);
  } catch (_) { /* file:// в некоторых браузерах */ }
  applyStatic();
  listeners.forEach((cb) => cb(code));
}

/** Вызывается один раз при старте страницы. */
export function initI18n() {
  current = detect();
  applyStatic();
  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.addEventListener('click', () => setLang(b.dataset.lang));
  });
  return current;
}

export { rewriteLinks };
