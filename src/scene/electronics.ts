import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface AlertVisualTarget {
  ledDomeMat: THREE.MeshStandardMaterial;
  ledHaloMat: THREE.MeshBasicMaterial;
  ledLight: THREE.PointLight | null;
}

export interface ElectronicsBuildResult {
  roadAGroup: THREE.Group;
  roadBGroup: THREE.Group;
  displayAreaGroup: THREE.Group;
  sensorPosA: THREE.Vector3;
  sensorDirA: THREE.Vector3;
  sensorPosB: THREE.Vector3;
  sensorDirB: THREE.Vector3;
  alertsA: AlertVisualTarget[];
  alertsB: AlertVisualTarget[];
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
  const roadAGroup = new THREE.Group();
  roadAGroup.name = 'Road A Electronics';

  const roadBGroup = new THREE.Group();
  roadBGroup.name = 'Road B Electronics';

  const displayAreaGroup = new THREE.Group();
  displayAreaGroup.name = 'Electronics_Display_Units';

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

  // Shared PBR component materials
  const arduinoTopMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.arduinoPcb,
      roughness: 0.42,
      metalness: 0.12,
    }),
  );
  const pcbBackMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#094e68',
      roughness: 0.5,
      metalness: 0.1,
    }),
  );
  const hcsr04FrontMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.hcsr04Pcb,
      roughness: 0.4,
      metalness: 0.15,
    }),
  );
  const silverMetalMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dce6',
      metalness: 0.88,
      roughness: 0.22,
    }),
  );
  const meshFaceMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.72,
      roughness: 0.45,
    }),
  );
  const darkPlasticMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#181a1f',
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const buzzerBodyMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#14161a',
      roughness: 0.55,
      metalness: 0.06,
    }),
  );
  const goldPinMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      metalness: 0.9,
      roughness: 0.25,
    }),
  );
  const poleSteelMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#64748b',
      metalness: 0.78,
      roughness: 0.32,
    }),
  );
  const acrylicMat = tMat(
    new THREE.MeshPhysicalMaterial({
      color: '#dbeafe',
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.18,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );

  // Wire materials (Red, Black, Blue, Yellow)
  const wireMaterials = {
    red: tMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })),
    black: tMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.6 })),
    blue: tMat(new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5 })),
    yellow: tMat(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 })),
  };

  // --- Reusable Builders ---
  const createArduinoUNO = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    // Blue PCB (0.68 x 0.022 x 0.52)
    const pcbGeo = tGeo(new THREE.BoxGeometry(0.68, 0.022, 0.52));
    const pcb = new THREE.Mesh(pcbGeo, [
      pcbBackMat,
      pcbBackMat,
      arduinoTopMat,
      pcbBackMat,
      pcbBackMat,
      pcbBackMat,
    ]);
    pcb.position.y = 0.011;
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    g.add(pcb);

    // Silver USB-B Port (left edge)
    const usbGeo = tGeo(new THREE.BoxGeometry(0.14, 0.10, 0.12));
    const usb = new THREE.Mesh(usbGeo, silverMetalMat);
    usb.position.set(-0.28, 0.072, -0.10);
    usb.castShadow = true;
    g.add(usb);

    // Black DC Power Barrel Jack
    const dcGeo = tGeo(new THREE.BoxGeometry(0.13, 0.095, 0.09));
    const dc = new THREE.Mesh(dcGeo, darkPlasticMat);
    dc.position.set(-0.28, 0.07, 0.16);
    dc.castShadow = true;
    g.add(dc);

    // ATmega328P Microcontroller IC + socket
    const icGeo = tGeo(new THREE.BoxGeometry(0.32, 0.036, 0.08));
    const ic = new THREE.Mesh(icGeo, darkPlasticMat);
    ic.position.set(0.08, 0.04, 0.08);
    g.add(ic);

    // 16MHz Crystal Oscillator
    const xtalGeo = tGeo(new THREE.BoxGeometry(0.08, 0.028, 0.036));
    const xtal = new THREE.Mesh(xtalGeo, silverMetalMat);
    xtal.position.set(-0.07, 0.036, -0.02);
    g.add(xtal);

    // Digital & Analog Black Pin Headers
    const headerTopGeo = tGeo(new THREE.BoxGeometry(0.42, 0.065, 0.032));
    const headerTop = new THREE.Mesh(headerTopGeo, darkPlasticMat);
    headerTop.position.set(0.07, 0.054, -0.225);
    g.add(headerTop);

    const headerBotGeo = tGeo(new THREE.BoxGeometry(0.36, 0.065, 0.032));
    const headerBot = new THREE.Mesh(headerBotGeo, darkPlasticMat);
    headerBot.position.set(0.09, 0.054, 0.225);
    g.add(headerBot);

    // ICSP 2x3 Pins + Reset Button
    const resetGeo = tGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.028, 10));
    const resetBtn = new THREE.Mesh(resetGeo, silverMetalMat);
    resetBtn.position.set(-0.24, 0.036, -0.20);
    g.add(resetBtn);

    g.scale.setScalar(scale);
    return g;
  };

  const createHCSR04 = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    // PCB upright facing +Z: 0.45 wide, 0.20 tall, 0.018 thick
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

    // Two silver cylindrical ultrasonic transducers facing +Z
    const cylGeo = tGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.11, 20));
    cylGeo.rotateX(Math.PI / 2);
    const innerGeo = tGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.114, 16));
    innerGeo.rotateX(Math.PI / 2);

    for (const sx of [-0.125, 0.125]) {
      const shell = new THREE.Mesh(cylGeo, silverMetalMat);
      shell.position.set(sx, 0.0, 0.062);
      shell.castShadow = true;
      g.add(shell);

      const diaphragm = new THREE.Mesh(innerGeo, meshFaceMat);
      diaphragm.position.set(sx, 0.0, 0.064);
      g.add(diaphragm);
    }

    // Crystal canister between transducers
    const xtalGeo = tGeo(new THREE.BoxGeometry(0.075, 0.035, 0.025));
    const xtal = new THREE.Mesh(xtalGeo, silverMetalMat);
    xtal.position.set(0, 0.04, 0.02);
    g.add(xtal);

    // 4 Pin Header at bottom
    const pinGeo = tGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6));
    for (let i = 0; i < 4; i++) {
      const pin = new THREE.Mesh(pinGeo, goldPinMat);
      pin.position.set(-0.045 + i * 0.03, -0.115, 0);
      g.add(pin);
    }

    g.scale.setScalar(scale);
    return g;
  };

  const createWarningLED = (
    name: string,
    includePointLight: boolean,
    scale = 1.0,
  ): { group: THREE.Group; target: AlertVisualTarget } => {
    const g = new THREE.Group();
    g.name = name;

    const ledDomeMat = tMat(
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ef4444',
        emissiveIntensity: 2.2,
        roughness: 0.15,
        metalness: 0.05,
      }),
    );

    const collarGeo = tGeo(new THREE.CylinderGeometry(0.038, 0.044, 0.02, 14));
    const collar = new THREE.Mesh(collarGeo, darkPlasticMat);
    collar.position.y = 0.01;
    g.add(collar);

    const stemGeo = tGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.048, 14));
    const stem = new THREE.Mesh(stemGeo, ledDomeMat);
    stem.position.y = 0.044;
    g.add(stem);

    const domeGeo = tGeo(new THREE.SphereGeometry(0.032, 14, 10));
    const dome = new THREE.Mesh(domeGeo, ledDomeMat);
    dome.position.y = 0.068;
    g.add(dome);

    // Subtle soft red glow halo (clean, no bloom blowout)
    const ledHaloMat = tMat(
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const haloGeo = tGeo(new THREE.SphereGeometry(0.082, 14, 10));
    const halo = new THREE.Mesh(haloGeo, ledHaloMat);
    halo.position.y = 0.065;
    g.add(halo);

    let ledLight: THREE.PointLight | null = null;
    if (includePointLight) {
      ledLight = new THREE.PointLight('#ef4444', 0.85, 2.2, 2);
      ledLight.position.set(0, 0.10, 0);
      g.add(ledLight);
    }

    g.scale.setScalar(scale);
    return { group: g, target: { ledDomeMat, ledHaloMat, ledLight } };
  };

  const createActiveBuzzer = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const bodyGeo = tGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.088, 18));
    const body = new THREE.Mesh(bodyGeo, buzzerBodyMat);
    body.position.y = 0.044;
    body.castShadow = true;
    g.add(body);

    // Top acoustic sound outlet ring
    const ringGeo = tGeo(new THREE.TorusGeometry(0.022, 0.005, 8, 16));
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, silverMetalMat);
    ring.position.y = 0.09;
    g.add(ring);

    const holeGeo = tGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 12));
    const hole = new THREE.Mesh(holeGeo, meshFaceMat);
    hole.position.y = 0.087;
    g.add(hole);

    g.scale.setScalar(scale);
    return g;
  };

  const createResistor220 = (name: string, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;

    const bodyMat = tMat(new THREE.MeshStandardMaterial({ color: '#d6c198', roughness: 0.55 }));
    const redBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }));
    const brownBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.45 }));
    const goldBandMat = tMat(new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 }));

    const cylGeo = tGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 10));
    cylGeo.rotateZ(Math.PI / 2);
    const body = new THREE.Mesh(cylGeo, bodyMat);
    body.position.y = 0.022;
    g.add(body);

    const bandGeo = tGeo(new THREE.CylinderGeometry(0.0195, 0.0195, 0.01, 10));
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

    // Metallic wire leads
    const leadGeo = tGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6));
    leadGeo.rotateZ(Math.PI / 2);
    const lead = new THREE.Mesh(leadGeo, silverMetalMat);
    lead.position.y = 0.022;
    g.add(lead);

    g.scale.setScalar(scale);
    return g;
  };

  const addJumperWire = (
    parent: THREE.Group,
    pts: THREE.Vector3[],
    colorKey: keyof typeof wireMaterials,
    radius = 0.011,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = tGeo(new THREE.TubeGeometry(curve, 20, radius, 6, false));
    const mesh = new THREE.Mesh(geo, wireMaterials[colorKey]);
    mesh.castShadow = true;
    parent.add(mesh);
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

    // Subtle brushed metal corner posts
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

  // --- 1. Build Roadside Detection Stations (Road A & Road B) ---
  const alertsA: AlertVisualTarget[] = [];
  const alertsB: AlertVisualTarget[] = [];

  const buildRoadsideStation = (
    targetGroup: THREE.Group,
    roadTag: 'A' | 'B',
    tStation: number,
    tCarApproach: number,
    alertsList: AlertVisualTarget[],
  ): { sensorPos: THREE.Vector3; sensorDir: THREE.Vector3 } => {
    const stFrame = getRoadFrameAt(tStation);
    const carFrame = getRoadFrameAt(tCarApproach);

    // Place compact metal station pole on the inner-shoulder side facing approaching car
    const stationPos = stFrame.position
      .clone()
      .addScaledVector(stFrame.right, 0.72);

    const station = new THREE.Group();
    station.name = `Road_${roadTag}_Detection_Station`;
    station.position.copy(stationPos);

    // Metal mounting post & concrete footing
    const footingGeo = tGeo(new THREE.BoxGeometry(0.24, 0.06, 0.24));
    const footing = new THREE.Mesh(footingGeo, darkPlasticMat);
    footing.position.y = 0.03;
    station.add(footing);

    const postGeo = tGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.52, 12));
    const post = new THREE.Mesh(postGeo, poleSteelMat);
    post.position.y = 0.28;
    post.castShadow = true;
    station.add(post);

    // Sensor Head Bracket oriented toward the approaching vehicle along the road
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.42, 0);
    const toCar = carFrame.position.clone().sub(stationPos);
    toCar.y = 0;
    toCar.normalize();
    const yaw = Math.atan2(toCar.x, toCar.z);
    headPivot.rotation.y = yaw;

    // Compact warning panel backing behind HC-SR04, Red LED & Buzzer
    const panelGeo = tGeo(new THREE.BoxGeometry(0.56, 0.28, 0.04));
    const panel = new THREE.Mesh(panelGeo, darkPlasticMat);
    panel.castShadow = true;
    headPivot.add(panel);

    const hcsr = createHCSR04(`Road_${roadTag}_HC_SR04_Sensor`, 0.92);
    hcsr.position.set(0, -0.02, 0.03);
    headPivot.add(hcsr);

    const led = createWarningLED(`Road_${roadTag}_Warning_LED`, true, 1.15);
    led.group.position.set(-0.19, 0.14, 0.01);
    headPivot.add(led.group);
    alertsList.push(led.target);

    const buzzer = createActiveBuzzer(`Road_${roadTag}_5V_Buzzer`, 0.95);
    buzzer.position.set(0.19, 0.14, 0.01);
    headPivot.add(buzzer);

    station.add(headPivot);

    // Separate Roadside Arduino UNO in Transparent Acrylic Enclosure right beside pole
    const arduinoEnclosurePos = new THREE.Vector3(roadTag === 'A' ? -0.45 : 0.45, 0.0, 0.42);
    const encGroup = new THREE.Group();
    encGroup.position.copy(arduinoEnclosurePos);
    encGroup.rotation.y = roadTag === 'A' ? 0.35 : -0.35;

    const trayGeo = tGeo(new THREE.BoxGeometry(0.84, 0.03, 0.68));
    const tray = new THREE.Mesh(trayGeo, darkPlasticMat);
    tray.position.y = 0.015;
    tray.receiveShadow = true;
    encGroup.add(tray);

    const uno = createArduinoUNO(`Road_${roadTag}_Roadside_Arduino_UNO`, 0.95);
    uno.position.y = 0.03;
    encGroup.add(uno);

    const enclosure = createAcrylicEnclosure(`Road_${roadTag}_Acrylic_Enclosure`, 0.82, 0.22, 0.66);
    enclosure.position.y = 0.03;
    encGroup.add(enclosure);

    station.add(encGroup);

    // Neat conduit wires from Arduino enclosure up the pole to sensor head
    const conduitEnd = new THREE.Vector3(0, 0.38, 0);
    addJumperWire(station, [
      new THREE.Vector3(arduinoEnclosurePos.x, 0.06, arduinoEnclosurePos.z),
      new THREE.Vector3(arduinoEnclosurePos.x * 0.4, 0.06, arduinoEnclosurePos.z * 0.4),
      new THREE.Vector3(0.03, 0.15, 0.03),
      conduitEnd,
    ], 'blue', 0.012);
    addJumperWire(station, [
      new THREE.Vector3(arduinoEnclosurePos.x + 0.04, 0.06, arduinoEnclosurePos.z),
      new THREE.Vector3(arduinoEnclosurePos.x * 0.4 + 0.04, 0.06, arduinoEnclosurePos.z * 0.4),
      new THREE.Vector3(-0.03, 0.15, 0.03),
      conduitEnd,
    ], 'yellow', 0.012);
    addJumperWire(station, [
      new THREE.Vector3(arduinoEnclosurePos.x - 0.04, 0.06, arduinoEnclosurePos.z),
      new THREE.Vector3(arduinoEnclosurePos.x * 0.4 - 0.04, 0.06, arduinoEnclosurePos.z * 0.4),
      new THREE.Vector3(0, 0.15, -0.03),
      conduitEnd,
    ], 'red', 0.012);

    targetGroup.add(station);

    // Compute world sensor origin & forward vector for ultrasonic wave visualization
    const sensorPos = stationPos.clone().add(new THREE.Vector3(0, 0.40, 0)).addScaledVector(toCar, 0.10);
    return { sensorPos, sensorDir: toCar };
  };

  const stAInfo = buildRoadsideStation(roadAGroup, 'A', 0.17, 0.08, alertsA);
  const stBInfo = buildRoadsideStation(roadBGroup, 'B', 0.83, 0.92, alertsB);

  // --- 2. Build Front Electronics Display Area (Road A Control Unit & Road B Control Unit) ---
  // Positioned cleanly on the front exhibition apron at Z = +4.45
  const buildControlUnitDisplay = (
    targetGroup: THREE.Group,
    unitTag: 'A' | 'B',
    centerX: number,
    boardTexture: THREE.Texture,
    alertsList: AlertVisualTarget[],
  ) => {
    const unit = new THREE.Group();
    unit.name = `Road_${unitTag}_Control_Unit_Display`;
    unit.position.set(centerX, 0.41, 4.48);

    // Slanted display plinth (3.1 x 0.08 x 1.55)
    const boardGeo = tGeo(new THREE.BoxGeometry(3.1, 0.06, 1.55));
    const topMat = tMat(
      new THREE.MeshStandardMaterial({
        map: boardTexture,
        roughness: 0.45,
        metalness: 0.1,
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

    // 1. Arduino UNO (left side of control board)
    const uno = createArduinoUNO(`Display_${unitTag}_Arduino_UNO`, 1.45);
    uno.position.set(-0.85, 0.06, 0.02);
    unit.add(uno);

    // 2. HC-SR04 Ultrasonic Sensor (center-top, tilted up slightly to show transducers)
    const hcsr = createHCSR04(`Display_${unitTag}_HC_SR04`, 1.45);
    hcsr.position.set(0.05, 0.22, -0.18);
    hcsr.rotation.x = -0.35;
    unit.add(hcsr);

    // 3. 220-ohm Resistor (mounted neatly on breadboard strip)
    const res = createResistor220(`Display_${unitTag}_220_Ohm_Resistor`, 1.85);
    res.position.set(0.48, 0.07, 0.12);
    unit.add(res);

    // 4. Red Warning LED
    const led = createWarningLED(`Display_${unitTag}_Red_LED`, false, 1.75);
    led.group.position.set(0.84, 0.06, 0.12);
    unit.add(led.group);
    alertsList.push(led.target);

    // 5. 5V Active Buzzer
    const buzzer = createActiveBuzzer(`Display_${unitTag}_Active_Buzzer`, 1.75);
    buzzer.position.set(1.18, 0.06, -0.02);
    unit.add(buzzer);

    // Neat, organized Red / Black / Blue / Yellow Jumper Wires
    // TRIG (Blue wire from Arduino Digital header to HC-SR04)
    addJumperWire(unit, [
      new THREE.Vector3(-0.62, 0.15, -0.30),
      new THREE.Vector3(-0.35, 0.26, -0.34),
      new THREE.Vector3(-0.02, 0.14, -0.22),
    ], 'blue', 0.015);

    // ECHO (Yellow wire)
    addJumperWire(unit, [
      new THREE.Vector3(-0.56, 0.15, -0.30),
      new THREE.Vector3(-0.28, 0.24, -0.28),
      new THREE.Vector3(0.03, 0.14, -0.20),
    ], 'yellow', 0.015);

    // 5V VCC (Red wire)
    addJumperWire(unit, [
      new THREE.Vector3(-0.72, 0.15, 0.34),
      new THREE.Vector3(-0.35, 0.14, 0.40),
      new THREE.Vector3(-0.05, 0.12, -0.12),
    ], 'red', 0.015);

    // GND (Black wire)
    addJumperWire(unit, [
      new THREE.Vector3(-0.66, 0.15, 0.34),
      new THREE.Vector3(-0.20, 0.11, 0.44),
      new THREE.Vector3(0.84, 0.08, 0.28),
      new THREE.Vector3(1.18, 0.08, 0.12),
    ], 'black', 0.015);

    // Arduino Digital Pin -> 220-ohm Resistor -> LED (Red wire)
    addJumperWire(unit, [
      new THREE.Vector3(-0.48, 0.15, -0.30),
      new THREE.Vector3(0.05, 0.14, 0.18),
      new THREE.Vector3(0.32, 0.10, 0.12),
    ], 'red', 0.015);

    addJumperWire(unit, [
      new THREE.Vector3(0.64, 0.10, 0.12),
      new THREE.Vector3(0.75, 0.10, 0.12),
    ], 'yellow', 0.014);

    // Arduino D8 -> Buzzer (Yellow/Blue wire)
    addJumperWire(unit, [
      new THREE.Vector3(-0.42, 0.15, -0.30),
      new THREE.Vector3(0.55, 0.20, -0.38),
      new THREE.Vector3(1.14, 0.12, -0.08),
    ], 'yellow', 0.015);

    // Transparent acrylic cover over the control unit
    const cover = createAcrylicEnclosure(`Display_${unitTag}_Acrylic_Cover`, 3.04, 0.42, 1.48);
    cover.position.y = 0.06;
    unit.add(cover);

    targetGroup.add(unit);
  };

  buildControlUnitDisplay(roadAGroup, 'A', -5.75, textures.controlUnitBoardA, alertsA);
  buildControlUnitDisplay(roadBGroup, 'B', 5.75, textures.controlUnitBoardB, alertsB);

  return {
    roadAGroup,
    roadBGroup,
    displayAreaGroup,
    sensorPosA: stAInfo.sensorPos,
    sensorDirA: stAInfo.sensorDir,
    sensorPosB: stBInfo.sensorPos,
    sensorDirB: stBInfo.sensorDir,
    alertsA,
    alertsB,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
