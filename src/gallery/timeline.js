import { DIM, PSI, dirOf, roomZ } from './world.js';

const DEG = Math.PI / 180;
const ease = {
  inOut: (u) => u * u * u * (u * (6 * u - 15) + 10),
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  lin: (u) => u,
};
const NUM = ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'shx', 'shy', 'hero', 'roomTitle', 'hall', 'panel', 'outro', 'ent', 'open'];

/** Расстояние от камеры до картины, при котором рама красиво вписывается в кадр. */
function fitDistance(p, fov, aspect, mobile) {
  const t = Math.tan((fov * DEG) / 2);
  const fw = p.outerW * 1.12;
  const fh = p.outerH * 1.12;
  let d;
  if (!mobile) {
    // картина занимает левую/правую половину экрана, текст — другую
    d = Math.max(fh / (2 * t), fw / (t * aspect));
  } else {
    // телефон: картина в верхней половине экрана, текст — снизу
    d = Math.max(fh / (2 * t * 0.55), fw / (2 * t * aspect * 0.92));
  }
  return Math.min(Math.max(d, 2.8), DIM.A + 1.5);
}

/**
 * Строит «рельсы» камеры: список остановок. Между соседними остановками
 * все значения плавно интерполируются; скролл двигает «время» t вдоль рельсов.
 * Длительность (dur) измеряется в «экранах прокрутки».
 */
export function buildTimeline({ rooms, paintings, aspect, cfg }) {
  const mobile = aspect < 0.95;
  const stops = [];
  const marks = { enter: 0, rooms: [], outro: 0 };
  let acc = 0;
  let cur = {
    x: 0, y: cfg.cameraY, z: 0, yaw: 0, pitch: 0, fov: cfg.fovRoom, shx: 0, shy: 0,
    hero: 0, roomTitle: 0, hall: 0, panel: 0, outro: 0, ent: 0, open: 0,
    art: -1, room: 0, hallIdx: 0, side: 'left',
  };
  const push = (dur, patch, easing = 'inOut', mark) => {
    cur = { ...cur, ...patch };
    stops.push({ dur, ease: easing, s: cur });
    acc += dur;
    if (mark) mark(acc);
  };

  // ------------------------------------------------ 1. вход: фото фасада (ent 0→1 = приближение, open = двери открываются)
  //    Камера стоит в вестибюле; пока видно фото, 3D-сцена скрыта под ним.
  push(0, { z: DIM.VEST_END - 0.7, fov: 48, hero: 1, ent: 0, open: 0 }, 'lin');
  push(0.7, {}, 'lin');                                          // заставка: закрытые двери + текст
  push(1.0, { hero: 0, ent: 0.5, open: 1 }, 'inOut');            // двери распахиваются, лёгкий zoom
  push(0.9, { ent: 1, z: DIM.A + 1.5 }, 'in');                   // «входим» в проём, фото растворяется
  push(0.5, { z: DIM.A }, 'out');

  // ------------------------------------------------ 2. залы
  rooms.forEach((room, k) => {
    const C = { x: 0, z: roomZ(k) };
    const yawBase = 360 * k;

    // въезд в центр зала + заголовок зала
    push(
      k === 0 ? 0.6 : 0.01,
      { x: C.x, z: C.z, yaw: yawBase, pitch: 0, fov: cfg.fovRoom, roomTitle: 1, room: k, hall: 0 },
      'out',
      (a) => { if (k === 0) marks.enter = a; marks.rooms[k] = a; }
    );
    push(0.5, {}, 'lin');

    room.artworks.forEach((art, i) => {
      const gi = k * 3 + i;
      const p = paintings[gi];
      const dist = fitDistance(p, cfg.fovFocus, aspect, mobile);
      const D = DIM.A - 0.14 - dist;
      const dir = dirOf(PSI[i]);
      const yawA = yawBase + PSI[i];
      const pitch = Math.atan2(DIM.PAINT_Y - cfg.cameraY, dist) / DEG;
      const shx = mobile ? 0 : art.side === 'left' ? 0.25 : -0.25;
      const shy = mobile ? 0.22 : 0;

      // подъезд: поворот + приближение + лёгкий zoom + сдвиг картины в сторону
      push(cfg.travel, {
        x: C.x + dir.x * D, z: C.z + dir.z * D, yaw: yawA, pitch, fov: cfg.fovFocus,
        shx, shy, panel: 1, art: gi, side: art.side, roomTitle: 0, room: k,
      }, 'out');
      // пауза — читаем текст
      push(cfg.dwell, {}, 'lin');
      // отъезд к центру зала, начало поворота к следующей картине
      const nextYaw = i < 2 ? yawBase + PSI[i + 1] : yawBase + 360;
      push(cfg.travel * 0.8, {
        x: C.x, z: C.z, yaw: yawA + (nextYaw - yawA) * 0.3, pitch: 0, fov: cfg.fovRoom, shx: 0, shy: 0, panel: 0,
      }, 'in');
    });

    // завершаем круг: смотрим на арку выхода
    push(cfg.travel * 0.8, { yaw: yawBase + 360 }, 'inOut');

    if (k < rooms.length - 1) {
      // ---------------------------------------------- арочный переход
      const z0 = roomZ(k);
      const z1 = roomZ(k + 1);
      push(0.7, { z: z0 - 12, hall: 1, hallIdx: k, fov: 52, roomTitle: 0 }, 'in');
      push(1.1, { z: z0 - 26 }, 'lin');
      push(0.8, { z: z1, hall: 0, roomTitle: 1, room: k + 1 }, 'out');
    } else {
      // ---------------------------------------------- финал
      push(0.8, { outro: 1 }, 'inOut', (a) => { marks.outro = a; });
      push(1.2, {}, 'lin');
    }
  });

  return { stops, total: acc, marks };
}

/** Состояние камеры и интерфейса в момент времени t (0..total). */
export function sampleTimeline(tl, t) {
  const stops = tl.stops;
  let acc = 0;
  let a = stops[0].s, b = stops[0].s, e = 0, bi = 0;
  if (t > 0) {
    for (let i = 1; i < stops.length; i++) {
      const dur = stops[i].dur;
      if (t <= acc + dur || i === stops.length - 1) {
        const u = dur > 0 ? Math.min(1, Math.max(0, (t - acc) / dur)) : 1;
        a = stops[i - 1].s;
        b = stops[i].s;
        e = ease[stops[i].ease](u);
        bi = i;
        break;
      }
      acc += dur;
    }
  }
  const out = {};
  NUM.forEach((k) => { out[k] = a[k] + (b[k] - a[k]) * e; });
  const pickByPanel = a.panel > b.panel ? a : b;
  out.art = pickByPanel.art;
  out.side = pickByPanel.side;
  out.room = e > 0.5 ? b.room : a.room;
  out.hallIdx = a.hall > b.hall ? a.hallIdx : b.hallIdx;
  out.segment = bi;
  return out;
}
