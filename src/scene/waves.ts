import * as THREE from 'three';

export interface DetectionWavesRig {
  group: THREE.Group;
  update: (elapsed: number, activeA: boolean, activeB: boolean, showWaves: boolean) => void;
  dispose: () => void;
}

interface WaveArcInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

export function buildDetectionWaves(
  sensorPosA: THREE.Vector3,
  sensorDirA: THREE.Vector3,
  sensorPosB: THREE.Vector3,
  sensorDirB: THREE.Vector3,
): DetectionWavesRig {
  const group = new THREE.Group();
  group.name = '10 — Ultrasonic Waves';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const createWaveEmitter = (
    name: string,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
  ): { emitter: THREE.Group; arcs: WaveArcInstance[] } => {
    const emitter = new THREE.Group();
    emitter.name = name;
    emitter.position.copy(origin);
    emitter.rotation.y = Math.atan2(dir.x, dir.z);

    const arcs: WaveArcInstance[] = [];
    const arcCount = 4;

    for (let i = 0; i < arcCount; i++) {
      const radius = 0.24 + i * 0.13;
      const geo = new THREE.TorusGeometry(radius, 0.0085, 8, 30, Math.PI * 0.42);
      geo.rotateX(Math.PI / 2);
      geo.rotateY(Math.PI * 0.5 - Math.PI * 0.21);
      geos.push(geo);

      const mat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      mats.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, -0.02, 0.05);
      mesh.renderOrder = 6;
      emitter.add(mesh);

      arcs.push({
        mesh,
        mat,
        phaseOffset: i / arcCount,
      });
    }

    group.add(emitter);
    return { emitter, arcs };
  };

  const emitterA = createWaveEmitter('Road_A_Ultrasonic_Waves', sensorPosA, sensorDirA);
  const emitterB = createWaveEmitter('Road_B_Ultrasonic_Waves', sensorPosB, sensorDirB);

  const updateSet = (
    item: { emitter: THREE.Group; arcs: WaveArcInstance[] },
    elapsed: number,
    active: boolean,
    showWaves: boolean,
  ) => {
    const visible = active && showWaves;
    item.emitter.visible = visible;
    if (!visible) return;

    for (let i = 0; i < item.arcs.length; i++) {
      const a = item.arcs[i];
      const p = (elapsed * 1.05 + a.phaseOffset) % 1;
      const travelScale = 0.52 + p * 1.65;
      a.mesh.scale.setScalar(travelScale);
      a.mesh.position.z = 0.04 + p * 0.85;
      const envelope = Math.sin(p * Math.PI);
      a.mat.opacity = 0.44 * envelope;
    }
  };

  return {
    group,
    update: (elapsed: number, activeA: boolean, activeB: boolean, showWaves: boolean) => {
      updateSet(emitterA, elapsed, activeA, showWaves);
      updateSet(emitterB, elapsed, activeB, showWaves);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
