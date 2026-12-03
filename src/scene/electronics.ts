import * as THREE from 'three';
import { LightingMode } from './constants';
import { ProceduralTextureSet } from './textures';

export interface AlertVisualTarget {
  ledDomeMat: THREE.MeshStandardMaterial;
  ledHaloMat: THREE.MeshBasicMaterial;
  ledLight: THREE.PointLight | null;
}

export interface ElectronicsBuildResult {
  roadASystemGroup: THREE.Group;
  roadBSystemGroup: THREE.Group;
  electronicsDisplayGroup: THREE.Group;
  sensorPosA: THREE.Vector3;
  sensorDirA: THREE.Vector3;
  sensorPosB: THREE.Vector3;
  sensorDirB: THREE.Vector3;
  alertsA: AlertVisualTarget[];
  alertsB: AlertVisualTarget[];
  setLightingMode: (mode: LightingMode) => void;
  dispose: () => void;
}

export function buildElectronics(
  textures: ProceduralTextureSet,
  getRoadFrameAt: (t: number) => {
    position: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    normal: THREE.Vector3;
  },
  isSoftwareGl: boolean,
): ElectronicsBuildResult {
  const roadASystemGroup = new THREE.Group();
  roadASystemGroup.name = '07 — Road A System';

  const roadBSystemGroup = new THREE.Group();
  roadBSystemGroup.name = '08 — Road B System';

  const electronicsDisplayGroup = new THREE.Group();
  electronicsDisplayGroup.name = '11 — Electronics';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const arduinoTopMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.arduinoPcb,
      roughness: 0.38,
      metalness: 0.14,
    }),
  );
  const pcbBackMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#084c66',
      roughness: 0.48,
      metalness: 0.12,
    }),
  );
  const hcsr04FrontMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.hcsr04Pcb,
      roughness: 0.36,
      metalness: 0.16,
    }),
  );
  const hcsr04MeshMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.hcsr04Mesh,
      roughness: 0.32,
      metalness: 0.72,
    }),
  );
  const silverMetalMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dce6',
      metalness: 0.90,
      roughness: 0.20,
    }),
  );
  const icBlackMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#14161a',
      roughness: 0.45,
      metalness: 0.08,
    }),
  );
  const darkPlasticMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#17191e',
      roughness: 0.68,
      metalness: 0.08,
    }),
  );
  const socketHoleMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#050608',
      roughness: 0.95,
    }),
  );
  const buzzerBodyMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#131519',
      roughness: 0.52,
      metalness: 0.06,
    }),
  );
  const goldPinMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      metalness: 0.92,
      roughness: 0.22,
    }),
  );
  const powerLedMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#16a34a',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const poleSteelMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#5c6878',
      metalness: 0.80,
      roughness: 0.30,
    }),
  );
  const acrylicMat = tMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: isSoftwareGl ? 0.18 : 0.14,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );

  const wireMaterials = {
    red: tMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.48 })),
    black: tMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.58 })),
    blue: tMat(new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.48 })),
    yellow: tMat(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.48 })),
  };

  // --- Macro-Detailed Arduino UNO R3 ---
  const createArduinoUNO = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const pcbGeo = tGeo(new THREE.BoxGeometry(0.68, 0.020, 0.52));
    const pcb = new THREE.Mesh(pcbGeo, [
      pcbBackMat,
      pcbBackMat,
      arduinoTopMat,
      pcbBackMat,
      pcbBackMat,
      pcbBackMat,
    ]);
    pcb.position.y = 0.010;
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    g.add(pcb);

    // Metallic Type-B USB Port + inner socket recess
    const usbGeo = tGeo(new THREE.BoxGeometry(0.145, 0.098, 0.118));
    const usb = new THREE.Mesh(usbGeo, silverMetalMat);
    usb.position.set(-0.28, 0.069, -0.10);
    usb.castShadow = true;
    g.add(usb);

    const usbPortGeo = tGeo(new THREE.BoxGeometry(0.012, 0.062, 0.078));
    const usbPort = new THREE.Mesh(usbPortGeo, socketHoleMat);
    usbPort.position.set(-0.352, 0.069, -0.10);
    g.add(usbPort);

    // Barrel DC Power Jack
    const dcGeo = tGeo(new THREE.BoxGeometry(0.132, 0.092, 0.090));
    const dc = new THREE.Mesh(dcGeo, darkPlasticMat);
    dc.position.set(-0.28, 0.066, 0.16);
    dc.castShadow = true;
    g.add(dc);

    // AMS1117 Voltage Regulator + 2 Electrolytic Capacitors
    const regGeo = tGeo(new THREE.BoxGeometry(0.048, 0.022, 0.042));
    const reg = new THREE.Mesh(regGeo, icBlackMat);
    reg.position.set(-0.18, 0.031, 0.14);
    g.add(reg);

    const capGeo = tGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.052, 14));
    for (const cz of [0.06, 0.12]) {
      const cap = new THREE.Mesh(capGeo, silverMetalMat);
      cap.position.set(-0.15, 0.046, cz);
      cap.castShadow = true;
      g.add(cap);
    }

    // 28-pin ATmega328P DIP IC + IC socket + silver pins along both sides
    const socketGeo = tGeo(new THREE.BoxGeometry(0.34, 0.018, 0.092));
    const socket = new THREE.Mesh(socketGeo, darkPlasticMat);
    socket.position.set(0.08, 0.028, 0.08);
    g.add(socket);

    const icGeo = tGeo(new THREE.BoxGeometry(0.32, 0.024, 0.072));
    const ic = new THREE.Mesh(icGeo, icBlackMat);
    ic.position.set(0.08, 0.045, 0.08);
    ic.castShadow = true;
    g.add(ic);

    const dipLegGeo = tGeo(new THREE.BoxGeometry(0.008, 0.018, 0.010));
    for (let p = 0; p < 14; p++) {
      const lx = -0.068 + p * 0.0225;
      for (const lz of [0.036, 0.124]) {
        const leg = new THREE.Mesh(dipLegGeo, silverMetalMat);
        leg.position.set(lx, 0.032, lz);
        g.add(leg);
      }
    }

    // ATmega16U2 SMD Chip & 16MHz Quartz Crystal
    const smdGeo = tGeo(new THREE.BoxGeometry(0.052, 0.014, 0.052));
    const smd = new THREE.Mesh(smdGeo, icBlackMat);
    smd.position.set(-0.14, 0.027, -0.09);
    g.add(smd);

    const xtalGeo = tGeo(new THREE.BoxGeometry(0.082, 0.026, 0.034));
    const xtal = new THREE.Mesh(xtalGeo, silverMetalMat);
    xtal.position.set(-0.07, 0.033, -0.02);
    g.add(xtal);

    // Digital & Analog Female Header Blocks with Pin Socket Holes
    const headerTopGeo = tGeo(new THREE.BoxGeometry(0.43, 0.064, 0.032));
    const headerTop = new THREE.Mesh(headerTopGeo, darkPlasticMat);
    headerTop.position.set(0.07, 0.052, -0.225);
    headerTop.castShadow = true;
    g.add(headerTop);

    const headerBotGeo = tGeo(new THREE.BoxGeometry(0.36, 0.064, 0.032));
    const headerBot = new THREE.Mesh(headerBotGeo, darkPlasticMat);
    headerBot.position.set(0.09, 0.052, 0.225);
    headerBot.castShadow = true;
    g.add(headerBot);

    const holeGeo = tGeo(new THREE.BoxGeometry(0.012, 0.004, 0.012));
    for (let i = 0; i < 16; i++) {
      const h = new THREE.Mesh(holeGeo, socketHoleMat);
      h.position.set(-0.125 + i * 0.0255, 0.085, -0.225);
      g.add(h);
    }
    for (let i = 0; i < 14; i++) {
      const h = new THREE.Mesh(holeGeo, socketHoleMat);
      h.position.set(-0.075 + i * 0.0255, 0.085, 0.225);
      g.add(h);
    }

    // Gold ICSP 6-pin Header + Green Power ON LED + Tactile Reset Switch
    const icspPinGeo = tGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.042, 6));
    for (let ix = 0; ix < 2; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        const pin = new THREE.Mesh(icspPinGeo, goldPinMat);
        pin.position.set(0.28 + ix * 0.022, 0.040, -0.02 + iz * 0.022);
        g.add(pin);
      }
    }

    const onLedGeo = tGeo(new THREE.BoxGeometry(0.018, 0.010, 0.012));
    const onLed = new THREE.Mesh(onLedGeo, powerLedMat);
    onLed.position.set(0.23, 0.025, -0.10);
    g.add(onLed);

    const resetBaseGeo = tGeo(new THREE.BoxGeometry(0.044, 0.018, 0.044));
    const resetBase = new THREE.Mesh(resetBaseGeo, silverMetalMat);
    resetBase.position.set(-0.24, 0.029, -0.20);
    g.add(resetBase);

    const resetBtnGeo = tGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 12));
    const resetBtn = new THREE.Mesh(resetBtnGeo, socketHoleMat);
    resetBtn.position.set(-0.24, 0.042, -0.20);
    g.add(resetBtn);

    g.scale.setScalar(scale);
    return g;
  };

  // --- Macro-Detailed HC-SR04 Ultrasonic Sensor ---
  const createHCSR04 = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const pcbGeo = tGeo(new THREE.BoxGeometry(0.45, 0.20, 0.018));
    const pcb = new THREE.Mesh(pcbGeo, [
      pcbBackMat,
      pcbBackMat,
      pcbBackMat,
      pcbBackMat,
      hcsr04FrontMat,
      pcbBackMat,
    ]);
    pcb.castShadow = true;
    g.add(pcb);

    // Dual Cylindrical Aluminum Transducers + Concentric Rim + Perforated Acoustic Grille
    const cylGeo = tGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.112, 24));
    cylGeo.rotateX(Math.PI / 2);
    const rimGeo = tGeo(new THREE.TorusGeometry(0.072, 0.007, 8, 24));
    const meshDiskGeo = tGeo(new THREE.CircleGeometry(0.066, 22));

    for (const sx of [-0.125, 0.125]) {
      const shell = new THREE.Mesh(cylGeo, silverMetalMat);
      shell.position.set(sx, 0.0, 0.062);
      shell.castShadow = true;
      g.add(shell);

      const rim = new THREE.Mesh(rimGeo, silverMetalMat);
      rim.position.set(sx, 0.0, 0.118);
      g.add(rim);

      const diaphragm = new THREE.Mesh(meshDiskGeo, hcsr04MeshMat);
      diaphragm.position.set(sx, 0.0, 0.119);
      g.add(diaphragm);
    }

    // 4.000 MHz Metal Crystal Oscillator on Front + Rear Amplifier ICs
    const xtalGeo = tGeo(new THREE.BoxGeometry(0.082, 0.036, 0.026));
    const xtal = new THREE.Mesh(xtalGeo, silverMetalMat);
    xtal.position.set(0, 0.044, 0.022);
    g.add(xtal);

    const rearIcGeo = tGeo(new THREE.BoxGeometry(0.086, 0.048, 0.014));
    [-0.12, 0.0, 0.12].forEach((rx) => {
      const ric = new THREE.Mesh(rearIcGeo, icBlackMat);
      ric.position.set(rx, 0.01, -0.015);
      g.add(ric);
    });

    // 4 Gold Header Pins (VCC, TRIG, ECHO, GND)
    const pinGeo = tGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.064, 6));
    for (let i = 0; i < 4; i++) {
      const pin = new THREE.Mesh(pinGeo, goldPinMat);
      pin.position.set(-0.045 + i * 0.03, -0.116, 0);
      g.add(pin);
    }

    g.scale.setScalar(scale);
    return g;
  };

  // --- Realistic Translucent Epoxy Warning LED (No Cartoon Oversized Glow) ---
  const createWarningLED = (
    name: string,
    includePointLight: boolean,
    scale = 1.0,
  ): { group: THREE.Group; target: AlertVisualTarget } => {
    const g = new THREE.Group();
    g.name = name;

    const ledDomeMat = tMat(
      new THREE.MeshStandardMaterial({
        color: '#b91c1c',
        emissive: '#ef4444',
        emissiveIntensity: 1.8,
        roughness: 0.10,
        metalness: 0.04,
      }),
    );

    const collarGeo = tGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.020, 16));
    const collar = new THREE.Mesh(collarGeo, darkPlasticMat);
    collar.position.y = 0.01;
    g.add(collar);

    const stemGeo = tGeo(new THREE.CylinderGeometry(0.029, 0.029, 0.046, 16));
    const stem = new THREE.Mesh(stemGeo, ledDomeMat);
    stem.position.y = 0.043;
    g.add(stem);

    const domeGeo = tGeo(new THREE.SphereGeometry(0.029, 16, 12));
    const dome = new THREE.Mesh(domeGeo, ledDomeMat);
    dome.position.y = 0.066;
    g.add(dome);

    // Subtle tight physical optical bloom halo
    const ledHaloMat = tMat(
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const haloGeo = tGeo(new THREE.SphereGeometry(0.062, 14, 10));
    const halo = new THREE.Mesh(haloGeo, ledHaloMat);
    halo.position.y = 0.064;
    g.add(halo);

    let ledLight: THREE.PointLight | null = null;
    if (includePointLight) {
      ledLight = new THREE.PointLight('#ef4444', 0.75, 2.2, 2);
      ledLight.position.set(0, 0.10, 0);
      g.add(ledLight);
    }

    g.scale.setScalar(scale);
    return { group: g, target: { ledDomeMat, ledHaloMat, ledLight } };
  };

  const createActiveBuzzer = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const bodyGeo = tGeo(new THREE.CylinderGeometry(0.060, 0.060, 0.088, 22));
    const body = new THREE.Mesh(bodyGeo, buzzerBodyMat);
    body.position.y = 0.044;
    body.castShadow = true;
    g.add(body);

    const bevelGeo = tGeo(new THREE.TorusGeometry(0.056, 0.004, 8, 22));
    bevelGeo.rotateX(Math.PI / 2);
    const bevel = new THREE.Mesh(bevelGeo, buzzerBodyMat);
    bevel.position.y = 0.087;
    g.add(bevel);

    const ringGeo = tGeo(new THREE.TorusGeometry(0.020, 0.004, 8, 18));
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, silverMetalMat);
    ring.position.y = 0.090;
    g.add(ring);

    const holeGeo = tGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.010, 14));
    const hole = new THREE.Mesh(holeGeo, socketHoleMat);
    hole.position.y = 0.086;
    g.add(hole);

    g.scale.setScalar(scale);
    return g;
  };

  const createResistor220 = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const bodyMat = tMat(new THREE.MeshStandardMaterial({ color: '#d4be94', roughness: 0.52 }));
    const redBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 }));
    const brownBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.42 }));
    const goldBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.88, roughness: 0.24 }));

    const cylGeo = tGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 12));
    cylGeo.rotateZ(Math.PI / 2);
    const body = new THREE.Mesh(cylGeo, bodyMat);
    body.position.y = 0.022;
    body.castShadow = true;
    g.add(body);

    const bandGeo = tGeo(new THREE.CylinderGeometry(0.0195, 0.0195, 0.01, 12));
    bandGeo.rotateZ(Math.PI / 2);
    const bands: [number, THREE.Material][] = [
      [-0.026, redBandMat],
      [-0.010, redBandMat],
      [0.006, brownBandMat],
      [0.028, goldBandMat],
    ];
    bands.forEach(([bx, bm]) => {
      const band = new THREE.Mesh(bandGeo, bm);
      band.position.set(bx, 0.022, 0);
      g.add(band);
    });

    const leadGeo = tGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6));
    leadGeo.rotateZ(Math.PI / 2);
    const lead = new THREE.Mesh(leadGeo, silverMetalMat);
    lead.position.y = 0.022;
    g.add(lead);

    g.scale.setScalar(scale);
    return g;
  };

  const bootGeo = tGeo(new THREE.BoxGeometry(0.022, 0.032, 0.022));
  const addJumperWire = (
    parent: THREE.Group,
    pts: THREE.Vector3[],
    colorKey: keyof typeof wireMaterials,
    radius = 0.011,
    addDupontBoots = true,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = tGeo(new THREE.TubeGeometry(curve, 22, radius, 7, false));
    const mesh = new THREE.Mesh(geo, wireMaterials[colorKey]);
    mesh.castShadow = true;
    parent.add(mesh);

    if (addDupontBoots && pts.length >= 2) {
      const startBoot = new THREE.Mesh(bootGeo, darkPlasticMat);
      startBoot.position.copy(pts[0]);
      const endBoot = new THREE.Mesh(bootGeo, darkPlasticMat);
      endBoot.position.copy(pts[pts.length - 1]);
      parent.add(startBoot, endBoot);
    }
  };

  const createAcrylicEnclosure = (
    name: string,
    w: number,
    h: number,
    d: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const boxGeo = tGeo(new THREE.BoxGeometry(w, h, d));
    const box = new THREE.Mesh(boxGeo, acrylicMat);
    box.position.y = h * 0.5;
    box.renderOrder = 8;
    g.add(box);

    const postGeo = tGeo(new THREE.CylinderGeometry(0.012, 0.012, h, 8));
    for (const sx of [-w * 0.47, w * 0.47]) {
      for (const sz of [-d * 0.47, d * 0.47]) {
        const post = new THREE.Mesh(postGeo, goldPinMat);
        post.position.set(sx, h * 0.5, sz);
        g.add(post);
      }
    }
    return g;
  };

  const alertsA: AlertVisualTarget[] = [];
  const alertsB: AlertVisualTarget[] = [];
  const stationLights: THREE.PointLight[] = [];

  // --- 1. Roadside Detection Stations (07 — Road A System & 08 — Road B System) ---
  const buildRoadsideStation = (
    targetGroup: THREE.Group,
    roadTag: 'A' | 'B',
    tStation: number,
    tCarApproach: number,
    sideSign: number,
    alertsList: AlertVisualTarget[],
  ): { sensorPos: THREE.Vector3; sensorDir: THREE.Vector3 } => {
    const stFrame = getRoadFrameAt(tStation);
    const carFrame = getRoadFrameAt(tCarApproach);

    const stationPos = stFrame.position.clone().addScaledVector(stFrame.right, sideSign * 0.72);

    const station = new THREE.Group();
    station.name = `Road_${roadTag}_Detection_Station`;
    station.position.copy(stationPos);

    const footingGeo = tGeo(new THREE.BoxGeometry(0.26, 0.06, 0.26));
    const footing = new THREE.Mesh(footingGeo, darkPlasticMat);
    footing.position.y = 0.03;
    footing.castShadow = true;
    footing.receiveShadow = true;
    station.add(footing);

    const postGeo = tGeo(new THREE.CylinderGeometry(0.024, 0.030, 0.52, 14));
    const post = new THREE.Mesh(postGeo, poleSteelMat);
    post.position.y = 0.28;
    post.castShadow = true;
    station.add(post);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.42, 0);
    const toCar = carFrame.position.clone().sub(stationPos);
    toCar.y = 0;
    toCar.normalize();
    headPivot.rotation.y = Math.atan2(toCar.x, toCar.z);

    const panelGeo = tGeo(new THREE.BoxGeometry(0.56, 0.28, 0.04));
    const panel = new THREE.Mesh(panelGeo, darkPlasticMat);
    panel.castShadow = true;
    headPivot.add(panel);

    const hcsr = createHCSR04(`Road_${roadTag}_HC_SR04_Sensor`, 0.92);
    hcsr.position.set(0, -0.02, 0.03);
    headPivot.add(hcsr);

    const led = createWarningLED(`Road_${roadTag}_Warning_LED`, true, 1.12);
    led.group.position.set(-0.19, 0.14, 0.01);
    headPivot.add(led.group);
    alertsList.push(led.target);

    const buzzer = createActiveBuzzer(`Road_${roadTag}_5V_Buzzer`, 0.95);
    buzzer.position.set(0.19, 0.14, 0.01);
    headPivot.add(buzzer);

    if (!isSoftwareGl) {
      const lamp = new THREE.PointLight('#bae6fd', 0.0, 2.8, 2);
      lamp.position.set(0, 0.34, 0.18);
      headPivot.add(lamp);
      stationLights.push(lamp);
    }

    station.add(headPivot);

    // Roadside Arduino UNO in Transparent Protective Acrylic Enclosure
    const encOffset = new THREE.Vector3(roadTag === 'A' ? -0.45 : 0.45, 0.0, 0.42);
    const encGroup = new THREE.Group();
    encGroup.position.copy(encOffset);
    encGroup.rotation.y = roadTag === 'A' ? 0.25 : -0.25;

    const trayGeo = tGeo(new THREE.BoxGeometry(0.84, 0.03, 0.68));
    const tray = new THREE.Mesh(trayGeo, darkPlasticMat);
    tray.position.y = 0.015;
    tray.receiveShadow = true;
    encGroup.add(tray);

    const uno = createArduinoUNO(`Road_${roadTag}_Roadside_Arduino_UNO`, 0.92);
    uno.position.y = 0.03;
    encGroup.add(uno);

    const res = createResistor220(`Road_${roadTag}_Roadside_220_Ohm`, 1.0);
    res.position.set(0.28, 0.04, 0.20);
    encGroup.add(res);

    const enclosure = createAcrylicEnclosure(`Road_${roadTag}_Acrylic_Enclosure`, 0.82, 0.22, 0.66);
    enclosure.position.y = 0.03;
    encGroup.add(enclosure);

    station.add(encGroup);

    const conduitEnd = new THREE.Vector3(0, 0.38, 0);
    addJumperWire(
      station,
      [
        new THREE.Vector3(encOffset.x, 0.06, encOffset.z),
        new THREE.Vector3(encOffset.x * 0.4, 0.06, encOffset.z * 0.4),
        new THREE.Vector3(0.03, 0.15, 0.03),
        conduitEnd,
      ],
      'blue',
      0.011,
      false,
    );
    addJumperWire(
      station,
      [
        new THREE.Vector3(encOffset.x + 0.04, 0.06, encOffset.z),
        new THREE.Vector3(encOffset.x * 0.4 + 0.04, 0.06, encOffset.z * 0.4),
        new THREE.Vector3(-0.03, 0.15, 0.03),
        conduitEnd,
      ],
      'yellow',
      0.011,
      false,
    );
    addJumperWire(
      station,
      [
        new THREE.Vector3(encOffset.x - 0.04, 0.06, encOffset.z),
        new THREE.Vector3(encOffset.x * 0.4 - 0.04, 0.06, encOffset.z * 0.4),
        new THREE.Vector3(0, 0.15, -0.03),
        conduitEnd,
      ],
      'red',
      0.011,
      false,
    );

    targetGroup.add(station);

    const sensorPos = stationPos
      .clone()
      .add(new THREE.Vector3(0, 0.40, 0))
      .addScaledVector(toCar, 0.10);
    return { sensorPos, sensorDir: toCar };
  };

  const stAInfo = buildRoadsideStation(roadASystemGroup, 'A', 0.905, 0.82, 1, alertsA);
  const stBInfo = buildRoadsideStation(roadBSystemGroup, 'B', 0.095, 0.18, -1, alertsB);

  // --- 2. Front Electronics Presentation Display (11 — Electronics) ---
  const buildControlUnitDisplay = (
    unitTag: 'A' | 'B',
    centerX: number,
    boardTexture: THREE.Texture,
    alertsList: AlertVisualTarget[],
  ) => {
    const unit = new THREE.Group();
    unit.name = `Road_${unitTag}_Control_Unit_Display`;
    unit.position.set(centerX, 0.41, 4.55);

    const boardGeo = tGeo(new THREE.BoxGeometry(3.15, 0.06, 1.55));
    const topMat = tMat(
      new THREE.MeshStandardMaterial({
        map: boardTexture,
        roughness: 0.42,
        metalness: 0.10,
      }),
    );
    const board = new THREE.Mesh(boardGeo, [
      darkPlasticMat,
      darkPlasticMat,
      topMat,
      darkPlasticMat,
      darkPlasticMat,
      darkPlasticMat,
    ]);
    board.position.y = 0.03;
    board.receiveShadow = true;
    board.castShadow = true;
    unit.add(board);

    const uno = createArduinoUNO(`Display_${unitTag}_Arduino_UNO`, 1.45);
    uno.position.set(-0.85, 0.06, 0.02);
    unit.add(uno);

    const hcsr = createHCSR04(`Display_${unitTag}_HC_SR04`, 1.45);
    hcsr.position.set(0.05, 0.22, -0.18);
    hcsr.rotation.x = -0.35;
    unit.add(hcsr);

    const res = createResistor220(`Display_${unitTag}_220_Ohm_Resistor`, 1.85);
    res.position.set(0.48, 0.07, 0.12);
    unit.add(res);

    const led = createWarningLED(`Display_${unitTag}_Red_LED`, false, 1.72);
    led.group.position.set(0.84, 0.06, 0.12);
    unit.add(led.group);
    alertsList.push(led.target);

    const buzzer = createActiveBuzzer(`Display_${unitTag}_Active_Buzzer`, 1.75);
    buzzer.position.set(1.18, 0.06, -0.02);
    unit.add(buzzer);

    // Organized Jumper Wires with black DuPont crimp housings
    addJumperWire(
      unit,
      [
        new THREE.Vector3(-0.62, 0.15, -0.30),
        new THREE.Vector3(-0.35, 0.26, -0.34),
        new THREE.Vector3(-0.02, 0.14, -0.22),
      ],
      'blue',
      0.014,
      true,
    );

    addJumperWire(
      unit,
      [
        new THREE.Vector3(-0.56, 0.15, -0.30),
        new THREE.Vector3(-0.28, 0.24, -0.28),
        new THREE.Vector3(0.03, 0.14, -0.20),
      ],
      'yellow',
      0.014,
      true,
    );

    addJumperWire(
      unit,
      [
        new THREE.Vector3(-0.72, 0.15, 0.34),
        new THREE.Vector3(-0.35, 0.14, 0.40),
        new THREE.Vector3(-0.05, 0.12, -0.12),
      ],
      'red',
      0.014,
      true,
    );

    addJumperWire(
      unit,
      [
        new THREE.Vector3(-0.66, 0.15, 0.34),
        new THREE.Vector3(-0.20, 0.11, 0.44),
        new THREE.Vector3(0.84, 0.08, 0.28),
        new THREE.Vector3(1.18, 0.08, 0.12),
      ],
      'black',
      0.014,
      true,
    );

    addJumperWire(
      unit,
      [
        new THREE.Vector3(-0.48, 0.15, -0.30),
        new THREE.Vector3(0.05, 0.14, 0.18),
        new THREE.Vector3(0.32, 0.10, 0.12),
      ],
      'red',
      0.014,
      true,
    );

    addJumperWire(
      unit,
      [new THREE.Vector3(0.64, 0.10, 0.12), new THREE.Vector3(0.75, 0.10, 0.12)],
      'yellow',
      0.013,
      true,
    );

    addJumperWire(
      unit,
      [
        new THREE.Vector3(-0.42, 0.15, -0.30),
        new THREE.Vector3(0.55, 0.20, -0.38),
        new THREE.Vector3(1.14, 0.12, -0.08),
      ],
      'yellow',
      0.014,
      true,
    );

    const cover = createAcrylicEnclosure(`Display_${unitTag}_Acrylic_Cover`, 3.08, 0.42, 1.48);
    cover.position.y = 0.06;
    unit.add(cover);

    electronicsDisplayGroup.add(unit);
  };

  buildControlUnitDisplay('A', -5.75, textures.controlUnitBoardA, alertsA);
  buildControlUnitDisplay('B', 5.75, textures.controlUnitBoardB, alertsB);

  const setLightingMode = (mode: LightingMode) => {
    const int = mode === 'goldenHour' ? 0.55 : mode === 'overcast' ? 0.35 : 0.0;
    stationLights.forEach((l) => {
      l.intensity = int;
    });
  };

  return {
    roadASystemGroup,
    roadBSystemGroup,
    electronicsDisplayGroup,
    sensorPosA: stAInfo.sensorPos,
    sensorDirA: stAInfo.sensorDir,
    sensorPosB: stBInfo.sensorPos,
    sensorDirB: stBInfo.sensorDir,
    alertsA,
    alertsB,
    setLightingMode,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
