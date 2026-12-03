import * as THREE from 'three';
import { LightingMode } from './constants';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  beamMat: THREE.MeshBasicMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  headlightSpot: THREE.SpotLight | null;
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createMiniatureCar(
  name: string,
  bodyColorHex: string,
  caliperColorHex: string,
  isSoftwareGl: boolean,
): VehicleRig {
  const car = new THREE.Group();
  car.name = name;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const extraTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Automotive metallic clearcoat body paint
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: bodyColorHex,
      metalness: 0.52,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );

  // Dark tinted automotive safety glass
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0c1320',
      metalness: 0.12,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      opacity: 0.90,
      transparent: true,
    }),
  );

  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#16181c',
      roughness: 0.88,
      metalness: 0.03,
    }),
  );

  const alloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d6dee8',
      metalness: 0.92,
      roughness: 0.16,
    }),
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: caliperColorHex,
      metalness: 0.45,
      roughness: 0.35,
    }),
  );

  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#191d24',
      roughness: 0.60,
      metalness: 0.22,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.95,
      roughness: 0.12,
    }),
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fffef2',
      emissive: '#fef3c7',
      emissiveIntensity: 1.6,
      roughness: 0.08,
    }),
  );

  const indicatorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.7,
      roughness: 0.2,
    }),
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 1.25,
      roughness: 0.18,
    }),
  );

  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.35,
      metalness: 0.05,
    }),
  );

  // 0. Grounded Contact Shadow directly beneath chassis
  const shadowTex = createContactShadowTexture();
  extraTex.push(shadowTex);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  const shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.42, 0.80)), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.004, 0);
  car.add(shadowPlane);

  // 1. Lower Chassis & Sculpted Automotive Bodywork
  const chassisGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.025, 0.64));
  const chassis = new THREE.Mesh(chassisGeo, trimMat);
  chassis.position.set(0, 0.052, 0);
  car.add(chassis);

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.325, 0.058);
  bodyShape.lineTo(0.325, 0.058);
  bodyShape.lineTo(0.342, 0.105);
  bodyShape.lineTo(0.315, 0.146);
  bodyShape.lineTo(0.165, 0.166);
  bodyShape.lineTo(0.068, 0.244);
  bodyShape.lineTo(-0.155, 0.244);
  bodyShape.lineTo(-0.268, 0.172);
  bodyShape.lineTo(-0.335, 0.150);
  bodyShape.lineTo(-0.338, 0.102);
  bodyShape.closePath();

  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.265,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 4,
    }),
  );
  bodyGeo.translate(0, 0, -0.1325);
  bodyGeo.rotateY(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.name = `${name}_Bodywork`;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  car.add(bodyMesh);

  // Sculpted hood power bulge & rocker side skirts
  const hoodGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.014, 0.17));
  const hoodBulge = new THREE.Mesh(hoodGeo, paintMat);
  hoodBulge.position.set(0, 0.162, 0.22);
  hoodBulge.rotation.x = 0.08;
  car.add(hoodBulge);

  const skirtGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.022, 0.30));
  for (const sx of [-0.146, 0.146]) {
    const skirt = new THREE.Mesh(skirtGeo, trimMat);
    skirt.position.set(sx, 0.056, 0.0);
    car.add(skirt);
  }

  // Wheel arch fender flares
  const flareGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.012, 8, 16, Math.PI));
  flareGeo.rotateY(Math.PI / 2);
  const wheelCoords: [number, number, number][] = [
    [-0.146, 0.056, 0.205],
    [0.146, 0.056, 0.205],
    [-0.146, 0.056, -0.195],
    [0.146, 0.056, -0.195],
  ];
  wheelCoords.forEach(([wx, wy, wz]) => {
    const flare = new THREE.Mesh(flareGeo, trimMat);
    flare.position.set(wx * 0.99, wy, wz);
    car.add(flare);
  });

  // 2. Cabin Glass Greenhouse + A/B/C Pillars + Roof Antenna
  const sideGlassGeo = trackGeo(new THREE.BoxGeometry(0.278, 0.062, 0.252));
  const sideGlass = new THREE.Mesh(sideGlassGeo, glassMat);
  sideGlass.position.set(0, 0.199, -0.042);
  car.add(sideGlass);

  // B-Pillar & window trim frame
  const bPillarGeo = trackGeo(new THREE.BoxGeometry(0.284, 0.064, 0.022));
  const bPillar = new THREE.Mesh(bPillarGeo, trimMat);
  bPillar.position.set(0, 0.199, -0.042);
  car.add(bPillar);

  const windshieldGeo = trackGeo(new THREE.BoxGeometry(0.246, 0.084, 0.016));
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, 0.202, 0.106);
  windshield.rotation.x = -0.68;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(windshieldGeo, glassMat);
  rearGlass.position.set(0, 0.202, -0.192);
  rearGlass.rotation.x = 0.65;
  car.add(rearGlass);

  // Shark-fin roof antenna
  const finGeo = trackGeo(new THREE.ConeGeometry(0.012, 0.032, 4));
  const fin = new THREE.Mesh(finGeo, trimMat);
  fin.position.set(0, 0.268, -0.11);
  fin.rotation.x = -0.35;
  car.add(fin);

  // 3. Front Grille, Air Dam, Bumpers & License Plates
  const bumperGeo = trackGeo(new THREE.BoxGeometry(0.305, 0.036, 0.036));
  const frontBumper = new THREE.Mesh(bumperGeo, trimMat);
  frontBumper.position.set(0, 0.066, 0.344);
  car.add(frontBumper);

  const rearBumper = new THREE.Mesh(bumperGeo, trimMat);
  rearBumper.position.set(0, 0.066, -0.338);
  car.add(rearBumper);

  const grilleGeo = trackGeo(new THREE.BoxGeometry(0.155, 0.034, 0.014));
  const grille = new THREE.Mesh(grilleGeo, trimMat);
  grille.position.set(0, 0.108, 0.354);
  car.add(grille);

  const chromeBarGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.006, 0.016));
  const chromeBar = new THREE.Mesh(chromeBarGeo, chromeMat);
  chromeBar.position.set(0, 0.115, 0.356);
  car.add(chromeBar);

  const plateGeo = trackGeo(new THREE.BoxGeometry(0.088, 0.022, 0.008));
  const fPlate = new THREE.Mesh(plateGeo, plateMat);
  fPlate.position.set(0, 0.072, 0.362);
  car.add(fPlate);
  const rPlate = new THREE.Mesh(plateGeo, plateMat);
  rPlate.position.set(0, 0.098, -0.356);
  car.add(rPlate);

  // 4. Headlights, Amber Turn Indicators, Beam Cones & Taillights
  const lampGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.026, 0.016));
  const indGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.018, 0.018));
  const beamGeo = trackGeo(new THREE.ConeGeometry(0.19, 0.80, 16, 1, true));
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fef3c7',
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );

  for (const sx of [-0.104, 0.104]) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(sx, 0.116, 0.352);
    car.add(hl);

    const ind = new THREE.Mesh(indGeo, indicatorMat);
    ind.position.set(sx * 1.32, 0.116, 0.344);
    car.add(ind);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(sx, 0.10, 0.76);
    car.add(beam);

    const tl = new THREE.Mesh(lampGeo, taillightMat);
    tl.position.set(sx, 0.118, -0.348);
    car.add(tl);
  }

  let headlightSpot: THREE.SpotLight | null = null;
  if (!isSoftwareGl) {
    headlightSpot = new THREE.SpotLight('#fffbeb', 0.25, 3.8, Math.PI / 5, 0.65, 1.5);
    headlightSpot.position.set(0, 0.14, 0.37);
    const targetObj = new THREE.Object3D();
    targetObj.position.set(0, 0.04, 2.2);
    car.add(targetObj);
    headlightSpot.target = targetObj;
    car.add(headlightSpot);
  }

  // 5. Multi-Spoke Alloy Wheels, Treaded Tires, Brake Discs & Calipers
  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.044, 24));
  tireGeo.rotateZ(Math.PI / 2);
  const rimRingGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.005, 8, 18));
  rimRingGeo.rotateY(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.007, 0.066));
  const discGeo = trackGeo(new THREE.CylinderGeometry(0.030, 0.030, 0.012, 14));
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.024, 0.018));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.010, 0.010, 0.048, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Object3D[] = [];
  wheelCoords.forEach(([wx, wy, wz], idx) => {
    const wg = new THREE.Group();
    wg.name = `${name}_Wheel_${idx + 1}`;
    wg.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    wg.add(tire);

    const sideSign = wx > 0 ? 1 : -1;
    const rimRing = new THREE.Mesh(rimRingGeo, alloyMat);
    rimRing.position.x = sideSign * 0.020;
    wg.add(rimRing);

    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.rotation.x = (s / 5) * Math.PI;
      wg.add(spoke);
    }

    const disc = new THREE.Mesh(discGeo, chromeMat);
    wg.add(disc);

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(sideSign * 0.005, 0.016, -0.016);
    wg.add(caliper);

    const hub = new THREE.Mesh(hubGeo, trimMat);
    wg.add(hub);

    car.add(wg);
    wheels.push(wg);
  });

  // 6. Side-View Mirrors on Stalks & Door Handles
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.020, 0.028));
  const stalkGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.008, 0.010));
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.006, 0.008, 0.024));
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(sx * 0.162, 0.172, 0.088);
    mirror.castShadow = true;
    car.add(mirror);

    const stalk = new THREE.Mesh(stalkGeo, trimMat);
    stalk.position.set(sx * 0.146, 0.166, 0.088);
    car.add(stalk);

    const h1 = new THREE.Mesh(handleGeo, chromeMat);
    h1.position.set(sx * 0.152, 0.140, 0.02);
    car.add(h1);
  }

  return {
    group: car,
    wheels,
    beamMat,
    headlightMat,
    headlightSpot,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      extraTex.forEach((t) => t.dispose());
    },
  };
}

export interface VehiclesBuildResult {
  group: THREE.Group;
  blueCar: VehicleRig;
  redCar: VehicleRig;
  setLightingMode: (mode: LightingMode) => void;
  dispose: () => void;
}

export function buildVehicles(isSoftwareGl: boolean): VehiclesBuildResult {
  const group = new THREE.Group();
  group.name = '09 — Vehicles';

  const blueCar = createMiniatureCar('Vehicle_1_Blue_Car_RoadA', '#1d4ed8', '#eab308', isSoftwareGl);
  const redCar = createMiniatureCar('Vehicle_2_Red_Car_RoadB', '#dc2626', '#94a3b8', isSoftwareGl);

  group.add(blueCar.group, redCar.group);

  const setLightingMode = (mode: LightingMode) => {
    const beamOpacity = mode === 'goldenHour' ? 0.16 : mode === 'overcast' ? 0.11 : 0.05;
    const emissive = mode === 'goldenHour' ? 2.8 : mode === 'overcast' ? 2.1 : 1.5;
    const spotInt = mode === 'goldenHour' ? 1.45 : mode === 'overcast' ? 0.85 : 0.30;
    [blueCar, redCar].forEach((car) => {
      car.beamMat.opacity = beamOpacity;
      car.headlightMat.emissiveIntensity = emissive;
      if (car.headlightSpot) {
        car.headlightSpot.intensity = spotInt;
      }
    });
  };

  return {
    group,
    blueCar,
    redCar,
    setLightingMode,
    dispose: () => {
      blueCar.dispose();
      redCar.dispose();
    },
  };
}
