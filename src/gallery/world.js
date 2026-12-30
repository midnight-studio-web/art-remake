import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeGlowTexture, makeMarbleTexture, makeShadowTexture, scaleUV } from './utils.js';
import { buildFramedPainting } from './frames.js';

// ============================================================================
//  ГЕОМЕТРИЯ ГАЛЕРЕИ (в метрах). Залы — 12-угольники, расположены вдоль оси -Z.
// ============================================================================
export const DIM = {
  N: 12,            // граней в зале
  A: 7.5,           // апофема (расстояние от центра до стены)
  H: 6.4,           // высота стен
  SPACING: 40,      // расстояние между центрами залов
  PAINT_Y: 2.85,    // высота центра картин
  DOOR_HALF: 1.4,   // половина ширины арки
  DOOR_STRAIGHT: 3.4,
  VEST_END: 11.2,   // конец входного вестибюля (дверь изнутри)
};
DIM.WW = 2 * DIM.A * Math.tan(Math.PI / DIM.N);   // ширина одной стены
DIM.RC = DIM.A / Math.cos(Math.PI / DIM.N);       // радиус описанной окружности
export const PSI = [30, 150, 270];                // углы, на которых висят картины
export const roomZ = (k) => -DIM.SPACING * k;
export const dirOf = (deg) => {
  const r = THREE.MathUtils.degToRad(deg);
  return new THREE.Vector3(Math.sin(r), 0, -Math.cos(r));
};
const rad = THREE.MathUtils.degToRad;

// ---------------------------------------------------------------- хелперы форм
function archPath(p, halfW, straight, y0 = 0) {
  p.moveTo(-halfW, y0);
  p.lineTo(-halfW, straight);
  p.absarc(0, straight, halfW, Math.PI, 0, true);
  p.lineTo(halfW, y0);
  p.lineTo(-halfW, y0);
}

/** Стена с арочным проёмом. UV — как у обычной стены (одна панель на всю стену). */
function makeArchWallGeometry(w, h, halfW, straight, uvMeters) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -0.4);
  s.lineTo(w / 2, -0.4);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.lineTo(-w / 2, -0.4);
  const hole = new THREE.Path();
  archPath(hole, halfW, straight, 0);
  s.holes.push(hole);
  const g = new THREE.ShapeGeometry(s, 24);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    if (uvMeters) uv.setXY(i, pos.getX(i) / uvMeters[0], pos.getY(i) / uvMeters[1]);
    else uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h);
  }
  uv.needsUpdate = true;
  return g;
}

/** Золотая облицовка арки (подкова). */
function makeArchTrimGeometry(halfW, straight, thick = 0.2, depth = 0.14) {
  const s = new THREE.Shape();
  const ro = halfW + thick;
  s.moveTo(-ro, -0.05);
  s.lineTo(-ro, straight);
  s.absarc(0, straight, ro, Math.PI, 0, true);
  s.lineTo(ro, -0.05);
  s.lineTo(halfW, -0.05);
  s.lineTo(halfW, straight);
  s.absarc(0, straight, halfW, 0, Math.PI, false);
  s.lineTo(-halfW, -0.05);
  s.lineTo(-ro, -0.05);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 24 });
}

/** Профиль сечения арочного коридора. */
function tunnelProfile(halfW, straight, segs = 20) {
  const pts = [[-halfW, 0], [-halfW, straight]];
  for (let i = 1; i < segs; i++) {
    const a = Math.PI - (Math.PI * i) / segs;
    pts.push([halfW * Math.cos(a), straight + halfW * Math.sin(a)]);
  }
  pts.push([halfW, straight], [halfW, 0]);
  return pts;
}

/** Лента вдоль Z по набору точек профиля (из них собираются стены/свод коридора). */
function sweepStrip(pts, z0, z1, uvFn) {
  const n = pts.length;
  const pos = [], uv = [], idx = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    pos.push(pts[i][0], pts[i][1], z0, pts[i][0], pts[i][1], z1);
    const a = uvFn(acc, pts[i][1], z0), b = uvFn(acc, pts[i][1], z1);
    uv.push(a[0], a[1], b[0], b[1]);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ============================================================================
//  ОСНОВНАЯ ФУНКЦИЯ — собирает всю сцену
// ============================================================================
export function createWorld({ renderer, textures, rooms, cfg, quality }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050506);
  scene.fog = new THREE.FogExp2(0x060505, cfg.fogDensity);

  // --- окружение для металла (отражения в золоте)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = cfg.envIntensity;

  // --- общие текстуры/материалы
  const glowTex = makeGlowTexture();
  const shadowTex = makeShadowTexture();
  const marbleFloor = makeMarbleTexture({ seed: 3 });

  const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.3 });
  const goldDark = new THREE.MeshStandardMaterial({ color: 0x6f5217, metalness: 0.9, roughness: 0.5 });
  const plaster = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.95 });
  const mahogany = new THREE.MeshStandardMaterial({ color: 0x3a130b, roughness: 0.42, metalness: 0.1 });
  const mahoganyLight = new THREE.MeshStandardMaterial({ color: 0x5a2113, roughness: 0.4, metalness: 0.1 });
  const warmBasic = new THREE.MeshBasicMaterial({ color: 0xffe3b0 });

  // Коридоры: обои с дамаском и деревянные панели — цвет и рисунок как на фото-образце
  const hallWall = textures.wallHall;
  hallWall.wrapS = THREE.RepeatWrapping;
  hallWall.wrapT = THREE.ClampToEdgeWrapping;
  const hallPaper = textures.hallPaper;
  hallPaper.wrapS = hallPaper.wrapT = THREE.RepeatWrapping;
  const HALL_TILE = { w: 1.53, h: 3.38 };   // сколько метров занимает одна текстура
  const hallWallMat = new THREE.MeshStandardMaterial({
    map: hallWall, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide,
    emissive: 0xffffff, emissiveMap: hallWall, emissiveIntensity: 0.3,
  });
  const hallVaultMat = new THREE.MeshStandardMaterial({
    map: hallPaper, roughness: 0.88, side: THREE.DoubleSide,
    emissive: 0xffffff, emissiveMap: hallPaper, emissiveIntensity: 0.22,
  });

  const glowSprites = []; // для лёгкого мерцания
  const addGlow = (parent, x, y, z, size, color = 0xffc983, opacity = 0.9) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    const s = new THREE.Sprite(m);
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    s.userData.base = opacity;
    s.userData.phase = Math.random() * 6.28;
    parent.add(s);
    glowSprites.push(s);
    return s;
  };

  // --- общий свет
  const hemi = new THREE.HemisphereLight(0xb8a98f, 0x1a1410, cfg.hemi);
  scene.add(hemi);
  const camLight = new THREE.PointLight(0xffc98a, cfg.cameraLight, 12, 2);
  scene.add(camLight);
  const vestibuleLight = new THREE.PointLight(0xffb066, 40, 14, 2);
  vestibuleLight.position.set(0, 3.4, 9.6);
  scene.add(vestibuleLight);

  // пул из трёх «музейных» прожекторов: переезжают в тот зал, где сейчас камера
  const spots = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.SpotLight(cfg.spot.color, cfg.spot.intensity, 14, cfg.spot.angle, cfg.spot.penumbra, 2);
    s.position.set(0, 5.5, 0);
    s.target.position.set(0, 2.8, -5);
    scene.add(s, s.target);
    spots.push(s);
  }

  // --- пол с зеркальными отражениями
  const floors = []; // { reflector, z }
  const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio);
  const reflW = Math.max(256, Math.floor(window.innerWidth * dpr * 0.5));
  const reflH = Math.max(256, Math.floor(window.innerHeight * dpr * 0.5));
  function makeFloor(geometry, { z, tint = 0xffffff, uvScale = [1, 1], y = 0 }) {
    const g = new THREE.Group();
    scaleUV(geometry, uvScale[0], uvScale[1]);
    const marble = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        map: marbleFloor,
        color: tint,
        roughness: 0.14,
        metalness: 0.15,
        transparent: quality.reflections,
        opacity: quality.reflections ? 0.62 : 1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    marble.rotation.x = -Math.PI / 2;
    marble.position.y = y + 0.004;
    g.add(marble);
    if (quality.reflections) {
      const r = new Reflector(geometry, { textureWidth: reflW, textureHeight: reflH, color: 0x8c8c90, clipBias: 0.003 });
      r.rotation.x = -Math.PI / 2;
      r.position.y = y;
      g.add(r);
      floors.push({ reflector: r, z });
    }
    return g;
  }

  // ==========================================================================
  //  КОНЕЦ ВЕСТИБЮЛЯ: двустворчатая дверь (вид изнутри).
  //  Саму улицу и открывание дверей показывает фото-заставка (public/entrance).
  // ==========================================================================
  const VE = DIM.VEST_END;
  {
    const door = new THREE.Group();
    door.position.set(0, 0, VE);
    const shape = new THREE.Shape();
    archPath(shape, DIM.DOOR_HALF, DIM.DOOR_STRAIGHT, 0);
    const slab = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), mahogany);
    slab.rotation.y = Math.PI; // лицом в коридор (-Z)
    door.add(slab);
    [-1, 1].forEach((sgn) => {
      [0.95, 2.55].forEach((py) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.15, 0.05), mahoganyLight);
        panel.position.set(sgn * 0.7, py, -0.03);
        door.add(panel);
      });
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), gold);
      handle.position.set(sgn * 0.14, 1.6, -0.08);
      door.add(handle);
    });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 3.4, 0.04), goldDark);
    seam.position.set(0, 1.7, -0.03);
    door.add(seam);
    const trim = new THREE.Mesh(makeArchTrimGeometry(DIM.DOOR_HALF, DIM.DOOR_STRAIGHT, 0.14, 0.1), gold);
    trim.rotation.y = Math.PI;
    trim.position.z = -0.01;
    door.add(trim);
    scene.add(door);
  }

  // ==========================================================================
  //  КОРИДОРЫ (арочные переходы)
  // ==========================================================================
  const HALL_HALF = DIM.DOOR_HALF, HALL_STRAIGHT = DIM.DOOR_STRAIGHT;
  function buildHall(zA, zB, { sconces = 4 } = {}) {
    const g = new THREE.Group();
    const zMin = Math.min(zA, zB), zMax = Math.max(zA, zB);
    const len = zMax - zMin;
    const prof = tunnelProfile(HALL_HALF, HALL_STRAIGHT, 24);
    const leftWall = prof.slice(0, 2);
    const rightWall = prof.slice(-2);
    const vault = prof.slice(1, -1);
    const uvWall = (acc, y, z) => [z / HALL_TILE.w, y / HALL_TILE.h];
    g.add(new THREE.Mesh(sweepStrip(leftWall, zMin, zMax, uvWall), hallWallMat));
    g.add(new THREE.Mesh(sweepStrip(rightWall, zMin, zMax, uvWall), hallWallMat));
    g.add(new THREE.Mesh(sweepStrip(vault, zMin, zMax, (acc, y, z) => [acc / 1.4, z / 1.45]), hallVaultMat));

    // пол
    const floorGeo = new THREE.PlaneGeometry(HALL_HALF * 2, len);
    const f = makeFloor(floorGeo, { z: (zMin + zMax) / 2, uvScale: [0.6, len / 5] });
    f.position.z = (zMin + zMax) / 2;
    g.add(f);

    // золотые рёбра свода
    const ribPts = prof.map((p) => new THREE.Vector3(p[0], p[1], 0));
    const ribCurve = new THREE.CatmullRomCurve3(ribPts, false, 'centripetal');
    const ribGeo = new THREE.TubeGeometry(ribCurve, 70, 0.055, 6, false);
    const ribCount = Math.max(2, Math.floor(len / 3.1));
    for (let i = 0; i <= ribCount; i++) {
      const rib = new THREE.Mesh(ribGeo, gold);
      rib.position.z = zMin + (len * i) / ribCount;
      g.add(rib);
    }
    // бра вдоль стен
    for (let i = 0; i < sconces; i++) {
      const z = zMin + (len * (i + 0.5)) / sconces;
      [-1, 1].forEach((sgn) => {
        const x = sgn * (HALL_HALF - 0.05);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.26, 10), warmBasic);
        shade.position.set(x, 2.5, z);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05), gold);
        arm.position.set(x - sgn * 0.02, 2.35, z);
        g.add(shade, arm);
        addGlow(g, x - sgn * 0.25, 2.5, z, 1.9, 0xffc27a, 0.75);
      });
    }
    return g;
  }

  // вестибюль между входной дверью и залом 1
  scene.add(buildHall(DIM.A, VE, { sconces: 2 }));

  // ==========================================================================
  //  ЗАЛЫ
  // ==========================================================================
  const paintings = [];          // плоский список всех картин
  const roomSlots = [];          // позиции прожекторов для каждого зала (мировые)
  const dustSystems = [];
  const chandeliers = [];

  const wallGeoPlain = new THREE.PlaneGeometry(DIM.WW, DIM.H);
  wallGeoPlain.translate(0, DIM.H / 2, 0);
  const wallGeoArch = makeArchWallGeometry(DIM.WW, DIM.H, DIM.DOOR_HALF, DIM.DOOR_STRAIGHT);
  const trimGeo = makeArchTrimGeometry(DIM.DOOR_HALF, DIM.DOOR_STRAIGHT, 0.2, 0.12);
  const corniceGeo = new THREE.BoxGeometry(DIM.WW + 0.04, 0.3, 0.34);
  const baseboardGeo = new THREE.BoxGeometry(DIM.WW + 0.04, 0.22, 0.1);
  const beamGeo = new THREE.ConeGeometry(1, 1, 36, 1, true);
  beamGeo.translate(0, -0.5, 0);

  const beamMatBase = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(cfg.spot.color) }, uOpacity: { value: 0.2 } },
    vertexShader: `varying float vT; void main(){ vT = clamp(-position.y, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vT; uniform vec3 uColor; uniform float uOpacity; void main(){ float a = pow(1.0 - vT, 1.6) * uOpacity; gl_FragColor = vec4(uColor, a); }`,
  });

  function buildRoom(k, room) {
    const g = new THREE.Group();
    g.position.set(0, 0, roomZ(k));
    scene.add(g);

    const wallTex = textures[`wall${k}`];
    wallTex.wrapS = wallTex.wrapT = THREE.ClampToEdgeWrapping;
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: wallTex, bumpScale: 1.6, roughness: 0.92, metalness: 0 });
    const velvet = new THREE.MeshStandardMaterial({ color: room.velvet ?? 0x4a101c, roughness: 0.95 });

    for (let j = 0; j < DIM.N; j++) {
      const psi = (360 / DIM.N) * j;
      const d = dirOf(psi);
      const isArch = psi === 0 || psi === 180;
      const wall = new THREE.Mesh(isArch ? wallGeoArch : wallGeoPlain, wallMat);
      wall.position.set(d.x * DIM.A, 0, d.z * DIM.A);
      wall.rotation.y = -rad(psi);
      g.add(wall);

      const cor = new THREE.Mesh(corniceGeo, gold);
      cor.position.set(d.x * (DIM.A - 0.15), DIM.H - 0.15, d.z * (DIM.A - 0.15));
      cor.rotation.y = -rad(psi);
      g.add(cor);
      if (!isArch) {
        const bb = new THREE.Mesh(baseboardGeo, goldDark);
        bb.position.set(d.x * (DIM.A - 0.05), 0.11, d.z * (DIM.A - 0.05));
        bb.rotation.y = -rad(psi);
        g.add(bb);
      }
      if (isArch) {
        [0, Math.PI].forEach((extra, ei) => {
          const t = new THREE.Mesh(trimGeo, gold);
          t.position.set(d.x * (DIM.A - 0.01 * (ei ? -1 : 1)), 0, d.z * (DIM.A - 0.01 * (ei ? -1 : 1)));
          t.rotation.y = -rad(psi) + extra;
          g.add(t);
        });
      }
      // бра на «пустых» стенах
      if ([60, 120, 240, 300].includes(psi)) {
        const p = d.clone().multiplyScalar(DIM.A - 0.08);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.3, 10), warmBasic);
        shade.position.set(p.x, 3.7, p.z);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.05), gold);
        plate.position.set(p.x, 3.5, p.z);
        plate.rotation.y = -rad(psi);
        g.add(plate, shade);
        const inward = d.clone().multiplyScalar(-0.22);
        addGlow(g, p.x + inward.x, 3.7, p.z + inward.z, 2.2, 0xffc27a, 0.8);
      }
    }

    // --- потолок: плоское кольцо + купол
    const ledge = new THREE.Mesh(new THREE.RingGeometry(6.2, DIM.RC + 0.6, DIM.N, 1, Math.PI / DIM.N), plaster);
    ledge.rotation.x = Math.PI / 2;
    ledge.position.y = DIM.H - 0.01;
    g.add(ledge);
    {
      const baseR = 6.2, h = 2.4;
      const R = (baseR * baseR + h * h) / (2 * h);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(R, 56, 14, 0, Math.PI * 2, 0, Math.asin(baseR / R)),
        new THREE.MeshStandardMaterial({ color: 0x2b221b, roughness: 0.95, side: THREE.BackSide })
      );
      dome.position.y = DIM.H + h - R;
      g.add(dome);
      // золотые кольца на куполе
      [0.35, 0.7].forEach((fr) => {
        const rr = baseR * fr;
        const yy = DIM.H + h - R + Math.sqrt(R * R - rr * rr) - 0.02;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.04, 8, 64), gold);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = yy;
        g.add(ring);
      });
    }

    // --- люстра
    {
      const ch = new THREE.Group();
      ch.position.set(0, DIM.H + 0.6, 0);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 10, 48), gold);
      ring1.rotation.x = Math.PI / 2;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 10, 40), gold);
      ring2.rotation.x = Math.PI / 2;
      ring2.position.y = -0.4;
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 6), gold);
      chain.position.y = 0.7;
      ch.add(ring1, ring2, chain);
      const crystalMat = new THREE.MeshStandardMaterial({ color: 0xfff1d4, emissive: 0xffd9a0, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.2, flatShading: true });
      const crystalGeo = new THREE.OctahedronGeometry(0.06, 0);
      crystalGeo.scale(1, 2.2, 1);
      const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, 48);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const r = i % 2 ? 0.85 : 0.5;
        m4.makeTranslation(Math.cos(a) * r, i % 2 ? -0.22 : -0.65, Math.sin(a) * r);
        crystals.setMatrixAt(i, m4);
      }
      ch.add(crystals);
      const flameGeo = new THREE.SphereGeometry(0.045, 8, 8);
      const flames = new THREE.InstancedMesh(flameGeo, warmBasic, 12);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        m4.makeTranslation(Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85);
        flames.setMatrixAt(i, m4);
      }
      ch.add(flames);
      addGlow(ch, 0, -0.1, 0, 4.2, 0xffd08a, 0.55);
      g.add(ch);
      chandeliers.push(ch);
    }

    // --- пол: мрамор + золотые кольца-инкрустация
    const floorGeo = new THREE.CircleGeometry(DIM.RC, DIM.N, Math.PI / DIM.N);
    g.add(makeFloor(floorGeo, { z: roomZ(k), tint: room.floorTint ? new THREE.Color(room.floorTint).multiplyScalar(6) : 0xffffff, uvScale: [3, 3] }));
    [1.7, 4.4].forEach((r) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.07, 72), gold);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      g.add(ring);
    });

    // --- картины
    const slots = [];
    room.artworks.forEach((art, i) => {
      const psi = PSI[i];
      const d = dirOf(psi);
      const built = buildFramedPainting({
        paintingTex: textures[`art${k}_${i}`],
        frameTex: art.frame === 'oval' ? textures.frameOval : textures.frameRect,
        frameType: art.frame,
        goldMat: gold,
        backMat: goldDark,
        shadowTex,
      });
      const pg = built.group;
      const wallPos = d.clone().multiplyScalar(DIM.A - 0.14);
      pg.position.set(wallPos.x, DIM.PAINT_Y, wallPos.z);
      pg.rotation.y = -rad(psi);
      g.add(pg);

      // светильник над рамой
      const lampY = DIM.PAINT_Y + built.outerH / 2 + 0.28;
      const lampPos = d.clone().multiplyScalar(DIM.A - 0.2);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10), gold);
      bar.rotation.z = Math.PI / 2;
      bar.rotation.y = -rad(psi);
      bar.position.set(lampPos.x, lampY, lampPos.z);
      g.add(bar);

      // луч прожектора (визуальный конус)
      const from = d.clone().multiplyScalar(DIM.A - 1.5);
      from.y = Math.min(DIM.H - 0.7, lampY + 1.9);
      const to = new THREE.Vector3(wallPos.x, DIM.PAINT_Y + 0.05, wallPos.z);
      const dir = to.clone().sub(from);
      const len = dir.length();
      const beam = new THREE.Mesh(beamGeo, beamMatBase.clone());
      beam.material.uniforms = { uColor: { value: new THREE.Color(cfg.spot.color) }, uOpacity: { value: 0.22 } };
      beam.position.copy(from);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
      beam.scale.set(len * 0.36, len, len * 0.36);
      g.add(beam);

      // скамья из бархата перед картиной
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.2, built.outerW), 0.28, 0.62), velvet);
      seat.position.y = 0.38;
      const legs = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.2, built.outerW) - 0.1, 0.24, 0.5), goldDark);
      legs.position.y = 0.12;
      bench.add(seat, legs);
      const bp = d.clone().multiplyScalar(DIM.A - 1.2);
      bench.position.set(bp.x, 0, bp.z);
      bench.rotation.y = -rad(psi);
      g.add(bench);

      slots.push({
        spotPos: new THREE.Vector3(from.x, from.y, from.z + roomZ(k)),
        target: new THREE.Vector3(wallPos.x, DIM.PAINT_Y, wallPos.z + roomZ(k)),
      });
      paintings.push({ roomIndex: k, index: i, canvasMat: built.canvasMat, group: pg, outerW: built.outerW, outerH: built.outerH });
    });
    roomSlots.push(slots);

    // --- пылинки в лучах света
    {
      const n = cfg.dustCount;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 6.6;
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = 0.4 + Math.random() * 5;
        arr[i * 3 + 2] = Math.sin(a) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, map: glowTex, color: 0xffe3b5, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(pts);
      dustSystems.push(pts);
    }
    return g;
  }

  rooms.forEach((room, k) => buildRoom(k, room));

  // коридоры между залами
  for (let k = 0; k < rooms.length - 1; k++) {
    scene.add(buildHall(roomZ(k) - DIM.A, roomZ(k + 1) + DIM.A, { sconces: 4 }));
  }
  // короткий тупик за последним залом (вид «в бесконечность» на финале)
  {
    const zStart = roomZ(rooms.length - 1) - DIM.A;
    const zEnd = zStart - 14;
    scene.add(buildHall(zStart, zEnd, { sconces: 3 }));
    const capShape = new THREE.Shape(tunnelProfile(HALL_HALF, HALL_STRAIGHT, 24).map((p) => new THREE.Vector2(p[0], p[1])));
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(capShape, 24), new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 1, side: THREE.DoubleSide }));
    cap.position.z = zEnd;
    scene.add(cap);
    addGlow(scene, 0, 2.4, zEnd + 0.4, 4.5, 0xffb866, 0.55);
  }

  // ==========================================================================
  //  ОБНОВЛЕНИЕ КАЖДЫЙ КАДР
  // ==========================================================================
  let lightRoom = -1;
  function assignSpots(k) {
    if (k === lightRoom) return;
    lightRoom = k;
    roomSlots[k].forEach((slot, i) => {
      spots[i].position.copy(slot.spotPos);
      spots[i].target.position.copy(slot.target);
      spots[i].target.updateMatrixWorld();
    });
  }
  assignSpots(0);

  function update(time, camera, focus) {
    camLight.position.copy(camera.position).add(new THREE.Vector3(0, 0.4, 0));
    const roomIdx = Math.min(rooms.length - 1, Math.max(0, Math.round(-camera.position.z / DIM.SPACING)));
    assignSpots(roomIdx);

    floors.forEach((f) => {
      f.reflector.visible = Math.abs(camera.position.z - f.z) < 26;
    });
    dustSystems.forEach((p, i) => {
      p.rotation.y = time * 0.02 + i;
      p.position.y = Math.sin(time * 0.2 + i) * 0.1;
    });
    chandeliers.forEach((c, i) => {
      c.rotation.y = time * 0.05 + i;
    });
    glowSprites.forEach((s) => {
      s.material.opacity = s.userData.base * (0.9 + 0.1 * Math.sin(time * 1.7 + s.userData.phase));
    });

    // «подсветка» активной картины
    const idx = focus.index;
    paintings.forEach((p, i) => {
      const target = 0.22 + (i === idx ? 0.2 * focus.amount : 0);
      p.canvasMat.emissiveIntensity += (target - p.canvasMat.emissiveIntensity) * 0.15;
    });
  }

  function applyConfig(c) {
    scene.fog.density = c.fogDensity;
    scene.environmentIntensity = c.envIntensity;
    hemi.intensity = c.hemi;
    camLight.intensity = c.cameraLight;
    spots.forEach((s) => {
      s.intensity = c.spot.intensity;
      s.angle = c.spot.angle;
      s.penumbra = c.spot.penumbra;
    });
  }

  return { scene, update, applyConfig, paintings, spots };
}
