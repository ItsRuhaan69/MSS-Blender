import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  LightingMode,
  SimulationControlsState,
  SimulationTelemetry,
} from './constants';
import { createProceduralTextures } from './textures';
import { buildTerrainAndVegetation } from './terrain';
import { buildRoadAndSigns } from './road';
import { buildVehicles } from './vehicles';
import { buildElectronics } from './electronics';
import { buildDetectionWaves } from './waves';
import { buildBaseAndPanels } from './baseAndPanels';
import { PiezoBuzzerAudio } from './audio';

export interface DioramaSceneHandle {
  scene: THREE.Scene;
  collections: Record<string, THREE.Group>;
  update: (
    delta: number,
    elapsed: number,
    controlsState: SimulationControlsState,
  ) => SimulationTelemetry;
  stepBlueCar: (deltaT: number) => void;
  stepRedCar: (deltaT: number) => void;
  resetCars: () => void;
  dispose: () => void;
}

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();

function createHimalayanSkyTextures(): Record<LightingMode, THREE.CanvasTexture> {
  const makeSky = (
    topCol: string,
    midCol: string,
    horCol: string,
    cloudAlpha: number,
    cloudTint = '255,255,255',
  ) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, midCol);
    g.addColorStop(1, horCol);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    let seed = 8842;
    const r = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 48; i++) {
      const cx = r() * 512;
      const cy = 55 + r() * 130;
      const rx = 38 + r() * 90;
      const ry = 8 + r() * 18;
      const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      rg.addColorStop(0, `rgba(${cloudTint},${cloudAlpha})`);
      rg.addColorStop(1, `rgba(${cloudTint},0)`);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    daylight: makeSky('#1f3b61', '#48719c', '#98b4ce', 0.16, '255,255,255'),
    overcast: makeSky('#4b5563', '#6b7280', '#9ca3af', 0.24, '229,231,235'),
    goldenHour: makeSky('#1a243d', '#584457', '#d98a52', 0.18, '255,212,163'),
  };
}

export function createDioramaScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): DioramaSceneHandle {
  const scene = new THREE.Scene();

  const skyTextures = createHimalayanSkyTextures();
  const fogColors: Record<LightingMode, THREE.Color> = {
    daylight: new THREE.Color('#6b87a3'),
    overcast: new THREE.Color('#808994'),
    goldenHour: new THREE.Color('#7a6258'),
  };

  scene.background = skyTextures.daylight;
  scene.fog = new THREE.FogExp2('#6b87a3', 0.0105);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures = createProceduralTextures(maxAnisotropy);

  // Build modular geometry groups
  const terrain = buildTerrainAndVegetation(textures);
  const roadAndSigns = buildRoadAndSigns(textures);
  const vehicles = buildVehicles(isSoftwareGl);
  const electronics = buildElectronics(textures, roadAndSigns.getFrameAt, isSoftwareGl);
  const waves = buildDetectionWaves(
    electronics.sensorPosA,
    electronics.sensorDirA,
    electronics.sensorPosB,
    electronics.sensorDirB,
  );
  const baseAndPanels = buildBaseAndPanels(textures);

  // Add exhibition base into 01 — Main Terrain
  terrain.mainTerrainGroup.add(baseAndPanels.baseObjects);

  // Collection 13 — Cameras
  const camerasGroup = new THREE.Group();
  camerasGroup.name = '13 — Cameras';

  // Collection 14 — Lighting (Daylight, Overcast, Golden Hour)
  const lightingGroup = new THREE.Group();
  lightingGroup.name = '14 — Lighting';

  const keyLight = new THREE.DirectionalLight('#fff5e4', 2.85);
  keyLight.position.set(12, 17, 11);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 44;
  const d = 12.8;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3;
  lightingGroup.add(keyLight);

  const hemiLight = new THREE.HemisphereLight('#cde4ff', '#2b3328', 1.0);
  hemiLight.position.set(0, 20, 0);
  lightingGroup.add(hemiLight);

  const fillLight = new THREE.DirectionalLight('#b4d2ff', 0.85);
  fillLight.position.set(-14, 9, 10);
  lightingGroup.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#e0f2fe', 1.05);
  rimLight.position.set(-4, 11, -14);
  lightingGroup.add(rimLight);

  let overheadSoftbox: THREE.RectAreaLight | null = null;
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    overheadSoftbox = new THREE.RectAreaLight('#fff8ee', 1.5, 14, 8);
    overheadSoftbox.position.set(0, 14, 4);
    overheadSoftbox.lookAt(0, 1, 0);
    lightingGroup.add(overheadSoftbox);
  }

  // Assemble exact 14 Blender collections
  const collections: Record<string, THREE.Group> = {
    '01 — Main Terrain': terrain.mainTerrainGroup,
    '02 — Mountain 1': terrain.mountain1Group,
    '03 — Mountain 2': terrain.mountain2Group,
    '04 — Circular Road': roadAndSigns.roadGroup,
    '05 — Vegetation': terrain.vegetationGroup,
    '06 — Guardrails and Signs': roadAndSigns.guardrailsAndSignsGroup,
    '07 — Road A System': electronics.roadASystemGroup,
    '08 — Road B System': electronics.roadBSystemGroup,
    '09 — Vehicles': vehicles.group,
    '10 — Ultrasonic Waves': waves.group,
    '11 — Electronics': electronics.electronicsDisplayGroup,
    '12 — Dashboard': baseAndPanels.dashboardGroup,
    '13 — Cameras': camerasGroup,
    '14 — Lighting': lightingGroup,
  };

  Object.values(collections).forEach((grp) => scene.add(grp));

  let carAT = 0.84;
  let carBT = 0.16;
  const buzzerAudio = new PiezoBuzzerAudio();

  const placeCarOnRoad = (
    carGroup: THREE.Group,
    rawT: number,
    reverseDirection: boolean,
    laneOffset: number,
  ) => {
    const t = ((rawT % 1) + 1) % 1;
    const frame = roadAndSigns.getFrameAt(t);
    _pos
      .copy(frame.position)
      .addScaledVector(frame.right, laneOffset)
      .addScaledVector(frame.normal, 0.015);
    _tan.copy(frame.tangent);
    if (reverseDirection) _tan.negate();
    _up.copy(frame.normal);
    _right.crossVectors(_up, _tan).normalize();
    _up.crossVectors(_tan, _right).normalize();

    _mat4.makeBasis(_right, _up, _tan);
    _quat.setFromRotationMatrix(_mat4);

    carGroup.position.copy(_pos);
    carGroup.quaternion.copy(_quat);
  };

  placeCarOnRoad(vehicles.blueCar.group, carAT, false, -0.26);
  placeCarOnRoad(vehicles.redCar.group, carBT, true, 0.26);

  const stepBlueCar = (deltaT: number) => {
    carAT = (((carAT + deltaT) % 1) + 1) % 1;
    placeCarOnRoad(vehicles.blueCar.group, carAT, false, -0.26);
    vehicles.blueCar.wheels.forEach((w) => {
      w.rotation.x += deltaT * 36;
    });
  };

  const stepRedCar = (deltaT: number) => {
    carBT = (((carBT - deltaT) % 1) + 1) % 1;
    placeCarOnRoad(vehicles.redCar.group, carBT, true, 0.26);
    vehicles.redCar.wheels.forEach((w) => {
      w.rotation.x += deltaT * 36;
    });
  };

  const resetCars = () => {
    carAT = 0.84;
    carBT = 0.16;
    placeCarOnRoad(vehicles.blueCar.group, carAT, false, -0.26);
    placeCarOnRoad(vehicles.redCar.group, carBT, true, 0.26);
  };

  let lastLightingMode: LightingMode | null = null;
  const applyLightingMode = (mode: LightingMode) => {
    if (mode === lastLightingMode) return;
    lastLightingMode = mode;

    scene.background = skyTextures[mode];
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(fogColors[mode]);
      scene.fog.density = mode === 'overcast' ? 0.016 : mode === 'goldenHour' ? 0.013 : 0.010;
    }

    if (mode === 'daylight') {
      keyLight.position.set(12, 17, 11);
      keyLight.color.set('#fff5e4');
      keyLight.intensity = 2.85;
      keyLight.shadow.radius = 2.8;
      hemiLight.color.set('#cde4ff');
      hemiLight.groundColor.set('#2b3328');
      hemiLight.intensity = 1.0;
      fillLight.color.set('#b4d2ff');
      fillLight.intensity = 0.85;
      rimLight.color.set('#e0f2fe');
      rimLight.intensity = 1.05;
      if (overheadSoftbox) {
        overheadSoftbox.color.set('#fff8ee');
        overheadSoftbox.intensity = 1.5;
      }
      scene.environmentIntensity = 0.9;
    } else if (mode === 'overcast') {
      keyLight.position.set(6, 20, 8);
      keyLight.color.set('#e5e9f0');
      keyLight.intensity = 1.15;
      keyLight.shadow.radius = 5.5;
      hemiLight.color.set('#d8dee9');
      hemiLight.groundColor.set('#374151');
      hemiLight.intensity = 1.55;
      fillLight.color.set('#cbd5e1');
      fillLight.intensity = 1.15;
      rimLight.color.set('#e2e8f0');
      rimLight.intensity = 0.75;
      if (overheadSoftbox) {
        overheadSoftbox.color.set('#e2e8f0');
        overheadSoftbox.intensity = 2.4;
      }
      scene.environmentIntensity = 0.78;
    } else {
      // Golden Hour: Low warm Himalayan sun + cool blue shadow fill
      keyLight.position.set(-16, 6.2, 9);
      keyLight.color.set('#ffb46b');
      keyLight.intensity = 3.1;
      keyLight.shadow.radius = 3.2;
      hemiLight.color.set('#9bb4d8');
      hemiLight.groundColor.set('#2b201b');
      hemiLight.intensity = 0.85;
      fillLight.color.set('#7fa5d6');
      fillLight.intensity = 0.75;
      rimLight.color.set('#fdba74');
      rimLight.intensity = 1.4;
      if (overheadSoftbox) {
        overheadSoftbox.color.set('#fed7aa');
        overheadSoftbox.intensity = 0.9;
      }
      scene.environmentIntensity = 0.72;
    }

    vehicles.setLightingMode(mode);
    electronics.setLightingMode(mode);
    baseAndPanels.setLightingMode(mode);
  };

  const update = (
    delta: number,
    elapsed: number,
    controlsState: SimulationControlsState,
  ): SimulationTelemetry => {
    applyLightingMode(controlsState.lightingMode);
    buzzerAudio.setEnabled(controlsState.soundEnabled);

    if (controlsState.playing) {
      const step = 0.036 * Math.min(delta, 0.05);
      carAT = (carAT + step) % 1;
      carBT = (((carBT - step * 0.94) % 1) + 1) % 1;

      placeCarOnRoad(vehicles.blueCar.group, carAT, false, -0.26);
      placeCarOnRoad(vehicles.redCar.group, carBT, true, 0.26);

      const spin = delta * 5.2;
      vehicles.blueCar.wheels.forEach((w) => {
        w.rotation.x += spin;
      });
      vehicles.redCar.wheels.forEach((w) => {
        w.rotation.x += spin;
      });
    }

    const distAUnits = vehicles.blueCar.group.position.distanceTo(electronics.sensorPosA);
    const distBUnits = vehicles.redCar.group.position.distanceTo(electronics.sensorPosB);
    const roadADistanceCm = Math.round(distAUnits * 10);
    const roadBDistanceCm = Math.round(distBUnits * 10);

    const inRangeA =
      controlsState.sensorAEnabled &&
      roadADistanceCm <= controlsState.detectionRangeCm &&
      (carAT >= 0.68 || carAT <= 0.02);
    const inRangeB =
      controlsState.sensorBEnabled &&
      roadBDistanceCm <= controlsState.detectionRangeCm &&
      (carBT <= 0.32 || carBT >= 0.98);

    const ledAOn = inRangeA || controlsState.manualLedA;
    const ledBOn = inRangeB || controlsState.manualLedB;
    const buzzerAActive = inRangeA || controlsState.manualBuzzerA;
    const buzzerBActive = inRangeB || controlsState.manualBuzzerB;

    const blinkHigh = Math.sin(elapsed * 21) > -0.25;
    const intensityA = ledAOn ? (blinkHigh ? 2.4 : 0.25) : 0.03;
    const intensityB = ledBOn ? (blinkHigh ? 2.4 : 0.25) : 0.03;

    electronics.alertsA.forEach((target) => {
      target.ledDomeMat.emissiveIntensity = intensityA;
      target.ledHaloMat.opacity = ledAOn ? (blinkHigh ? 0.24 : 0.04) : 0.01;
      if (target.ledLight) {
        target.ledLight.intensity = ledAOn ? (blinkHigh ? 0.95 : 0.12) : 0;
      }
    });
    electronics.alertsB.forEach((target) => {
      target.ledDomeMat.emissiveIntensity = intensityB;
      target.ledHaloMat.opacity = ledBOn ? (blinkHigh ? 0.24 : 0.04) : 0.01;
      if (target.ledLight) {
        target.ledLight.intensity = ledBOn ? (blinkHigh ? 0.95 : 0.12) : 0;
      }
    });

    roadAndSigns.detectedPlacardMatA.emissiveIntensity = ledAOn
      ? blinkHigh
        ? 0.85
        : 0.20
      : 0.04;
    roadAndSigns.detectedPlacardMatB.emissiveIntensity = ledBOn
      ? blinkHigh
        ? 0.85
        : 0.20
      : 0.04;

    waves.update(elapsed, inRangeA, inRangeB, controlsState.showWaves);
    buzzerAudio.maybeBeep(performance.now(), buzzerAActive, buzzerBActive);

    const vehiclesInZoneCount = (inRangeA ? 1 : 0) + (inRangeB ? 1 : 0);
    let overallStatus: SimulationTelemetry['overallStatus'] = 'ALL CLEAR';
    if (vehiclesInZoneCount === 2) {
      overallStatus = 'DUAL BLIND-TURN ALERT';
    } else if (vehiclesInZoneCount === 1) {
      overallStatus = 'SINGLE APPROACH ALERT';
    } else if (
      controlsState.manualLedA ||
      controlsState.manualLedB ||
      controlsState.manualBuzzerA ||
      controlsState.manualBuzzerB
    ) {
      overallStatus = 'MANUAL TEST ALERT';
    }

    const telemetry: SimulationTelemetry = {
      roadADetected: inRangeA,
      roadBDetected: inRangeB,
      roadADistanceCm,
      roadBDistanceCm,
      sensorAActive: controlsState.sensorAEnabled,
      sensorBActive: controlsState.sensorBEnabled,
      ledAOn,
      ledBOn,
      buzzerAActive,
      buzzerBActive,
      vehiclesInZoneCount,
      overallStatus,
      roadACarT: carAT,
      roadBCarT: carBT,
    };

    textures.updateLiveDashboard(
      telemetry,
      controlsState.playing ? 'AUTO' : 'MANUAL',
      controlsState.lightingMode,
      controlsState.detectionRangeCm,
    );

    return telemetry;
  };

  return {
    scene,
    collections,
    update,
    stepBlueCar,
    stepRedCar,
    resetCars,
    dispose: () => {
      buzzerAudio.dispose();
      terrain.dispose();
      roadAndSigns.dispose();
      vehicles.dispose();
      electronics.dispose();
      waves.dispose();
      baseAndPanels.dispose();
      textures.disposeAll();
      Object.values(skyTextures).forEach((t) => t.dispose());
      envTex.dispose();
    },
  };
}
