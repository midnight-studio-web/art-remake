import * as THREE from 'three';

// Размеры исходных PNG-рам (public/frames) в пикселях и «окно» под картину.
const RECT = { w: 644, h: 932, ins: { l: 112, r: 111, t: 114, b: 108 }, corner: 178 };
const OVAL = { w: 507, h: 749, ow: 335, oh: 482, cx: 251.5, cy: 387 };

/** Материал золотой рамы: текстура рамы + рельеф из яркости + металл с отражениями. */
export function makeFrameMaterial(tex) {
  return new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 2.2,
    color: 0xffffff,
    metalness: 0.78,
    roughness: 0.4,
    alphaTest: 0.45,
    envMapIntensity: 1.3,
  });
}

/** Размеры картины в мире по пропорциям изображения. */
export function paintingSize(aspect, frameType) {
  if (frameType === 'oval') {
    if (aspect > 1.15) {
      // горизонтальный овал
      const oh = 1.5;
      const ow = Math.min(2.25, Math.max(oh * 1.35, oh * aspect * 0.97));
      return { ow, oh, rotated: true };
    }
    const oh = 2.2;
    const ow = Math.min(2.05, Math.max(1.5, oh * Math.max(aspect, 0.66)));
    return { ow, oh, rotated: false };
  }
  // прямоугольная рама
  if (aspect <= 1) {
    const oh = 2.5;
    return { ow: oh * Math.max(aspect, 0.6), oh };
  }
  const ow = 2.5;
  return { ow, oh: ow / Math.min(aspect, 1.6) };
}

/** 9-slice: углы не растягиваются, середины сторон тянутся под размер картины. */
function buildRectFrameMesh(tex, ow, oh, mat) {
  const s = 0.36 / RECT.ins.l; // мир. единиц на пиксель
  const L = RECT.ins.l * s, R = RECT.ins.r * s, T = RECT.ins.t * s, B = RECT.ins.b * s;
  const W = ow + L + R, H = oh + T + B;
  const cw = RECT.corner * s;
  const xs = [-W / 2, -W / 2 + cw, W / 2 - cw, W / 2];
  const ys = [H / 2, H / 2 - cw, -H / 2 + cw, -H / 2]; // сверху вниз
  const us = [0, RECT.corner / RECT.w, 1 - RECT.corner / RECT.w, 1];
  const vs = [1, 1 - RECT.corner / RECT.h, RECT.corner / RECT.h, 0];
  const pos = [], uv = [], idx = [];
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      pos.push(xs[i], ys[j], 0);
      uv.push(us[i], vs[j]);
    }
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const a = j * 4 + i, b = a + 1, c = a + 4, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // смещение: центр «окна» относительно центра рамы
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.x = (R - L) / 2;
  mesh.position.y = (T - B) / 2;
  return { mesh, outerW: W, outerH: H };
}

function buildOvalFrameMesh(tex, ow, oh, rotated, mat) {
  // масштаб «пикселей» исходной рамы под нужное окно
  let sx, sy;
  if (!rotated) {
    sx = ow / OVAL.ow;
    sy = oh / OVAL.oh;
  } else {
    // рама повёрнута на 90°: ширина окна в мире = высота окна в текстуре
    sx = oh / OVAL.ow; // локальная ось X текстуры → мировая Y
    sy = ow / OVAL.oh; // локальная ось Y текстуры → мировая X
  }
  const W = OVAL.w * sx, H = OVAL.h * sy;
  const g = new THREE.PlaneGeometry(W, H);
  const mesh = new THREE.Mesh(g, mat);
  // центр окна не совпадает с центром файла — компенсируем
  mesh.position.x = -(OVAL.cx - OVAL.w / 2) * sx;
  mesh.position.y = (OVAL.cy - OVAL.h / 2) * sy;
  const holder = new THREE.Group();
  holder.add(mesh);
  if (rotated) holder.rotation.z = Math.PI / 2;
  const outerW = rotated ? H : W, outerH = rotated ? W : H;
  return { mesh: holder, outerW, outerH };
}

/**
 * Собирает картину в раме. Возвращает { group, outerW, outerH, canvasMat }.
 * group смотрит в +Z (поворачивается/ставится на стену снаружи).
 */
export function buildFramedPainting({ paintingTex, frameTex, frameType, goldMat, backMat, shadowTex }) {
  const img = paintingTex.image;
  const aspect = img.width / img.height;
  const size = paintingSize(aspect, frameType);
  const { ow, oh } = size;

  const group = new THREE.Group();

  // --- полотно
  const canvasMat = new THREE.MeshStandardMaterial({
    map: paintingTex,
    roughness: 0.82,
    metalness: 0,
    emissive: 0xffffff,
    emissiveMap: paintingTex,
    emissiveIntensity: 0.22,
  });
  let canvasMesh;
  if (frameType === 'oval') {
    const g = new THREE.CircleGeometry(0.5, 72);
    g.scale(ow * 1.04, oh * 1.04, 1);
    // cover-crop: изображение заполняет эллипс без искажений
    const oa = ow / oh;
    let ur = 1, vr = 1;
    if (aspect > oa) ur = oa / aspect; else vr = aspect / oa;
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * ur, 0.5 + (uv.getY(i) - 0.5) * vr);
    }
    canvasMesh = new THREE.Mesh(g, canvasMat);
  } else {
    canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(ow * 1.03, oh * 1.03), canvasMat);
  }
  canvasMesh.position.z = 0.0;
  group.add(canvasMesh);

  // --- рама
  const frameMat = makeFrameMaterial(frameTex);
  const framePart =
    frameType === 'oval'
      ? buildOvalFrameMesh(frameTex, ow, oh, size.rotated, frameMat)
      : buildRectFrameMesh(frameTex, ow, oh, frameMat);
  framePart.mesh.position.z += 0.05;
  group.add(framePart.mesh);
  const { outerW, outerH } = framePart;

  // --- объём: толщина рамы позади (чтобы сбоку была видна глубина)
  let back;
  if (frameType === 'oval') {
    back = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 56), backMat);
    back.rotation.x = Math.PI / 2;
    back.scale.set(outerW * 0.9, 1, outerH * 0.9);
  } else {
    back = new THREE.Mesh(new THREE.BoxGeometry(outerW * 0.96, outerH * 0.96, 0.14), backMat);
  }
  back.position.z = -0.1; // подложка строго ЗА полотном (полотно z=0, рама z=+0.05)
  group.add(back);

  // --- мягкая тень на стене
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(outerW * 1.5, outerH * 1.45),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.85, depthWrite: false, color: 0x000000 })
  );
  shadow.position.set(0.05, -0.1, -0.1);
  group.add(shadow);

  return { group, outerW, outerH, canvasMat };
}
