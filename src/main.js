import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { CONFIG } from './config.js';
import { ROOMS, getContent } from './data/gallery.js';
import { loadTextures } from './gallery/utils.js';
import { createWorld } from './gallery/world.js';
import { buildTimeline, sampleTimeline } from './gallery/timeline.js';
import { createHud } from './gallery/hud.js';
import { initI18n, onLangChange, dict, applyStatic } from './i18n/i18n.js';
import './styles/main.css';

gsap.registerPlugin(ScrollTrigger);

const DEG = Math.PI / 180;
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------ язык + тексты заставки/финала
initI18n();

function renderGalleryText() {
  const c = getContent();
  $('heroTag').textContent = c.hero.tag;
  $('heroTitle').textContent = c.hero.title;
  $('heroText').textContent = c.hero.text;
  $('enter').textContent = `[ ${c.hero.cta} ]`;
  $('outroTitle').textContent = c.outro.title;
  $('outroText').textContent = c.outro.text;
  $('outroLinks').innerHTML =
    `<a class="gild" href="about.html">${c.outro.manifesto}</a>` +
    `<a class="gild" href="contacts.html">${c.outro.contacts}</a>` +
    `<button class="gild ghost" id="restart" type="button">${c.outro.restart}</button>`;
  applyStatic($('outroLinks')); // дописывает ?lang= к ссылкам
}
renderGalleryText();

function fail(msg) {
  const l = $('loader');
  l.classList.add('error');
  l.querySelector('.loader-text').textContent = msg;
}

async function start() {
  const ui = () => dict().ui;

  // ---- WebGL доступен?
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    fail(ui().errors.webgl);
    return;
  }
  const cfg = JSON.parse(JSON.stringify(CONFIG));
  cfg.spot.color = CONFIG.spot.color;
  const mobile = window.matchMedia('(max-width: 900px)').matches || window.matchMedia('(pointer: coarse)').matches;
  const quality = { reflections: cfg.reflections && !mobile && !params.has('lowfx') };

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : cfg.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = cfg.exposure;

  // ---- шрифт для надписей (Canvas) должен успеть загрузиться
  try {
    await Promise.race([document.fonts.load('600 100px Cinzel'), new Promise((r) => setTimeout(r, 2000))]);
  } catch (_) { /* не критично */ }

  // ---- загрузка текстур/картин
  const manifest = {
    frameRect: 'frames/frame-rect.png',
    frameOval: 'frames/frame-oval.png',
    wallHall: 'textures/hall-wall.jpg',
    hallPaper: 'textures/hall-paper.jpg',
  };
  ROOMS.forEach((room, k) => {
    manifest[`wall${k}`] = room.wall;
    room.artworks.forEach((a, i) => { manifest[`art${k}_${i}`] = a.image; });
  });
  const bar = $('loaderBar');
  let textures;
  try {
    textures = await loadTextures(manifest, (p) => { bar.style.transform = `scaleX(${p})`; }, renderer.capabilities.getMaxAnisotropy());
  } catch (e) {
    console.error(e);
    fail(ui().errors.textures);
    return;
  }

  // ---- мир
  let world;
  try {
    world = createWorld({ renderer, textures, rooms: ROOMS, cfg, quality });
  } catch (e) {
    console.error(e);
    fail(ui().errors.scene + (e && e.message ? e.message : e));
    return;
  }

  const camera = new THREE.PerspectiveCamera(cfg.fovRoom, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.rotation.order = 'YXZ';

  const hud = createHud({ getContent });
  onLangChange(() => { renderGalleryText(); hud.refresh(); });

  // ---------------------------------------------------------- рельсы камеры + скролл
  let timeline = null;
  let state = { t: 0 };
  let tween = null;
  const scroller = $('scroller');

  function scrollTop(mark) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return (mark / timeline.total) * max;
  }

  function setupScroll(keepProgress) {
    const vh = window.innerHeight;
    const aspect = window.innerWidth / vh;
    const prevProgress = timeline ? state.t / timeline.total : 0;
    timeline = buildTimeline({ rooms: ROOMS, paintings: world.paintings, aspect, cfg });
    scroller.style.height = `${timeline.total * vh * cfg.scrollScale + vh}px`;
    if (tween) { tween.scrollTrigger?.kill(); tween.kill(); }
    state = { t: 0 }; // t = прогресс прокрутки * total (его ведёт ScrollTrigger)
    tween = gsap.to(state, {
      t: timeline.total,
      ease: 'none',
      scrollTrigger: { trigger: scroller, start: 'top top', end: 'bottom bottom', scrub: cfg.scrub },
    });
    ScrollTrigger.refresh();
    if (keepProgress) {
      // после смены размера окна остаёмся на том же месте экскурсии
      const max = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, prevProgress * max);
    }
  }
  setupScroll(false);

  // ---- кнопки навигации (делегирование: тексты меняются при смене языка)
  const goEnter = () => window.scrollTo({ top: scrollTop(timeline.marks.enter), behavior: 'smooth' });
  $('enter').addEventListener('click', goEnter);
  $('outroLinks').addEventListener('click', (e) => {
    if (e.target.closest('#restart')) window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('dots').addEventListener('click', (e) => {
    const d = e.target.closest('.dot');
    if (d) window.scrollTo({ top: scrollTop(timeline.marks.rooms[+d.dataset.room]), behavior: 'smooth' });
  });
  document.querySelectorAll('[data-go="gallery"]').forEach((a) =>
    a.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); })
  );

  // ---- размер окна
  // На телефонах адресная строка прячется при прокрутке и «меняет» высоту окна —
  // в этом случае таймлайн не пересобираем, иначе экскурсия будет дёргаться.
  let lastW = window.innerWidth;
  let resizeTimer;
  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (w === lastW) return;
    lastW = w;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => setupScroll(true), 200);
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(() => { lastW = -1; window.dispatchEvent(new Event('resize')); }, 250);
  });

  // ---- отладочная панель ?debug
  if (params.has('debug')) {
    const { GUI } = await import('three/addons/libs/lil-gui.module.min.js');
    const gui = new GUI({ title: 'ART REMAKE · настройки' });
    gui.add(cfg, 'exposure', 0.4, 2.5, 0.01).onChange((v) => (renderer.toneMappingExposure = v));
    gui.add(cfg, 'hemi', 0, 3, 0.01).name('общий свет').onChange(() => world.applyConfig(cfg));
    gui.add(cfg, 'envIntensity', 0, 2, 0.01).name('отражения золота').onChange(() => world.applyConfig(cfg));
    gui.add(cfg, 'cameraLight', 0, 30, 0.1).name('свет у камеры').onChange(() => world.applyConfig(cfg));
    gui.add(cfg, 'fogDensity', 0, 0.08, 0.001).name('туман').onChange(() => world.applyConfig(cfg));
    gui.add(cfg.spot, 'intensity', 0, 300, 1).name('прожекторы').onChange(() => world.applyConfig(cfg));
    gui.add(cfg.spot, 'angle', 0.1, 1, 0.01).name('угол луча').onChange(() => world.applyConfig(cfg));
    gui.add(cfg.spot, 'penumbra', 0, 1, 0.01).name('мягкость луча').onChange(() => world.applyConfig(cfg));
  }

  // ---------------------------------------------------------- кадр
  const clock = new THREE.Clock();
  let ready = false;
  let frames = 0;

  function frame() {
    requestAnimationFrame(frame);
    const s = sampleTimeline(timeline, state.t);

    camera.position.set(s.x, s.y, s.z);
    camera.rotation.set(s.pitch * DEG, -s.yaw * DEG, 0);
    camera.fov = s.fov;
    const w = window.innerWidth, h = window.innerHeight;
    if (Math.abs(s.shx) > 1e-4 || Math.abs(s.shy) > 1e-4) camera.setViewOffset(w, h, s.shx * w, s.shy * h, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    world.update(clock.getElapsedTime(), camera, { index: s.art, amount: Math.max(0, Math.min(1, (s.panel - 0.5) * 2)) });
    hud.update(s);
    // пока сцену закрывает фото-вход — не рисуем её (экономим батарею); первые кадры рисуем для прогрева шейдеров
    if (s.ent > 0.3 || s.open > 0.02 || frames < 4) renderer.render(world.scene, camera);
    frames += 1;

    if (!ready) {
      ready = true;
      $('loader').classList.add('done');
      document.body.classList.add('ready');
    }
  }
  frame();
}

start().catch((e) => {
  console.error(e);
  fail(dict().ui.errors.generic + (e && e.message ? e.message : e));
});
