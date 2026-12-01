import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { SimulationTelemetry } from './constants';
import { createProceduralTextures } from './textures';
import { buildMountainTerrain } from './terrain';
import { buildRoadAndSigns } from './road';
import { buildVehicles } from './vehicles';
import { buildElectronics } from './electronics';
import { buildDetectionWaves } from './waves';
import { buildBaseAndPanels } from './baseAndPanels';
import { PiezoBuzzerAudio } from './audio';

export interface DioramaSceneHandle {
  scene: THREE.Scene;
  collections: Record<string, THREE.Group>;
  update: (delta: number, elapsed: number, simPlaying: boolean, soundEnabled: boolean) => SimulationTelemetry;
  resetCars: () => void;
  dispose: () => void;
}

// Reusable math objects (zero GC in render loop)
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();

export function createDioramaScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): DioramaSceneHandle {
  const scene = new THREE.Scene();
  const bgHex = '#10141c';
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.016);

  // Mandatory Studio Environment Reflection via RoomEnvironment
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures = createProceduralTextures(maxAnisotropy);

  // Build all 10 Collections matching Blender scene organization
  const terrain = buildMountainTerrain(textures.terrainDetail);
  const roadAndSigns = buildRoadAndSigns(textures);
  const vehicles = buildVehicles();
  const electronics = buildElectronics(textures, roadAndSigns.getFrameAt, isSoftwareGl);
  const waves = buildDetectionWaves(
    electronics.sensorPosA,
    electronics.sensorDirA,
    electronics.sensorPosB,
    electronics.sensorDirB,
  );
  const baseAndPanels = buildBaseAndPanels(textures);

  // Collection 10: Lighting and Cameras (Studio 3-Point + Softboxes)
  const lightingGroup = new THREE.Group();
  lightingGroup.name = 'Lighting and Cameras';

  // Warm Key Light (1 shadow caster with tight bounds covering 18x12 diorama)
  const keyLight = new THREE.DirectionalLight('#fff2df', 2.4);
  keyLight.position.set(11, 16, 12);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 42;
  const d = 12.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3;
  lightingGroup.add(keyLight);

  // Cool Sky/Ground Hemisphere Fill
  const hemiLight = new THREE.HemisphereLight('#b6d4ff', '#1e2430', 0.85);
  hemiLight.position.set(0, 18, 0);
  lightingGroup.add(hemiLight);

  // Cool Blue Fill Light from left-front
  const fillLight = new THREE.DirectionalLight('#9cc2ff', 0.85);
  fillLight.position.set(-14, 9, 10);
  lightingGroup.add(fillLight);

  // Subtle Rim Backlight to carve Himalayan peaks against dark studio backdrop
  const rimLight = new THREE.DirectionalLight('#dbeafe', 1.15);
  rimLight.position.set(-4, 10, -14);
  lightingGroup.add(rimLight);

  // Studio Softboxes (RectAreaLight) when running on hardware GPU
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const overheadSoftbox = new THREE.RectAreaLight('#fff7ed', 2.2, 14, 8);
    overheadSoftbox.position.set(0, 14, 4);
    overheadSoftbox.lookAt(0, 1, 0);
    lightingGroup.add(overheadSoftbox);

    const frontDisplaySoftbox = new THREE.RectAreaLight('#e0f2fe', 1.4, 14, 3);
    frontDisplaySoftbox.position.set(0, 5.2, 10.5);
    frontDisplaySoftbox.lookAt(0, 0.7, 4.4);
    lightingGroup.add(frontDisplaySoftbox);
  }

  // Assemble the 10 Collections into scene
  const collections: Record<string, THREE.Group> = {
    'Mountain Terrain': terrain.group,
    'Road System': roadAndSigns.roadGroup,
    'Vehicles': vehicles.group,
    'Road A Electronics': electronics.roadAGroup,
    'Road B Electronics': electronics.roadBGroup,
    'Warning Signs': roadAndSigns.signsGroup,
    'Detection Waves': waves.group,
    'Exhibition Base': baseAndPanels.baseGroup,
    'Information Panels': baseAndPanels.panelsGroup,
    'Lighting and Cameras': lightingGroup,
  };

  Object.values(collections).forEach((grp) => scene.add(grp));

  // Vehicle animation state (initialized in active detection zone so initial view shows active alert)
  let carAT = 0.11;
  let carBT = 0.89;
  const buzzerAudio = new PiezoBuzzerAudio();

  const placeCarOnRoad = (carGroup: THREE.Group, t: number, reverseDirection: boolean, laneOffset: number) => {
    const frame = roadAndSigns.getFrameAt(t);
    _pos.copy(frame.position).addScaledVector(frame.right, laneOffset).addScaledVector(frame.normal, 0.015);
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

  // Initial placement
  placeCarOnRoad(vehicles.blueCar.group, carAT, false, 0.24);
  placeCarOnRoad(vehicles.redCar.group, carBT, true, -0.24);

  const resetCars = () => {
    carAT = 0.09;
    carBT = 0.91;
    placeCarOnRoad(vehicles.blueCar.group, carAT, false, 0.24);
    placeCarOnRoad(vehicles.redCar.group, carBT, true, -0.24);
  };

  const update = (
    delta: number,
    elapsed: number,
    simPlaying: boolean,
    soundEnabled: boolean,
  ): SimulationTelemetry => {
    buzzerAudio.setEnabled(soundEnabled);

    if (simPlaying) {
      const speed = 0.048 * Math.min(delta, 0.05);
      carAT += speed;
      carBT -= speed * 0.92; // slight asymmetry feels natural

      // Loop seamlessly from road entrance up to hairpin approach
      if (carAT > 0.41) carAT = 0.03;
      if (carBT < 0.59) carBT = 0.97;

      placeCarOnRoad(vehicles.blueCar.group, carAT, false, 0.24);
      placeCarOnRoad(vehicles.redCar.group, carBT, true, -0.24);

      const wheelSpin = delta * 5.2;
      vehicles.blueCar.wheels.forEach((w) => {
        w.rotation.x += wheelSpin;
      });
      vehicles.redCar.wheels.forEach((w) => {
        w.rotation.x += wheelSpin;
      });
    }

    // Compute real-world distance from each vehicle to its HC-SR04 ultrasonic sensor
    // Sensor A is near t=0.17, detects approaching blue car when t in [0.05, 0.28]
    const distAUnits = vehicles.blueCar.group.position.distanceTo(electronics.sensorPosA);
    const distBUnits = vehicles.redCar.group.position.distanceTo(electronics.sensorPosB);
    const roadADistanceCm = Math.round(distAUnits * 10);
    const roadBDistanceCm = Math.round(distBUnits * 10);

    const roadADetected = carAT >= 0.04 && carAT <= 0.29;
    const roadBDetected = carBT <= 0.96 && carBT >= 0.71;

    // Blink warning LEDs at ~3.5 Hz when vehicle is detected
    const blinkPhase = Math.sin(elapsed * 20) > -0.25;
    const ledIntensityA = roadADetected ? (blinkPhase ? 2.6 : 0.45) : 0.08;
    const ledIntensityB = roadBDetected ? (blinkPhase ? 2.6 : 0.45) : 0.08;

    electronics.alertsA.forEach((target) => {
      target.ledDomeMat.emissiveIntensity = ledIntensityA;
      target.ledHaloMat.opacity = roadADetected ? (blinkPhase ? 0.34 : 0.08) : 0.02;
      if (target.ledLight) target.ledLight.intensity = roadADetected ? (blinkPhase ? 0.95 : 0.2) : 0;
    });
    electronics.alertsB.forEach((target) => {
      target.ledDomeMat.emissiveIntensity = ledIntensityB;
      target.ledHaloMat.opacity = roadBDetected ? (blinkPhase ? 0.34 : 0.08) : 0.02;
      if (target.ledLight) target.ledLight.intensity = roadBDetected ? (blinkPhase ? 0.95 : 0.2) : 0;
    });

    roadAndSigns.detectedPlacardMatA.emissiveIntensity = roadADetected ? (blinkPhase ? 0.85 : 0.25) : 0.05;
    roadAndSigns.detectedPlacardMatB.emissiveIntensity = roadBDetected ? (blinkPhase ? 0.85 : 0.25) : 0.05;

    waves.update(elapsed, roadADetected, roadBDetected);
    if (simPlaying) {
      buzzerAudio.maybeBeep(performance.now(), roadADetected, roadBDetected);
    }

    return {
      roadADetected,
      roadBDetected,
      roadADistanceCm,
      roadBDistanceCm,
      roadACarT: carAT,
      roadBCarT: carBT,
    };
  };

  return {
    scene,
    collections,
    update,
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
      envTex.dispose();
    },
  };
}
