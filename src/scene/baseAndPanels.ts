import * as THREE from 'three';
import { DIORAMA_SCALE, LightingMode } from './constants';
import { ProceduralTextureSet } from './textures';

export interface BaseAndPanelsBuildResult {
  baseObjects: THREE.Group;
  dashboardGroup: THREE.Group;
  setLightingMode: (mode: LightingMode) => void;
  dispose: () => void;
}

export function buildBaseAndPanels(
  textures: ProceduralTextureSet,
): BaseAndPanelsBuildResult {
  const baseObjects = new THREE.Group();
  baseObjects.name = 'Exhibition_Diorama_Base';

  const dashboardGroup = new THREE.Group();
  dashboardGroup.name = '12 — Dashboard';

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

  const { baseLength, baseWidth, baseHeight } = DIORAMA_SCALE;

  // Matte-black architectural plinth material
  const matteBaseMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#11141a',
      roughness: 0.76,
      metalness: 0.12,
    }),
  );

  // Brushed anodized aluminum trim & corner brackets
  const brushedMetalMat = tMat(
    new THREE.MeshPhysicalMaterial({
      color: '#9aa5b4',
      metalness: 0.90,
      roughness: 0.24,
      anisotropy: 0.78,
    }),
  );

  const baseGeo = tGeo(new THREE.BoxGeometry(baseLength, baseHeight, baseWidth));
  const baseMesh = new THREE.Mesh(baseGeo, matteBaseMat);
  baseMesh.name = 'Tabletop_Exhibition_Base_180x120x8cm';
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseObjects.add(baseMesh);

  // Beveled top metallic perimeter frame around diorama deck
  const trimRailXGeo = tGeo(new THREE.BoxGeometry(baseLength + 0.06, 0.05, 0.06));
  const trimRailZGeo = tGeo(new THREE.BoxGeometry(0.06, 0.05, baseWidth + 0.06));
  for (const sz of [-baseWidth * 0.5 - 0.015, baseWidth * 0.5 + 0.015]) {
    const r = new THREE.Mesh(trimRailXGeo, brushedMetalMat);
    r.position.set(0, baseHeight * 0.5 - 0.02, sz);
    baseObjects.add(r);
  }
  for (const sx of [-baseLength * 0.5 - 0.015, baseLength * 0.5 + 0.015]) {
    const r = new THREE.Mesh(trimRailZGeo, brushedMetalMat);
    r.position.set(sx, baseHeight * 0.5 - 0.02, 0);
    baseObjects.add(r);
  }

  const cornerGeo = tGeo(new THREE.BoxGeometry(0.68, baseHeight + 0.04, 0.12));
  const cornerSideGeo = tGeo(new THREE.BoxGeometry(0.12, baseHeight + 0.04, 0.68));

  const corners: [number, number, number, number][] = [
    [-baseLength / 2 + 0.32, -baseWidth / 2 - 0.02, -baseLength / 2 - 0.02, -baseWidth / 2 + 0.32],
    [baseLength / 2 - 0.32, -baseWidth / 2 - 0.02, baseLength / 2 + 0.02, -baseWidth / 2 + 0.32],
    [-baseLength / 2 + 0.32, baseWidth / 2 + 0.02, -baseLength / 2 - 0.02, baseWidth / 2 - 0.32],
    [baseLength / 2 - 0.32, baseWidth / 2 + 0.02, baseLength / 2 + 0.02, baseWidth / 2 - 0.32],
  ];

  corners.forEach(([cx, cz, sx, sz], idx) => {
    const c1 = new THREE.Mesh(cornerGeo, brushedMetalMat);
    c1.position.set(cx, 0, cz);
    c1.name = `Base_Metal_Corner_X_${idx + 1}`;
    const c2 = new THREE.Mesh(cornerSideGeo, brushedMetalMat);
    c2.position.set(sx, 0, sz);
    c2.name = `Base_Metal_Corner_Z_${idx + 1}`;
    baseObjects.add(c1, c2);
  });

  // Grounding studio exhibition surface beneath base
  const studioFloorGeo = tGeo(new THREE.PlaneGeometry(76, 62));
  studioFloorGeo.rotateX(-Math.PI / 2);
  const studioFloorMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#1b2029',
      roughness: 0.90,
      metalness: 0.04,
    }),
  );
  const studioFloor = new THREE.Mesh(studioFloorGeo, studioFloorMat);
  studioFloor.position.y = -baseHeight / 2 - 0.01;
  studioFloor.receiveShadow = true;
  studioFloor.name = 'Exhibition_Studio_Floor';
  baseObjects.add(studioFloor);

  // Soft radial contact shadow under base
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = 256;
  contactCanvas.height = 256;
  const cCtx = contactCanvas.getContext('2d')!;
  const grad = cCtx.createRadialGradient(128, 128, 30, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.30)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 256, 256);
  const contactTex = new THREE.CanvasTexture(contactCanvas);
  const contactGeo = tGeo(new THREE.PlaneGeometry(baseLength + 2.6, baseWidth + 2.6));
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = tMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const contactPlane = new THREE.Mesh(contactGeo, contactMat);
  contactPlane.position.y = -baseHeight / 2 - 0.004;
  baseObjects.add(contactPlane);

  // --- 12 — Dashboard & Presentation Plaques ---
  const panelBackMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#18202c',
      roughness: 0.45,
      metalness: 0.35,
    }),
  );

  // 1. Front Project Title Plaque
  const titleGeo = tGeo(new THREE.BoxGeometry(15.2, 0.72, 0.06));
  const titleFaceMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.frontTitlePlaque,
      roughness: 0.32,
      metalness: 0.16,
    }),
  );
  const titlePlaque = new THREE.Mesh(titleGeo, [
    panelBackMat,
    panelBackMat,
    panelBackMat,
    panelBackMat,
    titleFaceMat,
    panelBackMat,
  ]);
  titlePlaque.name = 'Front_Project_Title_Plaque';
  titlePlaque.position.set(0, 0.0, baseWidth / 2 + 0.045);
  titlePlaque.castShadow = true;
  dashboardGroup.add(titlePlaque);

  const createAngledBoard = (
    name: string,
    tex: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    tiltXRad: number,
    emissiveGlow = false,
  ) => {
    const holder = new THREE.Group();
    holder.name = name;
    holder.position.set(x, y, z);

    const standGeo = tGeo(new THREE.BoxGeometry(w * 0.72, 0.18, 0.28));
    const stand = new THREE.Mesh(standGeo, matteBaseMat);
    stand.position.y = 0.09;
    stand.castShadow = true;
    holder.add(stand);

    const boardGeo = tGeo(new THREE.BoxGeometry(w, h, 0.05));
    const faceMat = tMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: emissiveGlow ? 0.20 : 0.36,
        metalness: 0.08,
        emissive: emissiveGlow ? '#ffffff' : '#000000',
        emissiveMap: emissiveGlow ? tex : null,
        emissiveIntensity: emissiveGlow ? 0.48 : 0,
      }),
    );
    const board = new THREE.Mesh(boardGeo, [
      panelBackMat,
      panelBackMat,
      panelBackMat,
      panelBackMat,
      faceMat,
      panelBackMat,
    ]);
    board.position.y = 0.16 + Math.sin(Math.abs(tiltXRad)) * h * 0.36;
    board.rotation.x = tiltXRad;
    board.castShadow = true;
    board.receiveShadow = true;
    holder.add(board);

    dashboardGroup.add(holder);
  };

  // 2. Technical Wiring Diagram Panel (Center-Left)
  createAngledBoard(
    'Technical_Wiring_Schematic_Board',
    textures.wiringDiagramBoard,
    3.65,
    1.72,
    -1.92,
    0.42,
    4.52,
    -0.88,
  );

  // 3. Live Simulation Automotive Dashboard (Center-Right)
  createAngledBoard(
    'Live_Simulation_Dashboard_Screen',
    textures.liveDashboard,
    3.75,
    1.72,
    1.95,
    0.42,
    4.52,
    -0.88,
    true,
  );

  const setLightingMode = (mode: LightingMode) => {
    if (mode === 'goldenHour') {
      studioFloorMat.color.set('#1f1a18');
    } else if (mode === 'overcast') {
      studioFloorMat.color.set('#1e232c');
    } else {
      studioFloorMat.color.set('#1b2029');
    }
  };

  return {
    baseObjects,
    dashboardGroup,
    setLightingMode,
    dispose: () => {
      contactTex.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
