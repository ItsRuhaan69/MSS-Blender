import * as THREE from 'three';
import { DIORAMA_SCALE, createRoadCurve } from './constants';
import { ProceduralTextureSet } from './textures';

export interface RoadBuildResult {
  roadGroup: THREE.Group;
  signsGroup: THREE.Group;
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
  roadGroup.name = 'Road System';

  const signsGroup = new THREE.Group();
  signsGroup.name = 'Warning Signs';

  const curve = createRoadCurve();
  const halfW = DIORAMA_SCALE.roadWidth * 0.5; // 0.6
  const segments = 180;
  const worldUp = new THREE.Vector3(0, 1, 0);

  const getFrameAt = (t: number) => {
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTan, worldUp).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
    return { position, tangent, right, normal };
  };

  // --- 1. Continuous Asphalt Road Ribbon (Top Surface + Curbs) ---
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
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'Continuous_Hairpin_Asphalt_Road';
  roadMesh.receiveShadow = true;
  roadGroup.add(roadMesh);

  // Road concrete side curb apron
  const curbPositions: number[] = [];
  const curbIndices: number[] = [];
  const curbThickness = 0.08;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { position, right, normal } = getFrameAt(t);
    const lTop = position.clone().addScaledVector(right, -halfW - 0.04).addScaledVector(normal, 0.012);
    const rTop = position.clone().addScaledVector(right, halfW + 0.04).addScaledVector(normal, 0.012);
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
      // Left wall
      curbIndices.push(base, base + 1, next, next, base + 1, next + 1);
      // Right wall
      curbIndices.push(base + 2, next + 2, base + 3, next + 2, next + 3, base + 3);
      // Under/curb rim top
      curbIndices.push(base, next, base + 2, base + 2, next, next + 2);
    }
  }
  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curbMat = new THREE.MeshStandardMaterial({ color: '#474c54', roughness: 0.9, metalness: 0.08 });
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.name = 'Road_Concrete_Curbs';
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  roadGroup.add(curbMesh);

  // --- 2. Outer Metal Guardrails (W-beam rail + posts along valley/outer edge) ---
  // For this curve (Road A left -> apex back -> Road B right), the OUTER valley edge is:
  // 'right' vector points toward the inner island/valley? Wait:
  // At t=0.0..0.5, tangent points (+X, -Z) (up-right toward apex).
  // flatTan x worldUp = (+X, 0, -Z) x (0, 1, 0) = (+Z, 0, +X) -> points DOWN-RIGHT (toward front/center)!
  // So `right` is the INNER island side, and `-right` is the OUTER cliff/mountain edge, EXCEPT near the outer valley approach!
  // Let's add guardrails along BOTH outer shoulders on the curve approaches & outer hairpin bend where cliffs drop!
  const railMat = new THREE.MeshStandardMaterial({
    color: '#b8c2cc',
    metalness: 0.78,
    roughness: 0.32,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    metalness: 0.7,
    roughness: 0.42,
  });

  const buildGuardrailSide = (sideSign: number, tStart: number, tEnd: number, name: string) => {
    const railPts: THREE.Vector3[] = [];
    const postPositions: THREE.Vector3[] = [];
    const railSamples = 56;
    for (let i = 0; i <= railSamples; i++) {
      const t = tStart + (tEnd - tStart) * (i / railSamples);
      const { position, right, normal } = getFrameAt(t);
      const pt = position
        .clone()
        .addScaledVector(right, sideSign * (halfW + 0.03))
        .addScaledVector(normal, 0.14);
      railPts.push(pt);
      if (i % 3 === 0) {
        postPositions.push(
          position.clone().addScaledVector(right, sideSign * (halfW + 0.03)),
        );
      }
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railGeo = new THREE.TubeGeometry(railCurve, 64, 0.022, 6, false);
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.name = name;
    railMesh.castShadow = true;
    roadGroup.add(railMesh);

    const postGeo = new THREE.BoxGeometry(0.03, 0.19, 0.03);
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
    postInst.name = `${name}_Posts`;
    postInst.castShadow = true;
    const dummy = new THREE.Object3D();
    postPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 0.08, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    roadGroup.add(postInst);

    return { railGeo, postGeo };
  };

  const g1 = buildGuardrailSide(-1, 0.06, 0.94, 'Guardrail_Outer_Shoulder');
  const g2 = buildGuardrailSide(1, 0.28, 0.72, 'Guardrail_Inner_Hairpin_Island');

  // --- 3. Reflective Road Markers (Amber & White Cat's-Eyes along center & edges) ---
  const studCount = 34;
  const studGeo = new THREE.BoxGeometry(0.045, 0.016, 0.045);
  const studMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.4,
  });
  const studInst = new THREE.InstancedMesh(studGeo, studMat, studCount);
  studInst.name = 'Reflective_Road_Markers';
  const studDummy = new THREE.Object3D();
  for (let i = 0; i < studCount; i++) {
    const t = 0.05 + (i / (studCount - 1)) * 0.9;
    const { position, tangent } = getFrameAt(t);
    studDummy.position.set(position.x, position.y + 0.02, position.z);
    studDummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    studDummy.updateMatrix();
    studInst.setMatrixAt(i, studDummy.matrix);
  }
  studInst.instanceMatrix.needsUpdate = true;
  studInst.computeBoundingSphere();
  roadGroup.add(studInst);

  // --- 4. Collection 6: Realistic Mountain-Road Warning Signs ---
  const poleMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.35 });
  const signBackMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.45 });
  const disposableGeos: THREE.BufferGeometry[] = [roadGeo, curbGeo, g1.railGeo, g1.postGeo, g2.railGeo, g2.postGeo, studGeo];
  const disposableMats: THREE.Material[] = [roadMat, curbMat, railMat, postMat, studMat, poleMat, signBackMat];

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

    const poleGeo = new THREE.CylinderGeometry(0.018, 0.022, poleH, 10);
    poleGeo.translate(0, poleH * 0.5, 0);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.castShadow = true;
    signGroup.add(pole);

    const baseGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.025, 12);
    baseGeo.translate(0, 0.0125, 0);
    const base = new THREE.Mesh(baseGeo, poleMat);
    signGroup.add(base);

    const plateGeo = new THREE.BoxGeometry(w, h, 0.022);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.32,
      metalness: 0.15,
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
    plate.position.y = poleH - h * 0.3;
    plate.castShadow = true;
    signGroup.add(plate);

    disposableGeos.push(poleGeo, baseGeo, plateGeo);
    disposableMats.push(faceMat);
    signsGroup.add(signGroup);
    return faceMat;
  };

  // Hairpin Turn Sign near central blind apex
  const apexFrame = getFrameAt(0.5);
  createRoadSign(
    'Sign_Sharp_Hairpin_Turn',
    textures.signHairpin,
    0.42,
    0.42,
    0.66,
    apexFrame.position.clone().addScaledVector(apexFrame.right, 0.72),
    0,
  );

  // Mountain Road Safety Sign at apex outer shoulder
  createRoadSign(
    'Sign_Mountain_Road_Safety',
    textures.signSafety,
    0.52,
    0.34,
    0.68,
    apexFrame.position.clone().addScaledVector(apexFrame.right, -0.76),
    0,
  );

  // Blind Turn Sign on Road A climb
  const blindFrameA = getFrameAt(0.32);
  createRoadSign(
    'Sign_Blind_Turn_RoadA',
    textures.signBlindTurn,
    0.36,
    0.36,
    0.62,
    blindFrameA.position.clone().addScaledVector(blindFrameA.right, -0.76),
    -0.65,
  );

  // Speed Limit 20 Sign on Road B approach
  const speedFrameB = getFrameAt(0.68);
  createRoadSign(
    'Sign_Speed_Limit_20',
    textures.signSpeedLimit,
    0.36,
    0.36,
    0.62,
    speedFrameB.position.clone().addScaledVector(speedFrameB.right, -0.76),
    0.65,
  );

  // Station A "VEHICLE DETECTION SYSTEM" + "VEHICLE DETECTED" Signs
  const stA = getFrameAt(0.15);
  createRoadSign(
    'Sign_Vehicle_Detection_System_A',
    textures.signDetectionSystem,
    0.54,
    0.22,
    0.54,
    stA.position.clone().addScaledVector(stA.right, 0.88).add(new THREE.Vector3(-0.25, 0, 0.32)),
    0.38,
  );
  const detectedPlacardMatA = createRoadSign(
    'Sign_Vehicle_Detected_A',
    textures.signVehicleDetected,
    0.46,
    0.16,
    0.72,
    stA.position.clone().addScaledVector(stA.right, 0.88).add(new THREE.Vector3(0.35, 0, -0.15)),
    0.45,
    '#ef4444',
    0.7,
  );

  // Station B "VEHICLE DETECTION SYSTEM" + "VEHICLE DETECTED" Signs
  const stB = getFrameAt(0.85);
  createRoadSign(
    'Sign_Vehicle_Detection_System_B',
    textures.signDetectionSystem,
    0.54,
    0.22,
    0.54,
    stB.position.clone().addScaledVector(stB.right, 0.88).add(new THREE.Vector3(0.25, 0, 0.32)),
    -0.38,
  );
  const detectedPlacardMatB = createRoadSign(
    'Sign_Vehicle_Detected_B',
    textures.signVehicleDetected,
    0.46,
    0.16,
    0.72,
    stB.position.clone().addScaledVector(stB.right, 0.88).add(new THREE.Vector3(-0.35, 0, -0.15)),
    -0.45,
    '#ef4444',
    0.7,
  );

  return {
    roadGroup,
    signsGroup,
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
