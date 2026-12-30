import * as THREE from 'three';

/** Путь к файлу из папки /public (работает при любом base). */
export const asset = (p) => `${import.meta.env.BASE_URL}${p}`;

/** Загрузка набора текстур с прогрессом. manifest: { ключ: 'путь/в/public' } */
export async function loadTextures(manifest, onProgress, maxAniso = 8) {
  const loader = new THREE.TextureLoader();
  const keys = Object.keys(manifest);
  const out = {};
  let done = 0;
  await Promise.all(
    keys.map(async (k) => {
      const tex = await loader.loadAsync(asset(manifest[k]));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      out[k] = tex;
      done += 1;
      onProgress?.(done / keys.length);
    })
  );
  return out;
}

// ---------------------------------------------------------------- шум / мрамор
function hash2(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise2(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const m = (v) => ((v % period) + period) % period;
  const a = hash2(m(xi), m(yi), seed);
  const b = hash2(m(xi + 1), m(yi), seed);
  const c = hash2(m(xi), m(yi + 1), seed);
  const d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(u, v, seed) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < 5; o++) {
    const p = 4 << o;
    sum += amp * noise2(u * p, v * p, p, seed + o);
    total += amp;
    amp *= 0.5;
  }
  return sum / total;
}

/** Процедурный чёрно-зелёный мрамор с тонкими прожилками (бесшовный). */
export function makeMarbleTexture({ size = 512, base = [12, 13, 14], vein = [150, 150, 156], goldVein = [190, 150, 70], seed = 3 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const n = fbm(u, v, seed);
      const n2 = fbm(u + 0.37, v + 0.61, seed + 11);
      const ridge1 = Math.pow(1 - Math.abs(Math.sin(Math.PI * (2 * u + 3 * n + v * 1))), 16);
      const ridge2 = Math.pow(1 - Math.abs(Math.sin(Math.PI * (3 * v + 4 * n2 + u * 2))), 22);
      const cloud = (n - 0.5) * 18;
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) {
        let val = base[c] + cloud + ridge1 * (vein[c] - base[c]) * 0.55 + ridge2 * (goldVein[c] - base[c]) * 0.45;
        img.data[i + c] = Math.max(0, Math.min(255, val));
      }
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Мягкое круглое свечение (для спрайтов, пыли, бра). */
export function makeGlowTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Мягкая тень-«подушка» под рамой на стене. */
export function makeShadowTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,1)';
  g.shadowBlur = size * 0.12;
  g.shadowOffsetX = size * 4;           // рисуем «за кадром», тень падает внутрь
  const m = size * 0.2;
  g.fillStyle = '#000';
  g.fillRect(m - size * 4, m, size - 2 * m, size - 2 * m);
  const t = new THREE.CanvasTexture(c);
  return t;
}

/** Текстура с золотой надписью (для вывески на фасаде). */
export function makeSignTexture(lines) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const grad = g.createLinearGradient(0, 100, 0, 300);
  grad.addColorStop(0, '#f3dc8f');
  grad.addColorStop(0.5, '#d4af37');
  grad.addColorStop(1, '#8a6a1e');
  lines.forEach((l) => {
    g.font = l.font;
    g.fillStyle = l.gradient ? grad : l.color || '#d4af37';
    if (l.spacing) g.letterSpacing = l.spacing;
    g.fillText(l.text, c.width / 2, l.y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Масштабирует UV (для повторения текстуры по большим плоскостям). */
export function scaleUV(geometry, su, sv) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geometry;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
