import { smoothstep } from './utils.js';
import { dict } from '../i18n/i18n.js';

const $ = (id) => document.getElementById(id);

// Каждое слово с большой буквы (учитывает кавычки и скобки)
const titleCase = (s) => s.replace(/(^|[\s«„“"(])(\p{Ll})/gu, (m, p, c) => p + c.toUpperCase());

/**
 * Слой интерфейса поверх 3D: фото-вход, заставка, названия залов, текст в арках, панель картины, финал.
 * getContent() отдаёт тексты на текущем языке; после смены языка вызовите refresh().
 */
export function createHud({ getContent }) {
  let C = getContent();

  const el = {
    entrance: $('entrance'),
    entStage: $('entStage'),
    leafL: $('entLeafL'),
    leafR: $('entLeafR'),
    entScrim: $('entScrim'),
    hero: $('hero'),
    roomTitle: $('roomTitle'),
    rtTag: $('rtTag'),
    rtH1: $('rtH1'),
    rtSub: $('rtSub'),
    hall: $('hall'),
    hallKicker: $('hallKicker'),
    hallText: $('hallText'),
    panel: $('panel'),
    pCount: $('pCount'),
    pRoom: $('pRoom'),
    pTitle: $('pTitle'),
    pHook: $('pHook'),
    pDesc: $('pDesc'),
    pMore: $('pMore'),
    outro: $('outro'),
    dots: $('dots'),
    hint: $('hint'),
  };

  const cache = {};
  const setOpacity = (name, node, v, extra = '') => {
    const val = Math.round(v * 100) / 100;
    if (cache[name] === val + extra) return;
    cache[name] = val + extra;
    node.style.opacity = val;
    node.style.visibility = val < 0.01 ? 'hidden' : 'visible';
    node.style.pointerEvents = val > 0.6 ? '' : 'none';
  };

  let shownArt = -2;
  let shownRoomTitle = -1;
  let shownHall = -1;
  let lastArt = -1;
  let dotNodes = [];

  function buildDots() {
    const hall = dict().ui.hall;
    el.dots.setAttribute('aria-label', dict().ui.roomsAria);
    el.dots.innerHTML = C.rooms
      .map((r, i) => `<button class="dot" data-room="${i}" aria-label="${hall} ${r.numeral}: ${r.name}"><span>${r.numeral}</span></button>`)
      .join('');
    dotNodes = [...el.dots.querySelectorAll('.dot')];
  }

  // «Читать полностью» на телефонах
  const moreLabel = () => (el.panel.classList.contains('expanded') ? dict().ui.less : dict().ui.more);
  el.pMore?.addEventListener('click', () => {
    el.panel.classList.toggle('expanded');
    el.pMore.textContent = moreLabel();
    fitPanel();
  });

  /** Если текст не помещается в панель — уменьшаем шрифт (на планшетах и узких экранах). */
  function fitPanel() {
    const p = el.panel;
    p.style.setProperty('--fs', '1');
    if (p.classList.contains('expanded')) return;
    let fs = 1;
    while (p.scrollHeight > p.clientHeight + 1 && fs > 0.56) {
      fs -= 0.04;
      p.style.setProperty('--fs', fs.toFixed(2));
    }
  }

  function fillPanel(i) {
    const a = C.all[i];
    if (!a) return;
    shownArt = i;
    el.pCount.textContent = `${String(i + 1).padStart(2, '0')} / ${String(C.all.length).padStart(2, '0')}`;
    el.pRoom.textContent = `${dict().ui.hall} ${a.roomNumeral} · ${a.roomName.toUpperCase()}`;
    el.pTitle.textContent = a.title;
    el.pHook.textContent = a.hook;
    el.pDesc.textContent = a.description;
    el.panel.classList.remove('expanded');
    if (el.pMore) el.pMore.textContent = dict().ui.more;
    fitPanel();
  }

  let resizeT;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(fitPanel, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (shownArt >= 0) fitPanel(); });

  /** Применить текущий язык: заново читаем тексты, пересобираем точки, перезаполняем открытые блоки. */
  function refresh() {
    C = getContent();
    shownArt = -2;
    shownRoomTitle = -1;
    shownHall = -1;
    Object.keys(cache).forEach((k) => delete cache[k]);
    buildDots();
    if (lastArt >= 0) fillPanel(lastArt);
  }
  buildDots();

  function update(s) {
    // ---- фото-вход
    const e = s.ent;
    const vis = 1 - smoothstep(0.86, 1, e);
    if (vis < 0.005) {
      if (cache.entVis !== 0) { cache.entVis = 0; el.entrance.style.visibility = 'hidden'; }
    } else {
      cache.entVis = 1;
      el.entrance.style.visibility = 'visible';
      el.entrance.style.opacity = vis.toFixed(3);
      // «въезд» в дверной проём: масштаб растёт экспоненциально вокруг центра дверей
      el.entStage.style.transform = `scale(${Math.pow(7, e).toFixed(4)})`;
      const ang = 108 * smoothstep(0, 1, s.open);
      const dim = (1 - 0.45 * s.open).toFixed(3);
      el.leafL.style.transform = `rotateY(${ang.toFixed(2)}deg)`;
      el.leafR.style.transform = `rotateY(${(-ang).toFixed(2)}deg)`;
      el.leafL.style.filter = el.leafR.style.filter = `brightness(${dim})`;
      el.entScrim.style.opacity = Math.min(1, s.hero * 1.2).toFixed(3);
    }

    // ---- заставка
    setOpacity('hero', el.hero, smoothstep(0.45, 1, s.hero));
    el.hero.style.transform = `translateY(${(1 - s.hero) * -30}px)`;

    // ---- название зала
    const room = Math.round(s.room);
    if (room !== shownRoomTitle && s.roomTitle > 0.02) {
      shownRoomTitle = room;
      const t = C.rooms[room].title;
      el.rtTag.textContent = t.tag;
      el.rtH1.textContent = titleCase(t.h1);
      el.rtSub.textContent = t.sub;
      el.rtSub.style.display = t.sub ? '' : 'none';
    }
    setOpacity('rt', el.roomTitle, smoothstep(0.35, 1, s.roomTitle));
    el.roomTitle.style.transform = `translate(-50%, calc(-50% + ${(1 - s.roomTitle) * 24}px))`;

    // ---- текст в арочном переходе
    const hi = Math.round(s.hallIdx);
    if (hi !== shownHall && s.hall > 0.02) {
      shownHall = hi;
      el.hallKicker.textContent = C.halls[hi].kicker;
      el.hallText.textContent = titleCase(C.halls[hi].text);
    }
    setOpacity('hall', el.hall, smoothstep(0.3, 0.9, s.hall));
    el.hall.style.letterSpacing = `${0.02 + (1 - s.hall) * 0.12}em`;

    // ---- панель картины
    if (s.art >= 0) lastArt = s.art;
    if (s.art >= 0 && s.art !== shownArt && s.panel > 0.02) fillPanel(s.art);
    const p = smoothstep(0.55, 1, s.panel);
    const side = s.side === 'left' ? 'right' : 'left'; // картина слева → текст справа
    el.panel.dataset.side = side;
    setOpacity('panel', el.panel, p, side);
    const dx = (1 - p) * 40 * (side === 'right' ? 1 : -1);
    el.panel.style.setProperty('--dx', `${dx}px`);

    // ---- финал
    setOpacity('outro', el.outro, smoothstep(0.5, 1, s.outro));

    // ---- подсказка «листайте» только в самом начале
    setOpacity('hint', el.hint, s.hero > 0.95 ? 1 : 0);

    // ---- активная точка (в фото-входе и вестибюле — ни одна)
    const activeRoom = s.ent < 1 || s.z > DIM_ROOM_Z_LIMIT ? -1 : room;
    dotNodes.forEach((d, i) => d.classList.toggle('active', i === activeRoom));
  }

  return { update, refresh, get dotNodes() { return dotNodes; } };
}

const DIM_ROOM_Z_LIMIT = 8;
