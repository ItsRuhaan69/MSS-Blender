import * as THREE from 'three';
import { DIORAMA_SCALE, createClosedRoadCurve } from './constants';
import { ProceduralTextureSet } from './textures';

export interface RoadBuildResult {
  roadGroup: THREE.Group;
  guardrailsAndSignsGroup: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  getFrameAt: (t: number) => {
    position: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    normal: THREE.Vector3;
  };
  detectedPlacardMatA: THREE.MeshStandardMaterial;
  detectedPlacardMatB: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function buildRoadAndSigns(textures: ProceduralTextureSet): RoadBuildResult {
  const roadGroup = new THREE.Group();
  roadGroup.name = '04 — Circular Road';

  const guardrailsAndSignsGroup = new THREE.Group();
  guardrailsAndSignsGroup.name = '06 — Guardrails and Signs';

  const curve = createClosedRoadCurve();
  const halfW = DIORAMA_SCALE.roadWidth * 0.5;
  const segments = 280;
  const worldUp = new THREE.Vector3(0, 1, 0);

  const getFrameAt = (rawT: number) => {
    const t = ((rawT % 1) + 1) % 1;
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const baseRight = new THREE.Vector3().crossVectors(flatTan, worldUp).normalize();

    const dt = 0.015;
    const tPrev = (((t - dt) % 1) + 1) % 1;
    const tNext = (((t + dt) % 1) + 1) % 1;
    const tanPrev = curve.getTangentAt(tPrev);
    const tanNext = curve.getTangentAt(tNext);
    const dTan = new THREE.Vector3(tanNext.x - tanPrev.x, 0, tanNext.z - tanPrev.z);
    const bankAmount = THREE.MathUtils.clamp(dTan.dot(baseRight) * 0.16, -0.09, 0.09);

    const normal = new THREE.Vector3()
      .crossVectors(baseRight, tangent)
      .addScaledVector(baseRight, bankAmount)
      .normalize();
    const right = new THREE.Vector3().crossVectors(tangent, normal).normalize();

    return { position, tangent, right, normal };
  };

  // --- 1. Continuous Closed Weathered Asphalt Ribbon (Albedo + Bump + Roughness Maps) ---
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { position, right, normal } = getFrameAt(t);

    const leftEdge = position.clone().addScaledVector(right, -halfW).addScaledVector(normal, 0.015);
    const rightEdge = position.clone().addScaledVector(right, halfW).addScaledVector(normal, 0.015);

    positions.push(leftEdge.x, leftEdge.y, leftEdge.z);
    positions.push(rightEdge.x, rightEdge.y, rightEdge.z);

    uvs.push(0, t);
    uvs.push(1, t);

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    bumpMap: textures.roadBump,
    bumpScale: 0.025,
    roughnessMap: textures.roadRoughness,
    roughness: 0.92,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'Continuous_Circular_Mountain_Road';
  roadMesh.receiveShadow = true;
  roadGroup.add(roadMesh);

  // Weathered Mountain Gravel Shoulder & Retaining Curb Edge
  const curbPositions: number[] = [];
  const curbIndices: number[] = [];
  const curbThickness = 0.105;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { position, right, normal } = getFrameAt(t);
    const lTop = position.clone().addScaledVector(right, -halfW - 0.075).addScaledVector(normal, 0.008);
    const rTop = position.clone().addScaledVector(right, halfW + 0.075).addScaledVector(normal, 0.008);
    const lBot = lTop.clone().add(new THREE.Vector3(0, -curbThickness, 0));
    const rBot = rTop.clone().add(new THREE.Vector3(0, -curbThickness, 0));

    curbPositions.push(
      lTop.x, lTop.y, lTop.z,
      lBot.x, lBot.y, lBot.z,
      rTop.x, rTop.y, rTop.z,
      rBot.x, rBot.y, rBot.z,
    );

    if (i < segments) {
      const base = i * 4;
      const next = (i + 1) * 4;
      curbIndices.push(base, base + 1, next, next, base + 1, next + 1);
      curbIndices.push(base + 2, next + 2, base + 3, next + 2, next + 3, base + 3);
      curbIndices.push(base, next, base + 2, base + 2, next, next + 2);
    }
  }
  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#484a4d',
    bumpMap: textures.terrainBump,
    bumpScale: 0.025,
    roughness: 0.94,
    metalness: 0.03,
  });
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.name = 'Road_Shoulders_And_Retaining_Edges';
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  roadGroup.add(curbMesh);

  // --- 2. 06 — Corrugated Galvanized W-Beam Crash Barriers, Reflectors & Signs ---
  const railMat = new THREE.MeshStandardMaterial({
    color: '#aeb8c4',
    metalness: 0.84,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: '#525e6e',
    metalness: 0.78,
    roughness: 0.44,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#d97706',
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.4,
  });

  const disposableGeos: THREE.BufferGeometry[] = [roadGeo, curbGeo];
  const disposableMats: THREE.Material[] = [roadMat, curbMat, railMat, postMat, reflectorMat];

  // Build authentic W-beam corrugated cross-section barrier ribbon along arc
  const buildWBeamGuardrail = (sideSign: number, tStart: number, tEnd: number, name: string) => {
    const railSamples = 72;
    // W-beam profile (local lateral offset outward, local height offset):
    // 6-point corrugated cross-section: top lip, upper crest, center valley, lower crest, bottom lip
    const profile: Array<[number, number]> = [
      [0.0, 0.165],
      [0.018 * sideSign, 0.150],
      [-0.008 * sideSign, 0.130],
      [0.018 * sideSign, 0.110],
      [0.0, 0.095],
    ];
    const pLen = profile.length;
    const rPos: number[] = [];
    const rIdx: number[] = [];
    const postFrames: Array<{ pos: THREE.Vector3; yaw: number }> = [];

    for (let i = 0; i <= railSamples; i++) {
      const t = tStart + (tEnd - tStart) * (i / railSamples);
      const { position, right, normal, tangent } = getFrameAt(t);
      const baseLat = sideSign * (halfW + 0.036);

      for (let k = 0; k < pLen; k++) {
        const [latOff, hOff] = profile[k];
        const pt = position
          .clone()
          .addScaledVector(right, baseLat + latOff)
          .addScaledVector(normal, hOff);
        rPos.push(pt.x, pt.y, pt.z);
      }

      if (i % 4 === 0) {
        postFrames.push({
          pos: position.clone().addScaledVector(right, baseLat + sideSign * 0.022),
          yaw: Math.atan2(tangent.x, tangent.z),
        });
      }

      if (i < railSamples) {
        const row = i * pLen;
        const nextRow = (i + 1) * pLen;
        for (let k = 0; k < pLen - 1; k++) {
          rIdx.push(row + k, nextRow + k, row + k + 1);
          rIdx.push(row + k + 1, nextRow + k, nextRow + k + 1);
        }
      }
    }

    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    railGeo.setIndex(rIdx);
    railGeo.computeVertexNormals();
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.name = name;
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    guardrailsAndSignsGroup.add(railMesh);

    // Steel I-beam support posts + top amber roadside delineator reflectors
    const postGeo = new THREE.BoxGeometry(0.032, 0.21, 0.024);
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postFrames.length);
    postInst.name = `${name}_IBeam_Posts`;
    postInst.castShadow = true;

    const reflGeo = new THREE.BoxGeometry(0.024, 0.018, 0.014);
    const reflInst = new THREE.InstancedMesh(reflGeo, reflectorMat, postFrames.length);
    reflInst.name = `${name}_Reflectors`;

    const dummy = new THREE.Object3D();
    postFrames.forEach((pf, idx) => {
      dummy.position.set(pf.pos.x, pf.pos.y + 0.082, pf.pos.z);
      dummy.rotation.set(0, pf.yaw, 0);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(pf.pos.x, pf.pos.y + 0.185, pf.pos.z);
      dummy.updateMatrix();
      reflInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    reflInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    reflInst.computeBoundingSphere();
    guardrailsAndSignsGroup.add(postInst, reflInst);

    disposableGeos.push(railGeo, postGeo, reflGeo);
  };

  buildWBeamGuardrail(1, 0.83, 1.17, 'WBeam_Crash_Barrier_Blind_Turn_Outer');
  buildWBeamGuardrail(1, 0.23, 0.77, 'WBeam_Crash_Barrier_Mountain_Pass');
  buildWBeamGuardrail(-1, 0.92, 1.08, 'WBeam_Crash_Barrier_Blind_Turn_Inner');

  // Subtle amber reflective cat-eye road studs along centerline
  const studCount = 54;
  const studGeo = new THREE.BoxGeometry(0.036, 0.012, 0.036);
  const studMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#f59e0b',
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.5,
  });
  const studInst = new THREE.InstancedMesh(studGeo, studMat, studCount);
  studInst.name = 'Reflective_Road_Studs';
  const studDummy = new THREE.Object3D();
  for (let i = 0; i < studCount; i++) {
    const t = i / studCount;
    const { position, tangent } = getFrameAt(t);
    studDummy.position.set(position.x, position.y + 0.018, position.z);
    studDummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    studDummy.updateMatrix();
    studInst.setMatrixAt(i, studDummy.matrix);
  }
  studInst.instanceMatrix.needsUpdate = true;
  studInst.computeBoundingSphere();
  guardrailsAndSignsGroup.add(studInst);
  disposableGeos.push(studGeo);
  disposableMats.push(studMat);

  // Mountain-Road Warning Signs & Directional Chevrons
  const poleMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.84, roughness: 0.32 });
  const signBackMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.45 });
  disposableMats.push(poleMat, signBackMat);

  const createRoadSign = (
    name: string,
    tex: THREE.Texture,
    w: number,
    h: number,
    poleH: number,
    pos: THREE.Vector3,
    yaw: number,
    emissiveTint = '#000000',
    emissiveIntensity = 0,
  ) => {
    const signGroup = new THREE.Group();
    signGroup.name = name;
    signGroup.position.copy(pos);
    signGroup.rotation.y = yaw;

    const poleGeo = new THREE.CylinderGeometry(0.015, 0.019, poleH, 10);
    poleGeo.translate(0, poleH * 0.5, 0);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.castShadow = true;
    signGroup.add(pole);

    const baseGeo = new THREE.CylinderGeometry(0.044, 0.050, 0.025, 12);
    baseGeo.translate(0, 0.0125, 0);
    const base = new THREE.Mesh(baseGeo, poleMat);
    signGroup.add(base);

    const plateGeo = new THREE.BoxGeometry(w, h, 0.018);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.34,
      metalness: 0.14,
      emissive: emissiveTint,
      emissiveMap: emissiveIntensity > 0 ? tex : null,
      emissiveIntensity,
    });
    const plate = new THREE.Mesh(plateGeo, [
      signBackMat,
      signBackMat,
      signBackMat,
      signBackMat,
      faceMat,
      signBackMat,
    ]);
    plate.position.y = poleH - h * 0.25;
    plate.castShadow = true;
    signGroup.add(plate);

    disposableGeos.push(poleGeo, baseGeo, plateGeo);
    disposableMats.push(faceMat);
    guardrailsAndSignsGroup.add(signGroup);
    return faceMat;
  };

  const chevronPositions = [
    { t: 0.965, tex: textures.signChevronRight, yaw: 0.48 },
    { t: 0.0, tex: textures.signBlindTurn, yaw: 0.0 },
    { t: 0.035, tex: textures.signChevronLeft, yaw: -0.48 },
  ];
  chevronPositions.forEach((cp, idx) => {
    const f = getFrameAt(cp.t);
    createRoadSign(
      `Blind_Turn_Sign_${idx + 1}`,
      cp.tex,
      0.34,
      0.34,
      0.56,
      f.position.clone().addScaledVector(f.right, -0.74),
      cp.yaw,
    );
  });

  const btFrame = getFrameAt(0.0);
  createRoadSign(
    'Sign_Blind_Turn_Safety_Advisory',
    textures.signSafety,
    0.50,
    0.32,
    0.58,
    btFrame.position.clone().addScaledVector(btFrame.right, 0.80),
    0,
  );

  const fSpeedA = getFrameAt(0.81);
  createRoadSign(
    'Sign_Speed_Limit_RoadA',
    textures.signSpeedLimit,
    0.34,
    0.34,
    0.58,
    fSpeedA.position.clone().addScaledVector(fSpeedA.right, 0.72),
    0.35,
  );
  const fSpeedB = getFrameAt(0.19);
  createRoadSign(
    'Sign_Speed_Limit_RoadB',
    textures.signSpeedLimit,
    0.34,
    0.34,
    0.58,
    fSpeedB.position.clone().addScaledVector(fSpeedB.right, -0.72),
    -0.35,
  );

  const fStA = getFrameAt(0.89);
  createRoadSign(
    'Sign_Vehicle_Detection_System_A',
    textures.signDetectionSystem,
    0.52,
    0.20,
    0.50,
    fStA.position.clone().addScaledVector(fStA.right, 0.82).add(new THREE.Vector3(-0.35, 0, 0.16)),
    0.25,
  );
  const detectedPlacardMatA = createRoadSign(
    'Sign_Vehicle_Detected_A',
    textures.signVehicleDetected,
    0.44,
    0.15,
    0.66,
    fStA.position.clone().addScaledVector(fStA.right, 0.82).add(new THREE.Vector3(0.32, 0, -0.05)),
    0.25,
    '#ef4444',
    0.75,
  );

  const fStB = getFrameAt(0.11);
  createRoadSign(
    'Sign_Vehicle_Detection_System_B',
    textures.signDetectionSystem,
    0.52,
    0.20,
    0.50,
    fStB.position.clone().addScaledVector(fStB.right, -0.82).add(new THREE.Vector3(0.35, 0, 0.16)),
    -0.25,
  );
  const detectedPlacardMatB = createRoadSign(
    'Sign_Vehicle_Detected_B',
    textures.signVehicleDetected,
    0.44,
    0.15,
    0.66,
    fStB.position.clone().addScaledVector(fStB.right, -0.82).add(new THREE.Vector3(-0.32, 0, -0.05)),
    -0.25,
    '#ef4444',
    0.75,
  );

  return {
    roadGroup,
    guardrailsAndSignsGroup,
    curve,
    getFrameAt,
    detectedPlacardMatA,
    detectedPlacardMatB,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
