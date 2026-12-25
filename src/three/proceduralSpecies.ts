import * as THREE from 'three';
import { Species3DSpec } from './flowerSpecs';
import { buildDynamicFlowerRig } from './buildDynamicFlower';

export interface BuiltFlowerRig {
  root: THREE.Group;
  bloomParts: Array<{ pivot: THREE.Object3D; closedAngle: number; openAngle: number }>;
  disposables: Array<{ dispose: () => void }>;
}

function createPetalTexture(baseHex: string, tipHex: string, veinHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(0.62, baseHex);
    grad.addColorStop(1, tipHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = veinHex;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.28;
    for (let i = -9; i <= 9; i += 1) {
      ctx.beginPath();
      ctx.moveTo(128, 256);
      ctx.quadraticCurveTo(128 + i * 9, 145, 128 + i * 16, 0);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : veinHex;
      ctx.fillRect((i * 43) % 256, (i * 29) % 256, 2, 16);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#b8b8b8';
    ctx.lineWidth = 2;
    for (let i = -10; i <= 10; i += 1) {
      ctx.beginPath();
      ctx.moveTo(128, 256);
      ctx.quadraticCurveTo(128 + i * 8, 140, 128 + i * 15, 0);
      ctx.stroke();
    }
  }
  return new THREE.CanvasTexture(canvas);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(12, 18, 15, 0.45)');
    grad.addColorStop(0.55, 'rgba(12, 18, 15, 0.14)');
    grad.addColorStop(1, 'rgba(12, 18, 15, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}

function buildCuppedPetalGeometry(
  length: number,
  maxWidth: number,
  cupDepth: number,
  curlOut: number,
  ruffle: number,
  pointedness = 1.15,
  notchTip = false,
  segU = 10,
  segV = 14
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv += 1) {
    const v = iv / segV;
    const widthProfile =
      Math.sin(Math.pow(v, 0.72) * Math.PI) * Math.pow(1 - v * 0.25, pointedness - 1);
    const halfW = maxWidth * 0.5 * Math.max(0.06, widthProfile);

    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const s = u * 2 - 1;
      const x = s * halfW;
      let y = v * length;
      if (notchTip && v > 0.78) {
        y -= (1 - Math.abs(s)) * length * 0.09 * ((v - 0.78) / 0.22);
      }
      const cup = (1 - s * s) * cupDepth * Math.sin(v * Math.PI * 0.9);
      const arch = Math.pow(v, 1.85) * curlOut;
      const wave = ruffle > 0 ? Math.sin(s * Math.PI * 2.5) * ruffle * v * v : 0;
      const z = cup - arch + wave;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv += 1) {
    for (let iu = 0; iu < segU; iu += 1) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addPlinthAndShadow(
  root: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  radius: number,
  colorHex: string,
  roughness = 0.75
) {
  const shadowTex = createContactShadowTexture();
  const baseGeo = new THREE.CylinderGeometry(radius, radius + 0.1, 0.16, 40);
  const baseMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness, metalness: 0.08 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.08;
  base.receiveShadow = true;
  root.add(base);

  const shadowGeo = new THREE.CircleGeometry(radius * 0.82, 32);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  disposables.push(shadowTex, baseGeo, baseMat, shadowGeo, shadowMat);
}

function makePetalMaterial(
  spec: Species3DSpec,
  bump: THREE.Texture,
  disposables: Array<{ dispose: () => void }>,
  roughness = 0.48
) {
  const map = createPetalTexture(spec.petalBase, spec.petalTip, spec.petalVein);
  const mat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.022,
    roughness,
    metalness: 0.0,
    sheen: 0.5,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(spec.sheenColor),
    side: THREE.DoubleSide,
  });
  disposables.push(map, mat);
  return mat;
}

export function buildSpeciesRig(spec: Species3DSpec): BuiltFlowerRig {
  const root = new THREE.Group();
  const bloomParts: BuiltFlowerRig['bloomParts'] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const bump = createBumpTexture();
  disposables.push(bump);

  if (spec.kind === 'dynamic' && spec.dynamicParams) {
    const dynamicRig = buildDynamicFlowerRig(spec, spec.dynamicParams, {
      bump,
      addPlinthAndShadow,
      buildCuppedPetalGeometry,
      makePetalMaterial,
    });
    return {
      root: dynamicRig.root,
      bloomParts: dynamicRig.bloomParts,
      disposables: [bump, ...dynamicRig.disposables],
    };
  }

  const stemMat = new THREE.MeshStandardMaterial({ color: '#3f6348', roughness: 0.82, metalness: 0.02 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#466f51',
    roughness: 0.68,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#dfa122', roughness: 0.48, metalness: 0.06 });
  disposables.push(stemMat, leafMat, goldMat);

  const dummy = new THREE.Object3D();

  if (spec.kind === 'lotus' || spec.kind === 'blueLotus') {
    const isBlue = spec.kind === 'blueLotus';
    addPlinthAndShadow(root, disposables, 2.1, isBlue ? '#1f3647' : '#22312e', 0.35);

    const padShape = new THREE.Shape();
    padShape.absarc(0, 0, 0.85, 0.2, Math.PI * 2 - 0.2, false);
    padShape.lineTo(0, 0);
    padShape.closePath();
    const padGeo = new THREE.ExtrudeGeometry(padShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 24,
    });
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({
      color: isBlue ? '#2e584a' : '#2f5642',
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    disposables.push(padGeo, padMat);

    const pad1 = new THREE.Mesh(padGeo, padMat);
    pad1.position.set(-0.82, 0.04, 0.6);
    pad1.rotation.y = 0.8;
    pad1.receiveShadow = true;
    root.add(pad1);

    const pad2 = new THREE.Mesh(padGeo, padMat);
    pad2.position.set(0.86, 0.06, -0.45);
    pad2.rotation.y = 3.9;
    pad2.scale.setScalar(0.84);
    pad2.receiveShadow = true;
    root.add(pad2);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.04),
      new THREE.Vector3(0.05, 0.72, 0.02),
      new THREE.Vector3(-0.02, 1.52, 0),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 22, 0.08, 12, false);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = true;
    root.add(stem);
    disposables.push(stemGeo);

    const head = new THREE.Group();
    head.position.set(-0.02, 1.55, 0);
    root.add(head);

    const podGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.14, 0.04),
        new THREE.Vector2(0.28, 0.24),
        new THREE.Vector2(0.35, 0.42),
        new THREE.Vector2(0, 0.44),
      ],
      22
    );
    const pod = new THREE.Mesh(podGeo, goldMat);
    pod.castShadow = true;
    head.add(pod);
    disposables.push(podGeo);

    const seedGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const seedMat = new THREE.MeshStandardMaterial({ color: '#5c4518', roughness: 0.85 });
    const seeds = new THREE.InstancedMesh(seedGeo, seedMat, 13);
    for (let i = 0; i < 13; i += 1) {
      const r = i === 0 ? 0 : i < 5 ? 0.13 : 0.24;
      const a = i === 0 ? 0 : i * 2.39996;
      dummy.position.set(Math.cos(a) * r, 0.435, Math.sin(a) * r);
      dummy.scale.set(1, 0.55, 1);
      dummy.updateMatrix();
      seeds.setMatrixAt(i, dummy.matrix);
    }
    seeds.instanceMatrix.needsUpdate = true;
    seeds.computeBoundingSphere();
    head.add(seeds);
    disposables.push(seedGeo, seedMat);

    const stamenGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.34, 6);
    stamenGeo.translate(0, 0.17, 0);
    const stamens = new THREE.InstancedMesh(stamenGeo, goldMat, 36);
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.25 : 0.31;
      dummy.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r);
      dummy.rotation.set(0, -a + Math.PI / 2, -(0.32 + (i % 2) * 0.16));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      stamens.setMatrixAt(i, dummy.matrix);
    }
    stamens.instanceMatrix.needsUpdate = true;
    stamens.computeBoundingSphere();
    head.add(stamens);
    disposables.push(stamenGeo);

    const petalMat = makePetalMaterial(spec, bump, disposables, 0.48);
    const pInner = buildCuppedPetalGeometry(1.18, isBlue ? 0.46 : 0.62, 0.16, 0.2, 0, isBlue ? 1.8 : 1.3);
    const pOuter = buildCuppedPetalGeometry(1.52, isBlue ? 0.58 : 0.82, 0.18, 0.3, 0.015, isBlue ? 1.9 : 1.15);
    disposables.push(pInner, pOuter);

    const whorls = [
      { count: isBlue ? 8 : 7, r: 0.25, offset: 0, geo: pInner, closed: 0.34, open: 0.72, y: 0.04 },
      { count: isBlue ? 10 : 9, r: 0.31, offset: 0.35, geo: pOuter, closed: 0.58, open: 1.08, y: 0 },
      { count: isBlue ? 12 : 10, r: 0.36, offset: 0.18, geo: pOuter, closed: 0.82, open: 1.36, y: -0.04 },
    ];
    whorls.forEach((w) => {
      for (let i = 0; i < w.count; i += 1) {
        const yaw = (i / w.count) * Math.PI * 2 + w.offset;
        const anchor = new THREE.Group();
        anchor.rotation.y = yaw;
        anchor.position.set(Math.sin(yaw) * w.r, w.y, Math.cos(yaw) * w.r);
        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(w.geo, petalMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        pivot.add(mesh);
        anchor.add(pivot);
        head.add(anchor);
        bloomParts.push({ pivot, closedAngle: w.closed, openAngle: w.open });
      }
    });
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'protea' || spec.kind === 'waratah') {
    const isWaratah = spec.kind === 'waratah';
    addPlinthAndShadow(root, disposables, 2.0, isWaratah ? '#4f4642' : '#6c665d', 0.86);

    const woodyMat = new THREE.MeshStandardMaterial({ color: '#5b4a3a', roughness: 0.9 });
    const stemGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.5, 14);
    const stem = new THREE.Mesh(stemGeo, woodyMat);
    stem.position.y = 0.75;
    stem.castShadow = true;
    root.add(stem);
    disposables.push(woodyMat, stemGeo);

    const leafGeo = buildCuppedPetalGeometry(1.1, 0.62, 0.08, 0.18, 0, 1.15);
    disposables.push(leafGeo);
    [0, 1.55, 3.1, 4.7].forEach((ang, i) => {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(0, 0.55 + i * 0.22, 0);
      leaf.rotation.set(0.95, ang, 0);
      leaf.castShadow = true;
      root.add(leaf);
    });

    const head = new THREE.Group();
    head.position.set(0, 1.5, 0);
    root.add(head);

    const coneGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.75, 0.08),
        new THREE.Vector2(0.82, 0.36),
        new THREE.Vector2(0.68, 0.72),
        new THREE.Vector2(0.38, 0.96),
        new THREE.Vector2(0, 1.06),
      ],
      26
    );
    const coneMat = new THREE.MeshStandardMaterial({
      color: isWaratah ? '#9c2227' : '#e0d3d7',
      roughness: 0.75,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.castShadow = true;
    head.add(cone);
    disposables.push(coneGeo, coneMat);

    const needleGeo = new THREE.ConeGeometry(0.036, isWaratah ? 0.44 : 0.38, 5);
    needleGeo.translate(0, 0.2, 0);
    const needleMat = new THREE.MeshStandardMaterial({
      color: isWaratah ? '#cf3f42' : '#f0e7ea',
      roughness: 0.55,
    });
    const needles = new THREE.InstancedMesh(needleGeo, needleMat, 96);
    for (let i = 0; i < 96; i += 1) {
      const t = i / 96;
      const phi = Math.acos(1 - t * 0.85);
      const theta = i * 2.39996;
      const r = 0.76 * Math.sin(phi);
      const y = 0.12 + 0.88 * Math.cos(phi);
      dummy.position.set(Math.cos(theta) * r * 0.88, y, Math.sin(theta) * r * 0.88);
      dummy.lookAt(dummy.position.x * 2, dummy.position.y + 1.4, dummy.position.z * 2);
      dummy.rotateX(Math.PI / 2);
      dummy.scale.setScalar(0.85 + (i % 4) * 0.08);
      dummy.updateMatrix();
      needles.setMatrixAt(i, dummy.matrix);
    }
    needles.instanceMatrix.needsUpdate = true;
    needles.computeBoundingSphere();
    head.add(needles);
    disposables.push(needleGeo, needleMat);

    const bractMat = makePetalMaterial(spec, bump, disposables, 0.58);
    const bGeo = buildCuppedPetalGeometry(1.48, 0.54, 0.13, 0.1, 0, 1.5);
    disposables.push(bGeo);

    [
      { count: 14, r: 0.72, y: 0.06, offset: 0, closed: 0.26, open: 0.6 },
      { count: 12, r: 0.78, y: -0.02, offset: 0.26, closed: 0.58, open: 0.96 },
    ].forEach((ring) => {
      for (let i = 0; i < ring.count; i += 1) {
        const yaw = (i / ring.count) * Math.PI * 2 + ring.offset;
        const anchor = new THREE.Group();
        anchor.rotation.y = yaw;
        anchor.position.set(Math.sin(yaw) * ring.r, ring.y, Math.cos(yaw) * ring.r);
        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(bGeo, bractMat);
        mesh.castShadow = true;
        pivot.add(mesh);
        anchor.add(pivot);
        head.add(anchor);
        bloomParts.push({ pivot, closedAngle: ring.closed, openAngle: ring.open });
      }
    });
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'sakura') {
    addPlinthAndShadow(root, disposables, 1.9, '#4c4643', 0.85);
    const barkMat = new THREE.MeshStandardMaterial({ color: '#4d3632', roughness: 0.92 });
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.7, 0.0, 0),
      new THREE.Vector3(-0.25, 0.85, 0.12),
      new THREE.Vector3(0.15, 1.55, -0.05),
      new THREE.Vector3(0.85, 2.05, 0.12),
    ]);
    const branchGeo = new THREE.TubeGeometry(branchCurve, 26, 0.068, 10, false);
    const branch = new THREE.Mesh(branchGeo, barkMat);
    branch.castShadow = true;
    root.add(branch);
    disposables.push(barkMat, branchGeo);

    const petalMat = makePetalMaterial(spec, bump, disposables, 0.44);
    const pGeo = buildCuppedPetalGeometry(0.66, 0.54, 0.1, 0.1, 0.02, 0.95, true);
    const centerGeo = new THREE.SphereGeometry(0.1, 10, 10);
    const stamenGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.24, 5);
    stamenGeo.translate(0, 0.12, 0);
    disposables.push(pGeo, centerGeo, stamenGeo);

    const clusters: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: number }> = [
      { pos: [-0.08, 1.52, 0.22], rot: [0.6, 0.2, 0.1], scale: 1.2 },
      { pos: [0.46, 1.88, 0.2], rot: [0.5, -0.35, -0.25], scale: 1.0 },
      { pos: [-0.46, 1.15, 0.24], rot: [0.75, 0.45, 0.3], scale: 0.92 },
    ];

    clusters.forEach((cl) => {
      const f = new THREE.Group();
      f.position.set(...cl.pos);
      f.rotation.set(...cl.rot);
      f.scale.setScalar(cl.scale);
      const center = new THREE.Mesh(centerGeo, goldMat);
      f.add(center);
      const stamens = new THREE.InstancedMesh(stamenGeo, goldMat, 14);
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * 0.07, 0.03, Math.sin(a) * 0.07);
        dummy.rotation.set(0, -a + Math.PI / 2, -0.45);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stamens.setMatrixAt(i, dummy.matrix);
      }
      stamens.instanceMatrix.needsUpdate = true;
      stamens.computeBoundingSphere();
      f.add(stamens);

      for (let p = 0; p < 5; p += 1) {
        const yaw = (p / 5) * Math.PI * 2;
        const anchor = new THREE.Group();
        anchor.rotation.y = yaw;
        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(pGeo, petalMat);
        mesh.castShadow = true;
        pivot.add(mesh);
        anchor.add(pivot);
        f.add(anchor);
        bloomParts.push({ pivot, closedAngle: 0.6, openAngle: 1.24 });
      }
      root.add(f);
    });
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'crocus') {
    addPlinthAndShadow(root, disposables, 1.85, '#59534c', 0.88);
    const bladeGeo = buildCuppedPetalGeometry(1.7, 0.09, 0.02, 0.2, 0, 1.8);
    disposables.push(bladeGeo);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, leafMat);
      blade.position.set(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
      blade.rotation.set(0.28 + (i % 2) * 0.16, a, 0);
      root.add(blade);
    }

    const stemGeo = new THREE.CylinderGeometry(0.06, 0.075, 1.0, 10);
    const stem = new THREE.Mesh(stemGeo, leafMat);
    stem.position.y = 0.5;
    root.add(stem);
    disposables.push(stemGeo);

    const head = new THREE.Group();
    head.position.set(0, 0.96, 0);
    root.add(head);

    const petalMat = makePetalMaterial(spec, bump, disposables, 0.44);
    const pGeo = buildCuppedPetalGeometry(1.42, 0.72, 0.2, 0.12, 0.015, 1.25);
    disposables.push(pGeo);
    for (let i = 0; i < 6; i += 1) {
      const yaw = (i / 6) * Math.PI * 2;
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      anchor.position.set(Math.sin(yaw) * 0.1, (i % 2) * 0.03, Math.cos(yaw) * 0.1);
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(pGeo, petalMat);
      mesh.castShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.22, openAngle: 0.74 });
    }

    // Vivid crimson saffron stigmas
    const stigmaMat = new THREE.MeshStandardMaterial({ color: '#c41e1a', roughness: 0.55 });
    disposables.push(stigmaMat);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.05, 0),
        new THREE.Vector3(Math.cos(a) * 0.18, 0.55, Math.sin(a) * 0.18),
        new THREE.Vector3(Math.cos(a) * 0.58, 0.85, Math.sin(a) * 0.58),
      ]);
      const sg = new THREE.TubeGeometry(curve, 16, 0.025, 6, false);
      head.add(new THREE.Mesh(sg, stigmaMat));
      disposables.push(sg);
    }
    const antherGeo = new THREE.CylinderGeometry(0.035, 0.028, 0.45, 8);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.52;
      const anther = new THREE.Mesh(antherGeo, goldMat);
      anther.position.set(Math.cos(a) * 0.14, 0.36, Math.sin(a) * 0.14);
      anther.rotation.set(0.15, a, 0.15);
      head.add(anther);
    }
    disposables.push(antherGeo);
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'edelweiss') {
    addPlinthAndShadow(root, disposables, 1.9, '#646864', 0.9);
    const stemGeo = new THREE.CylinderGeometry(0.055, 0.07, 1.28, 10);
    const stem = new THREE.Mesh(stemGeo, leafMat);
    stem.position.y = 0.64;
    root.add(stem);
    disposables.push(stemGeo);

    const head = new THREE.Group();
    head.position.set(0, 1.28, 0);
    head.rotation.x = 0.2;
    root.add(head);

    const petalMat = makePetalMaterial(spec, bump, disposables, 0.92);
    const rayGeo = buildCuppedPetalGeometry(1.18, 0.34, 0.05, 0.08, 0, 1.65);
    disposables.push(rayGeo);
    for (let i = 0; i < 10; i += 1) {
      const yaw = (i / 10) * Math.PI * 2;
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(rayGeo, petalMat);
      mesh.scale.setScalar(i % 2 === 0 ? 1 : 0.78);
      mesh.castShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.75, openAngle: 1.48 });
    }

    const floretGeo = new THREE.SphereGeometry(0.13, 12, 12);
    disposables.push(floretGeo);
    [
      [0, 0.08, 0],
      [0.18, 0.05, 0],
      [-0.18, 0.05, 0],
      [0, 0.05, 0.18],
      [0, 0.05, -0.18],
      [0.13, 0.04, 0.13],
      [-0.13, 0.04, -0.13],
    ].forEach(([fx, fy, fz]) => {
      const f = new THREE.Mesh(floretGeo, goldMat);
      f.position.set(fx, fy, fz);
      head.add(f);
    });
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'orchid') {
    addPlinthAndShadow(root, disposables, 1.85, '#303b34', 0.85);
    const barkMat = new THREE.MeshStandardMaterial({ color: '#42362d', roughness: 0.92 });
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 0, 0),
      new THREE.Vector3(-0.22, 0.95, 0.08),
      new THREE.Vector3(0, 1.65, 0.02),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 20, 0.045, 8, false);
    root.add(new THREE.Mesh(stemGeo, barkMat));
    disposables.push(barkMat, stemGeo);

    const head = new THREE.Group();
    head.position.set(0, 1.65, 0.06);
    head.rotation.x = Math.PI / 2;
    root.add(head);

    const petalMat = makePetalMaterial(spec, bump, disposables, 0.36);
    const sepalGeo = buildCuppedPetalGeometry(0.95, 0.3, 0.08, 0.16, 0.015, 1.5);
    const ribbonGeo = buildCuppedPetalGeometry(1.55, 0.24, 0.04, 0.35, 0.03, 1.85);
    const lipGeo = new THREE.SphereGeometry(0.16, 12, 12);
    lipGeo.scale(1.1, 0.7, 1.4);
    disposables.push(sepalGeo, ribbonGeo, lipGeo);

    head.add(new THREE.Mesh(lipGeo, petalMat));
    [0.5, -0.5, 1.75, -1.75].forEach((yaw) => {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      pivot.add(new THREE.Mesh(sepalGeo, petalMat));
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.9, openAngle: 1.4 });
    });
    [2.75, -2.75].forEach((yaw) => {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      pivot.add(new THREE.Mesh(ribbonGeo, petalMat));
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 1.1, openAngle: 1.52 });
    });
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'strelitzia') {
    addPlinthAndShadow(root, disposables, 2.0, '#4f4a43', 0.85);
    const stemGeo = new THREE.CylinderGeometry(0.085, 0.115, 1.75, 12);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(-0.22, 0.875, 0);
    stem.rotation.z = -0.08;
    root.add(stem);
    disposables.push(stemGeo);

    const head = new THREE.Group();
    head.position.set(-0.15, 1.68, 0);
    root.add(head);

    // Horizontal boat-shaped spathe
    const spatheGeo = buildCuppedPetalGeometry(1.55, 0.56, 0.24, 0.12, 0, 1.55);
    const spathe = new THREE.Mesh(spatheGeo, leafMat);
    spathe.rotation.set(0, 0, -Math.PI / 2 + 0.18);
    spathe.position.set(-0.08, 0.05, 0);
    spathe.castShadow = true;
    head.add(spathe);
    disposables.push(spatheGeo);

    const orangeMat = makePetalMaterial(spec, bump, disposables, 0.42);
    const cobaltMat = new THREE.MeshPhysicalMaterial({
      color: '#2e5899',
      roughness: 0.36,
      sheen: 0.5,
      sheenColor: new THREE.Color('#7ca8e8'),
      side: THREE.DoubleSide,
    });
    const spikeGeo = buildCuppedPetalGeometry(1.22, 0.26, 0.08, 0.12, 0, 1.85);
    disposables.push(cobaltMat, spikeGeo);

    [
      { x: 0.1, rot: -0.18, mat: orangeMat },
      { x: 0.26, rot: -0.4, mat: orangeMat },
      { x: 0.42, rot: -0.64, mat: orangeMat },
      { x: 0.34, rot: -0.82, mat: cobaltMat },
    ].forEach((s) => {
      const pivot = new THREE.Group();
      pivot.position.set(s.x, 0.14, 0);
      const mesh = new THREE.Mesh(spikeGeo, s.mat);
      mesh.castShadow = true;
      pivot.add(mesh);
      head.add(pivot);
      bloomParts.push({ pivot, closedAngle: 0.02, openAngle: -s.rot });
    });
    return { root, bloomParts, disposables };
  }

  if (spec.kind === 'puya') {
    addPlinthAndShadow(root, disposables, 2.0, '#5c5b55', 0.9);
    const spikeMat = new THREE.MeshStandardMaterial({ color: '#788a7a', roughness: 0.78, side: THREE.DoubleSide });
    const leafGeo = buildCuppedPetalGeometry(1.28, 0.22, 0.04, 0.26, 0, 1.9);
    disposables.push(spikeMat, leafGeo);

    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, spikeMat);
      leaf.position.set(0, 0.12, 0);
      leaf.rotation.set(0.85 + (i % 2) * 0.25, a, 0);
      root.add(leaf);
    }

    const stalkGeo = new THREE.CylinderGeometry(0.08, 0.16, 2.9, 14);
    const stalk = new THREE.Mesh(stalkGeo, leafMat);
    stalk.position.y = 1.45;
    stalk.castShadow = true;
    root.add(stalk);
    disposables.push(stalkGeo);

    const floretMat = makePetalMaterial(spec, bump, disposables, 0.55);
    const floretGeo = new THREE.SphereGeometry(0.11, 10, 10);
    floretGeo.scale(1.3, 0.85, 0.9);
    const count = 88;
    const florets = new THREE.InstancedMesh(floretGeo, floretMat, count);
    for (let i = 0; i < count; i += 1) {
      const t = i / count;
      const y = 1.15 + t * 1.95;
      const radius = 0.42 * (1 - t * 0.65);
      const a = i * 2.39996;
      dummy.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
      dummy.rotation.set(0, -a, 0.25);
      dummy.scale.setScalar(1.05 - t * 0.4);
      dummy.updateMatrix();
      florets.setMatrixAt(i, dummy.matrix);
    }
    florets.instanceMatrix.needsUpdate = true;
    florets.computeBoundingSphere();
    root.add(florets);
    disposables.push(floretGeo);
    return { root, bloomParts, disposables };
  }

  // Default: Poppy / California Poppy
  const isCal = spec.kind === 'californiaPoppy';
  addPlinthAndShadow(root, disposables, 2.0, isCal ? '#736c61' : '#585c58', 0.88);

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.12, 0.82, 0.06),
    new THREE.Vector3(0.05, 1.72, 0),
    new THREE.Vector3(0.1, 2.1, 0.05),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 24, 0.065, 10, false);
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.castShadow = true;
  root.add(stem);
  disposables.push(stemGeo);

  const leafGeo = buildCuppedPetalGeometry(1.18, 0.48, 0.08, 0.34, 0.04, 1.45);
  disposables.push(leafGeo);
  [0.2, 2.2, 4.2].forEach((ang, i) => {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(0, 0.32 + i * 0.14, 0);
    leaf.rotation.set(1.05, ang, 0.12);
    leaf.castShadow = true;
    root.add(leaf);
  });

  const head = new THREE.Group();
  head.position.set(0.1, 2.1, 0.05);
  head.rotation.x = 0.25;
  root.add(head);

  const ovaryGeo = new THREE.SphereGeometry(0.22, 16, 12);
  ovaryGeo.scale(1, 1.15, 1);
  const ovaryMat = new THREE.MeshStandardMaterial({ color: isCal ? '#a87d1a' : '#89a34c', roughness: 0.72 });
  const ovary = new THREE.Mesh(ovaryGeo, ovaryMat);
  ovary.position.y = 0.14;
  head.add(ovary);
  disposables.push(ovaryGeo, ovaryMat);

  const antherGeo = new THREE.CapsuleGeometry(0.024, 0.065, 4, 6);
  const anthers = new THREE.InstancedMesh(antherGeo, goldMat, 48);
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const r = 0.22 + (i % 3) * 0.06;
    dummy.position.set(Math.cos(a) * r, 0.12 + (i % 3) * 0.05, Math.sin(a) * r);
    dummy.rotation.set(i % 2 === 0 ? 0.35 : -0.2, a, 0.45);
    dummy.scale.setScalar(0.9);
    dummy.updateMatrix();
    anthers.setMatrixAt(i, dummy.matrix);
  }
  anthers.instanceMatrix.needsUpdate = true;
  anthers.computeBoundingSphere();
  head.add(anthers);
  disposables.push(antherGeo);

  const petalMat = makePetalMaterial(spec, bump, disposables, isCal ? 0.38 : 0.54);
  const petalCount = isCal ? 4 : 6;
  const pGeo = buildCuppedPetalGeometry(1.48, isCal ? 1.48 : 1.32, 0.26, 0.14, isCal ? 0.04 : 0.075, 0.9);
  disposables.push(pGeo);
  for (let i = 0; i < petalCount; i += 1) {
    const yaw = (i / petalCount) * Math.PI * 2 + (i % 2) * 0.08;
    const anchor = new THREE.Group();
    anchor.rotation.y = yaw;
    anchor.position.set(Math.sin(yaw) * 0.15, (i % 2) * 0.04, Math.cos(yaw) * 0.15);
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(pGeo, petalMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pivot.add(mesh);
    anchor.add(pivot);
    head.add(anchor);
    bloomParts.push({
      pivot,
      closedAngle: 0.42 + (i % 2) * 0.1,
      openAngle: 1.08 + (i % 2) * 0.12,
    });
  }

  return { root, bloomParts, disposables };
}

export function applyBloomAmount(rig: BuiltFlowerRig, amount: number): void {
  const clamped = Math.max(0, Math.min(1, amount));
  for (const part of rig.bloomParts) {
    part.pivot.rotation.x = THREE.MathUtils.lerp(part.closedAngle, part.openAngle, clamped);
  }
}

export function disposeBuiltRig(rig: BuiltFlowerRig): void {
  rig.disposables.forEach((d) => d.dispose());
}
