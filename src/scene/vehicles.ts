import * as THREE from 'three';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  dispose: () => void;
}

function createMiniatureCar(
  name: string,
  bodyColorHex: string,
): VehicleRig {
  const car = new THREE.Group();
  car.name = name;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // PBR Materials with distinct roughness/metalness contrast
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: bodyColorHex,
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#1e293b',
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1.0,
      opacity: 0.85,
      transparent: true,
    }),
  );

  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#181a1e',
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.88,
      roughness: 0.2,
    }),
  );

  const bumperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e2229',
      roughness: 0.65,
      metalness: 0.15,
    }),
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fef08a',
      emissiveIntensity: 2.2,
      roughness: 0.1,
    }),
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );

  // Car local space: +Z = forward (facing direction), Y=0 = tire bottom contact
  // Length ~0.68 (6.8 cm miniature toy car), Width ~0.32 (3.2 cm), Height ~0.24
  // 1. Sculpted Lower Body Chassis via ExtrudeGeometry along X, centered around X=0
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.32, 0.06);
  bodyShape.lineTo(0.32, 0.06);
  bodyShape.lineTo(0.34, 0.12);
  bodyShape.lineTo(0.28, 0.16);
  bodyShape.lineTo(0.16, 0.17);
  bodyShape.lineTo(0.06, 0.245);
  bodyShape.lineTo(-0.15, 0.245);
  bodyShape.lineTo(-0.26, 0.17);
  bodyShape.lineTo(-0.33, 0.15);
  bodyShape.closePath();

  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 3,
    }),
  );
  // Rotate so shape's +X becomes +Z (car forward), and extrude depth centers on X=0
  bodyGeo.translate(0, 0, -0.13);
  bodyGeo.rotateY(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.name = `${name}_Bodywork`;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  car.add(bodyMesh);

  // 2. Cabin Glass Greenhouse (slightly wider/taller window band)
  const cabinGeo = trackGeo(new THREE.BoxGeometry(0.255, 0.062, 0.27));
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.set(0, 0.20, -0.04);
  cabinMesh.name = `${name}_Windows`;
  car.add(cabinMesh);

  // Sloped front windshield & rear glass
  const windshieldGeo = trackGeo(new THREE.BoxGeometry(0.245, 0.078, 0.02));
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, 0.202, 0.105);
  windshield.rotation.x = -0.68;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(windshieldGeo, glassMat);
  rearGlass.position.set(0, 0.202, -0.19);
  rearGlass.rotation.x = 0.65;
  car.add(rearGlass);

  // 3. Front & Rear Bumpers + Grille
  const bumperGeo = trackGeo(new THREE.BoxGeometry(0.305, 0.036, 0.04));
  const frontBumper = new THREE.Mesh(bumperGeo, bumperMat);
  frontBumper.position.set(0, 0.068, 0.342);
  car.add(frontBumper);

  const rearBumper = new THREE.Mesh(bumperGeo, bumperMat);
  rearBumper.position.set(0, 0.068, -0.338);
  car.add(rearBumper);

  const grilleGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.036, 0.015));
  const grille = new THREE.Mesh(grilleGeo, bumperMat);
  grille.position.set(0, 0.106, 0.354);
  car.add(grille);

  // 4. Headlights (left + right, turned ON) + subtle light beam cones
  const lampGeo = trackGeo(new THREE.BoxGeometry(0.058, 0.032, 0.016));
  const beamGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.65, 16, 1, true));
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fef3c7',
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );

  for (const sx of [-0.102, 0.102]) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(sx, 0.115, 0.352);
    car.add(hl);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(sx, 0.10, 0.68);
    car.add(beam);

    const tl = new THREE.Mesh(lampGeo, taillightMat);
    tl.position.set(sx, 0.118, -0.348);
    car.add(tl);
  }

  // 5. Four Rubber Tires + Metallic Alloy Rims (bottom at y=0)
  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.044, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.048, 12));
  rimGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Object3D[] = [];
  const wheelCoords: [number, number, number][] = [
    [-0.148, 0.058, 0.205],
    [0.148, 0.058, 0.205],
    [-0.148, 0.058, -0.195],
    [0.148, 0.058, -0.195],
  ];

  wheelCoords.forEach(([wx, wy, wz], idx) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.name = `${name}_Wheel_${idx + 1}`;
    wheelGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheelGroup.add(tire, rim);
    car.add(wheelGroup);
    wheels.push(wheelGroup);
  });

  // 6. Roof Rack / Mirror Accents
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.022, 0.036));
  for (const sx of [-0.16, 0.16]) {
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(sx, 0.175, 0.08);
    car.add(mirror);
  }

  return {
    group: car,
    wheels,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export interface VehiclesBuildResult {
  group: THREE.Group;
  blueCar: VehicleRig;
  redCar: VehicleRig;
  dispose: () => void;
}

export function buildVehicles(): VehiclesBuildResult {
  const group = new THREE.Group();
  group.name = 'Vehicles';

  const blueCar = createMiniatureCar('Vehicle_1_Blue_Car_RoadA', '#1d4ed8');
  const redCar = createMiniatureCar('Vehicle_2_Red_Car_RoadB', '#dc2626');

  group.add(blueCar.group, redCar.group);

  return {
    group,
    blueCar,
    redCar,
    dispose: () => {
      blueCar.dispose();
      redCar.dispose();
    },
  };
}
