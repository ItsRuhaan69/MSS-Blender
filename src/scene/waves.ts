import * as THREE from 'three';

export interface DetectionWavesRig {
  group: THREE.Group;
  update: (elapsed: number, activeA: boolean, activeB: boolean) => void;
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
  group.name = 'Detection Waves';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const createWaveEmitter = (
    name: string,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
  ): WaveArcInstance[] => {
    const emitter = new THREE.Group();
    emitter.name = name;
    emitter.position.copy(origin);
    emitter.rotation.y = Math.atan2(dir.x, dir.z);

    const arcs: WaveArcInstance[] = [];
    const arcCount = 4;

    for (let i = 0; i < arcCount; i++) {
      // Subtle curved radar/ultrasonic arc oriented along +Z in emitter local space
      const radius = 0.28 + i * 0.14;
      const geo = new THREE.TorusGeometry(radius, 0.011, 8, 28, Math.PI * 0.42);
      // Orient arc horizontally in X-Z plane centered around +Z
      geo.rotateX(Math.PI / 2);
      geo.rotateY(Math.PI * 0.5 - Math.PI * 0.21);
      geos.push(geo);

      const mat = new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.65,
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
    return arcs;
  };

  const arcsA = createWaveEmitter('Road_A_Ultrasonic_Waves', sensorPosA, sensorDirA);
  const arcsB = createWaveEmitter('Road_B_Ultrasonic_Waves', sensorPosB, sensorDirB);

  const updateSet = (arcs: WaveArcInstance[], elapsed: number, active: boolean) => {
    for (let i = 0; i < arcs.length; i++) {
      const a = arcs[i];
      // Cycle progress 0..1 smoothly outward along +Z
      const p = (elapsed * 0.95 + a.phaseOffset) % 1;
      const travelScale = 0.55 + p * 1.65;
      a.mesh.scale.setScalar(travelScale);
      a.mesh.position.z = 0.04 + p * 0.72;
      const envelope = Math.sin(p * Math.PI);
      a.mat.opacity = active ? 0.72 * envelope : 0.16 * envelope;
    }
  };

  return {
    group,
    update: (elapsed: number, activeA: boolean, activeB: boolean) => {
      updateSet(arcsA, elapsed, activeA);
      updateSet(arcsB, elapsed, activeB);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
