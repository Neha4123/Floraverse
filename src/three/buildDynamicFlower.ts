import * as THREE from 'three';
import type { Species3DSpec } from './flowerSpecs';
import type { DynamicFlowerParams, LeafShape } from './dynamicFlowerProfile';

export interface DynamicBuildHelpers {
  bump: THREE.Texture;
  addPlinthAndShadow: (
    root: THREE.Group,
    disposables: Array<{ dispose: () => void }>,
    radius: number,
    colorHex: string,
    roughness?: number
  ) => void;
  buildCuppedPetalGeometry: (
    length: number,
    maxWidth: number,
    cupDepth: number,
    curlOut: number,
    ruffle: number,
    pointedness?: number,
    notchTip?: boolean,
    segU?: number,
    segV?: number
  ) => THREE.BufferGeometry;
  makePetalMaterial: (
    spec: Species3DSpec,
    bump: THREE.Texture,
    disposables: Array<{ dispose: () => void }>,
    roughness?: number
  ) => THREE.MeshPhysicalMaterial;
}

export interface DynamicBuildResult {
  root: THREE.Group;
  bloomParts: Array<{ pivot: THREE.Object3D; closedAngle: number; openAngle: number }>;
  disposables: Array<{ dispose: () => void }>;
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildLeafGeometry(
  shape: LeafShape,
  length: number,
  width: number,
  buildCuppedPetalGeometry: DynamicBuildHelpers['buildCuppedPetalGeometry']
): THREE.BufferGeometry {
  switch (shape) {
    case 'linear':
      return buildCuppedPetalGeometry(length * 1.35, width * 0.42, 0.025, 0.24, 0, 1.9, false, 4, 8);
    case 'lance':
      return buildCuppedPetalGeometry(length * 1.15, width * 0.72, 0.05, 0.22, 0, 1.55, false, 5, 8);
    case 'round':
      return buildCuppedPetalGeometry(length * 0.85, width * 1.55, 0.07, 0.14, 0.01, 0.85, false, 6, 8);
    case 'lobed':
      return buildCuppedPetalGeometry(length * 0.96, width * 1.38, 0.08, 0.18, 0.055, 0.92, true, 6, 9);
    case 'ovate':
    default:
      return buildCuppedPetalGeometry(length, width * 1.12, 0.06, 0.2, 0.01, 1.15, false, 5, 8);
  }
}

function buildCenterStructure(
  head: THREE.Group,
  params: DynamicFlowerParams,
  disposables: Array<{ dispose: () => void }>,
  dummy: THREE.Object3D
) {
  const centerMat = new THREE.MeshStandardMaterial({
    color: params.centerColor,
    roughness: 0.62,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: params.centerAccentColor,
    roughness: 0.72,
    metalness: 0.04,
  });
  disposables.push(centerMat, accentMat);

  if (params.centerType === 'discFloret') {
    const r = Math.max(0.2, params.centerRadius);
    const domeGeo = new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    domeGeo.scale(1, 0.42, 1);
    const dome = new THREE.Mesh(domeGeo, accentMat);
    dome.position.y = -0.02;
    head.add(dome);
    disposables.push(domeGeo);

    const count = 42;
    const floretGeo = new THREE.SphereGeometry(r * 0.11, 5, 5);
    const florets = new THREE.InstancedMesh(floretGeo, centerMat, count);
    for (let i = 0; i < count; i += 1) {
      const t = Math.sqrt((i + 0.5) / count);
      const ang = i * 2.39996;
      const rr = t * r * 0.92;
      const domeY = Math.cos(t * 1.15) * r * 0.42;
      dummy.position.set(Math.cos(ang) * rr, Math.max(0.02, domeY), Math.sin(ang) * rr);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(0.8 + (1 - t) * 0.35);
      dummy.updateMatrix();
      florets.setMatrixAt(i, dummy.matrix);
    }
    florets.instanceMatrix.needsUpdate = true;
    florets.computeBoundingSphere();
    head.add(florets);
    disposables.push(floretGeo);
    return;
  }

  if (params.centerType === 'cone') {
    const r = Math.max(0.18, params.centerRadius);
    const coneGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(r * 0.95, 0.05),
        new THREE.Vector2(r, r * 0.42),
        new THREE.Vector2(r * 0.78, r * 0.95),
        new THREE.Vector2(r * 0.4, r * 1.25),
        new THREE.Vector2(0, r * 1.35),
      ],
      18
    );
    const cone = new THREE.Mesh(coneGeo, accentMat);
    cone.castShadow = true;
    head.add(cone);
    disposables.push(coneGeo);

    const pipCount = Math.min(54, Math.max(24, Math.round(r * 90)));
    const pipGeo = new THREE.ConeGeometry(r * 0.06, r * 0.28, 4);
    pipGeo.translate(0, r * 0.14, 0);
    const pips = new THREE.InstancedMesh(pipGeo, centerMat, pipCount);
    for (let i = 0; i < pipCount; i += 1) {
      const t = i / pipCount;
      const phi = Math.acos(1 - t * 0.85);
      const theta = i * 2.39996;
      const rr = r * 0.95 * Math.sin(phi);
      const y = 0.04 + r * 1.15 * Math.cos(phi);
      dummy.position.set(Math.cos(theta) * rr, y, Math.sin(theta) * rr);
      dummy.lookAt(dummy.position.x * 2, dummy.position.y + 1.2, dummy.position.z * 2);
      dummy.rotateX(Math.PI / 2);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.1);
      dummy.updateMatrix();
      pips.setMatrixAt(i, dummy.matrix);
    }
    pips.instanceMatrix.needsUpdate = true;
    pips.computeBoundingSphere();
    head.add(pips);
    disposables.push(pipGeo);
    return;
  }

  if (params.centerType === 'column') {
    const r = Math.max(0.11, params.centerRadius);
    const colGeo = new THREE.CylinderGeometry(r * 0.42, r * 0.6, r * 2.2, 10);
    const col = new THREE.Mesh(colGeo, accentMat);
    col.position.y = r * 0.95;
    head.add(col);
    const tipGeo = new THREE.SphereGeometry(r * 0.52, 10, 8);
    const tip = new THREE.Mesh(tipGeo, centerMat);
    tip.position.y = r * 2.05;
    head.add(tip);
    disposables.push(colGeo, tipGeo);
    return;
  }

  if (params.centerType === 'pistilCluster') {
    const r = Math.max(0.08, params.centerRadius);
    const bulbGeo = new THREE.SphereGeometry(r * 0.65, 10, 8);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const m = new THREE.Mesh(bulbGeo, i === 0 ? accentMat : centerMat);
      m.position.set(i === 0 ? 0 : Math.cos(a) * r * 0.62, i === 0 ? r * 0.55 : r * 0.25, i === 0 ? 0 : Math.sin(a) * r * 0.62);
      head.add(m);
    }
    disposables.push(bulbGeo);
    return;
  }

  // Default: stamenRing
  const r = Math.max(0.12, params.centerRadius);
  const ovaryGeo = new THREE.SphereGeometry(r * 0.62, 12, 10);
  const ovary = new THREE.Mesh(ovaryGeo, accentMat);
  ovary.position.y = r * 0.35;
  head.add(ovary);

  const count = Math.min(28, Math.max(12, Math.round(r * 85)));
  const filGeo = new THREE.CylinderGeometry(0.011, 0.008, r * 1.45, 5);
  filGeo.translate(0, r * 0.72, 0);
  const antherGeo = new THREE.SphereGeometry(0.028, 6, 5);
  const fils = new THREE.InstancedMesh(filGeo, accentMat, count);
  const anthers = new THREE.InstancedMesh(antherGeo, centerMat, count);
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const rr = r * (0.68 + (i % 2) * 0.22);
    const tilt = 0.26 + (i % 3) * 0.1;
    dummy.position.set(Math.cos(a) * rr, 0.05, Math.sin(a) * rr);
    dummy.rotation.set(0, -a + Math.PI / 2, -tilt);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fils.setMatrixAt(i, dummy.matrix);

    const tipDist = rr + Math.sin(tilt) * r * 1.45;
    const tipY = 0.05 + Math.cos(tilt) * r * 1.45;
    dummy.position.set(Math.cos(a) * tipDist, tipY, Math.sin(a) * tipDist);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(1.2, 0.75, 0.85);
    dummy.updateMatrix();
    anthers.setMatrixAt(i, dummy.matrix);
  }
  fils.instanceMatrix.needsUpdate = true;
  anthers.instanceMatrix.needsUpdate = true;
  fils.computeBoundingSphere();
  anthers.computeBoundingSphere();
  head.add(fils, anthers);
  disposables.push(ovaryGeo, filGeo, antherGeo);
}

function addLeavesToStem(
  root: THREE.Group,
  stemCurve: THREE.CatmullRomCurve3,
  params: DynamicFlowerParams,
  leafMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
  buildCuppedPetalGeometry: DynamicBuildHelpers['buildCuppedPetalGeometry']
) {
  if (params.leafCount <= 0) return;

  const leafGeo = buildLeafGeometry(
    params.leafShape,
    params.leafLength,
    params.leafWidth,
    buildCuppedPetalGeometry
  );
  disposables.push(leafGeo);

  for (let i = 0; i < params.leafCount; i += 1) {
    let t = 0.22;
    let yaw = 0;
    let tilt = 1.0;
    let scale = 1.0;

    if (params.leafArrangement === 'basal') {
      t = 0.08 + (i % 2) * 0.04;
      yaw = (i / params.leafCount) * Math.PI * 2;
      tilt = 0.86 + (i % 2) * 0.22;
      scale = 0.92 + (i % 3) * 0.1;
    } else if (params.leafArrangement === 'opposite') {
      const pairIndex = Math.floor(i / 2);
      const totalPairs = Math.max(1, Math.ceil(params.leafCount / 2));
      t = 0.22 + (pairIndex / Math.max(1, totalPairs)) * 0.48;
      yaw = pairIndex * (Math.PI / 2) + (i % 2 === 0 ? 0 : Math.PI);
      tilt = 1.02 - pairIndex * 0.06;
      scale = 1.02 - pairIndex * 0.08;
    } else if (params.leafArrangement === 'whorled') {
      const ring = Math.floor(i / 3);
      t = 0.28 + ring * 0.24;
      yaw = ((i % 3) / 3) * Math.PI * 2 + ring * 0.55;
      tilt = 1.04 - ring * 0.08;
      scale = 0.96 - ring * 0.1;
    } else {
      // alternate
      t = 0.2 + (i / Math.max(1, params.leafCount)) * 0.52;
      yaw = i * 2.39996;
      tilt = 1.02 - t * 0.12;
      scale = 1.04 - t * 0.22;
    }

    const pt = stemCurve.getPoint(Math.min(0.82, Math.max(0.05, t)));
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.copy(pt);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.set(tilt, yaw, 0);
    leaf.scale.setScalar(Math.max(0.55, scale));
    leaf.castShadow = true;
    root.add(leaf);
  }
}

export function buildDynamicFlowerRig(
  spec: Species3DSpec,
  params: DynamicFlowerParams,
  helpers: DynamicBuildHelpers
): DynamicBuildResult {
  const root = new THREE.Group();
  const bloomParts: DynamicBuildResult['bloomParts'] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const rng = makeSeededRng(params.seed);
  const dummy = new THREE.Object3D();

  const plinthRadius = params.archetype === 'lotus' ? 2.05 : params.archetype === 'cluster' ? 1.95 : 1.9;
  helpers.addPlinthAndShadow(
    root,
    disposables,
    plinthRadius,
    params.archetype === 'lotus' ? '#243a44' : params.plinthColor,
    params.archetype === 'lotus' ? 0.36 : 0.86
  );

  const stemMat = new THREE.MeshStandardMaterial({
    color: params.stemColor,
    roughness: 0.82,
    metalness: 0.02,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: params.leafColor,
    roughness: 0.66,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  disposables.push(stemMat, leafMat);

  const petalMat = helpers.makePetalMaterial(spec, helpers.bump, disposables, params.petalRoughness);

  // Subtle curved organic stem
  const swayX = (rng() - 0.5) * 0.22;
  const swayZ = (rng() - 0.5) * 0.14;
  const headX = swayX * 0.7;
  const headZ = swayZ * 0.7;
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(swayX, params.stemHeight * 0.42, params.stemCurve),
    new THREE.Vector3(-swayX * 0.35, params.stemHeight * 0.76, -params.stemCurve * 0.4),
    new THREE.Vector3(headX, params.stemHeight, headZ),
  ]);

  if (params.archetype === 'succulent' && params.stemThickness >= 0.18) {
    // Ribbed cactus column base
    const cactusGeo = new THREE.CylinderGeometry(
      params.stemThickness * 0.92,
      params.stemThickness * 1.15,
      params.stemHeight,
      14,
      1
    );
    const cactus = new THREE.Mesh(cactusGeo, stemMat);
    cactus.position.y = params.stemHeight * 0.5;
    cactus.castShadow = true;
    root.add(cactus);
    disposables.push(cactusGeo);
    const ribGeo = new THREE.CylinderGeometry(0.04, 0.05, params.stemHeight * 0.94, 6);
    const ribs = new THREE.InstancedMesh(ribGeo, leafMat, 8);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * params.stemThickness * 0.92, params.stemHeight * 0.5, Math.sin(a) * params.stemThickness * 0.92);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ribs.setMatrixAt(i, dummy.matrix);
    }
    ribs.instanceMatrix.needsUpdate = true;
    ribs.computeBoundingSphere();
    root.add(ribs);
    disposables.push(ribGeo);
  } else {
    const stemGeo = new THREE.TubeGeometry(stemCurve, 18, params.stemThickness, 8, false);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = true;
    root.add(stem);
    disposables.push(stemGeo);
  }

  // Aquatic pads for lotus / water-lily archetype
  if (params.archetype === 'lotus') {
    const padShape = new THREE.Shape();
    padShape.absarc(0, 0, 0.78, 0.22, Math.PI * 2 - 0.22, false);
    padShape.lineTo(0, 0);
    padShape.closePath();
    const padGeo = new THREE.ExtrudeGeometry(padShape, {
      depth: 0.028,
      bevelEnabled: false,
      curveSegments: 18,
    });
    padGeo.rotateX(-Math.PI / 2);
    const pad1 = new THREE.Mesh(padGeo, leafMat);
    pad1.position.set(-0.78, 0.04, 0.54);
    pad1.rotation.y = 0.75;
    pad1.receiveShadow = true;
    const pad2 = new THREE.Mesh(padGeo, leafMat);
    pad2.position.set(0.82, 0.055, -0.4);
    pad2.rotation.y = 3.7;
    pad2.scale.setScalar(0.8);
    pad2.receiveShadow = true;
    root.add(pad1, pad2);
    disposables.push(padGeo);
  } else {
    addLeavesToStem(root, stemCurve, params, leafMat, disposables, helpers.buildCuppedPetalGeometry);
  }

  // Calyx / receptacle
  const head = new THREE.Group();
  head.position.set(
    params.archetype === 'succulent' && params.stemThickness >= 0.18 ? 0 : headX,
    params.stemHeight,
    params.archetype === 'succulent' && params.stemThickness >= 0.18 ? 0 : headZ
  );
  head.rotation.x = params.tiltAngle;
  root.add(head);

  const sepalGeo = helpers.buildCuppedPetalGeometry(0.46, 0.22, 0.06, 0.12, 0, 1.5, false, 4, 6);
  disposables.push(sepalGeo);
  if (params.archetype !== 'spiky' && params.archetype !== 'cluster') {
    for (let i = 0; i < 5; i += 1) {
      const yaw = (i / 5) * Math.PI * 2 + 0.31;
      const sepal = new THREE.Mesh(sepalGeo, leafMat);
      sepal.rotation.order = 'YXZ';
      sepal.rotation.set(1.22, yaw, 0);
      sepal.position.y = -0.02;
      head.add(sepal);
    }
  }

  // ===== Archetype-Specific Floral Head =====

  if (params.archetype === 'cluster') {
    const floretCount = 7;
    const pedicelGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.56, 5);
    pedicelGeo.translate(0, 0.28, 0);
    const pGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength,
      params.petalWidth,
      params.petalCupDepth,
      params.petalCurlOut,
      params.petalRuffle,
      params.petalPointedness,
      params.petalNotch,
      5,
      7
    );
    const centerGeo = new THREE.SphereGeometry(0.065, 7, 6);
    const centerMat = new THREE.MeshStandardMaterial({ color: params.centerColor, roughness: 0.62 });
    disposables.push(pedicelGeo, pGeo, centerGeo, centerMat);

    for (let c = 0; c < floretCount; c += 1) {
      const isCenter = c === 0;
      const ang = isCenter ? 0 : ((c - 1) / (floretCount - 1)) * Math.PI * 2;
      const spread = isCenter ? 0 : 0.48;
      const ped = new THREE.Mesh(pedicelGeo, stemMat);
      ped.rotation.order = 'YXZ';
      ped.rotation.set(spread, ang, 0);
      ped.scale.y = isCenter ? 1.0 : 0.92;
      head.add(ped);

      const subHead = new THREE.Group();
      const dist = isCenter ? 0 : Math.sin(spread) * 0.52;
      const h = isCenter ? 0.56 : Math.cos(spread) * 0.52;
      subHead.position.set(Math.sin(ang) * dist, h, Math.cos(ang) * dist);
      subHead.rotation.order = 'YXZ';
      subHead.rotation.set(spread * 0.7, ang, 0);
      head.add(subHead);

      subHead.add(new THREE.Mesh(centerGeo, centerMat));
      for (let p = 0; p < params.petalCount; p += 1) {
        const yaw = (p / params.petalCount) * Math.PI * 2;
        const anchor = new THREE.Group();
        anchor.rotation.y = yaw;
        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(pGeo, petalMat);
        mesh.castShadow = true;
        pivot.add(mesh);
        anchor.add(pivot);
        subHead.add(anchor);
        bloomParts.push({
          pivot,
          closedAngle: params.closedAngle,
          openAngle: params.openAngle,
        });
      }
    }
    return { root, bloomParts, disposables };
  }

  if (params.archetype === 'spiky') {
    const spikeHeight = 1.25;
    const stalkGeo = new THREE.CylinderGeometry(0.025, params.stemThickness * 0.95, spikeHeight, 8);
    stalkGeo.translate(0, spikeHeight * 0.5 - 0.1, 0);
    const stalk = new THREE.Mesh(stalkGeo, stemMat);
    head.add(stalk);
    disposables.push(stalkGeo);

    const pGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength,
      params.petalWidth,
      params.petalCupDepth,
      params.petalCurlOut,
      params.petalRuffle,
      params.petalPointedness,
      false,
      4,
      6
    );
    const centerGeo = new THREE.SphereGeometry(0.052, 6, 5);
    const centerMat = new THREE.MeshStandardMaterial({ color: params.centerColor, roughness: 0.6 });
    disposables.push(pGeo, centerGeo, centerMat);

    const total = 18;
    for (let i = 0; i < total; i += 1) {
      const t = i / (total - 1);
      const y = -0.02 + t * (spikeHeight - 0.18);
      const yaw = i * 2.39996;
      const floretScale = 1.08 - t * 0.48;
      const anchor = new THREE.Group();
      anchor.position.set(Math.cos(yaw) * 0.055, y, Math.sin(yaw) * 0.055);
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(pGeo, petalMat);
      mesh.scale.setScalar(floretScale);
      mesh.castShadow = true;
      pivot.add(mesh);

      const dot = new THREE.Mesh(centerGeo, centerMat);
      dot.position.set(0, 0.06 * floretScale, 0.05 * floretScale);
      dot.scale.setScalar(floretScale);
      pivot.add(dot);

      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({
        pivot,
        closedAngle: 0.36 + t * 0.08,
        openAngle: 1.08 - t * 0.18,
      });
    }
    return { root, bloomParts, disposables };
  }

  if (params.archetype === 'bell') {
    // Trumpet/bell corolla tube + flared scalloped lobes
    const tubeGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.06, 0),
        new THREE.Vector2(0.14, 0.16),
        new THREE.Vector2(0.24, 0.46),
        new THREE.Vector2(0.42, 0.78),
        new THREE.Vector2(0.58, 0.96),
      ],
      20
    );
    const tubeMat = petalMat.clone();
    tubeMat.side = THREE.DoubleSide;
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.castShadow = true;
    head.add(tube);
    disposables.push(tubeGeo, tubeMat);

    const lobeGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 0.56,
      params.petalWidth * 0.95,
      params.petalCupDepth * 0.7,
      params.petalCurlOut * 1.1,
      params.petalRuffle,
      params.petalPointedness,
      false,
      5,
      7
    );
    disposables.push(lobeGeo);

    for (let i = 0; i < params.petalCount; i += 1) {
      const yaw = (i / params.petalCount) * Math.PI * 2;
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      anchor.position.set(Math.sin(yaw) * 0.48, 0.9, Math.cos(yaw) * 0.48);
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(lobeGeo, petalMat);
      mesh.castShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({
        pivot,
        closedAngle: params.closedAngle,
        openAngle: params.openAngle + 0.3,
      });
    }
    buildCenterStructure(head, params, disposables, dummy);
    return { root, bloomParts, disposables };
  }

  if (params.archetype === 'orchid') {
    head.rotation.x = Math.PI / 2 - 0.18;
    const sepalGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 0.95,
      params.petalWidth * 0.88,
      params.petalCupDepth,
      params.petalCurlOut,
      params.petalRuffle,
      params.petalPointedness,
      false,
      6,
      9
    );
    const petalGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 0.86,
      params.petalWidth * 1.15,
      params.petalCupDepth * 1.2,
      params.petalCurlOut * 0.8,
      params.petalRuffle * 1.4,
      1.15,
      false,
      6,
      9
    );
    const lipGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 0.78,
      params.petalWidth * 1.28,
      params.petalCupDepth * 1.8,
      params.petalCurlOut * 1.2,
      0.045,
      0.9,
      true,
      6,
      9
    );
    const lipMat = new THREE.MeshPhysicalMaterial({
      color: params.centerAccentColor,
      roughness: 0.38,
      sheen: 0.65,
      sheenColor: new THREE.Color(spec.sheenColor),
      side: THREE.DoubleSide,
    });
    disposables.push(sepalGeo, petalGeo, lipGeo, lipMat);

    // 3 outer sepals
    [0, 2.09, -2.09].forEach((yaw) => {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(sepalGeo, petalMat);
      mesh.castShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.88, openAngle: 1.44 });
    });

    // 2 lateral petals
    [1.08, -1.08].forEach((yaw) => {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(petalGeo, petalMat);
      mesh.castShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.72, openAngle: 1.3 });
    });

    // Contrasting labellum lip
    const lipAnchor = new THREE.Group();
    lipAnchor.rotation.y = Math.PI;
    const lipPivot = new THREE.Group();
    const lipMesh = new THREE.Mesh(lipGeo, lipMat);
    lipMesh.castShadow = true;
    lipPivot.add(lipMesh);
    lipAnchor.add(lipPivot);
    head.add(lipAnchor);
    bloomParts.push({ pivot: lipPivot, closedAngle: 0.68, openAngle: 1.18 });

    buildCenterStructure(head, params, disposables, dummy);
    return { root, bloomParts, disposables };
  }

  if (params.archetype === 'pea') {
    head.rotation.x = 0.42;
    const bannerGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 1.18,
      params.petalWidth * 1.45,
      params.petalCupDepth * 1.1,
      -0.14,
      params.petalRuffle,
      0.88,
      true,
      6,
      9
    );
    const wingGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 0.92,
      params.petalWidth * 0.74,
      params.petalCupDepth,
      0.16,
      0.015,
      1.15,
      false,
      5,
      8
    );
    const keelGeo = helpers.buildCuppedPetalGeometry(
      params.petalLength * 0.78,
      params.petalWidth * 0.56,
      params.petalCupDepth * 1.6,
      0.06,
      0,
      1.35,
      false,
      5,
      7
    );
    disposables.push(bannerGeo, wingGeo, keelGeo);

    // Upright banner petal
    const bannerAnchor = new THREE.Group();
    bannerAnchor.rotation.y = Math.PI;
    const bannerPivot = new THREE.Group();
    const bannerMesh = new THREE.Mesh(bannerGeo, petalMat);
    bannerMesh.castShadow = true;
    bannerPivot.add(bannerMesh);
    bannerAnchor.add(bannerPivot);
    head.add(bannerAnchor);
    bloomParts.push({ pivot: bannerPivot, closedAngle: 0.15, openAngle: 0.65 });

    // Lateral wings
    [1.35, -1.35].forEach((yaw) => {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(wingGeo, petalMat);
      mesh.castShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.55, openAngle: 1.08 });
    });

    // Lower keel pair
    [0.24, -0.24].forEach((yaw) => {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(keelGeo, petalMat);
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: 0.7, openAngle: 1.02 });
    });

    buildCenterStructure(head, params, disposables, dummy);
    return { root, bloomParts, disposables };
  }

  // ===== Radial / Daisy / Cup / Star / Layered / Succulent / Lotus / Bract =====
  buildCenterStructure(head, params, disposables, dummy);

  const pOuterGeo = helpers.buildCuppedPetalGeometry(
    params.petalLength,
    params.petalWidth,
    params.petalCupDepth,
    params.petalCurlOut,
    params.petalRuffle,
    params.petalPointedness,
    params.petalNotch,
    6,
    9
  );
  disposables.push(pOuterGeo);

  const rows = Math.max(1, Math.min(3, params.petalRows));
  const rowConfigs: Array<{ count: number; scale: number; r: number; closed: number; open: number; y: number; offset: number }> = [];

  for (let row = 0; row < rows; row += 1) {
    const t = rows === 1 ? 1 : row / (rows - 1);
    const scale = rows === 1 ? 1 : 0.72 + t * 0.34;
    const baseRadius = params.archetype === 'daisy'
      ? Math.max(0.24, params.centerRadius * 0.88)
      : params.archetype === 'bract'
        ? Math.max(0.28, params.centerRadius * 0.84)
        : 0.1 + row * 0.08;
    const count = row === 0 && rows > 1 ? Math.max(5, Math.round(params.petalCount * 0.8)) : params.petalCount;
    rowConfigs.push({
      count,
      scale,
      r: baseRadius,
      closed: params.closedAngle + row * 0.18,
      open: params.openAngle + row * 0.16,
      y: (rows - 1 - row) * 0.035,
      offset: row * (Math.PI / Math.max(4, count)),
    });
  }

  rowConfigs.forEach((cfg) => {
    for (let i = 0; i < cfg.count; i += 1) {
      const yaw = (i / cfg.count) * Math.PI * 2 + cfg.offset;
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;
      anchor.position.set(Math.sin(yaw) * cfg.r, cfg.y, Math.cos(yaw) * cfg.r);
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(pOuterGeo, petalMat);
      mesh.scale.setScalar(cfg.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pivot.add(mesh);
      anchor.add(pivot);
      head.add(anchor);
      bloomParts.push({ pivot, closedAngle: cfg.closed, openAngle: cfg.open });
    }
  });

  return { root, bloomParts, disposables };
}
