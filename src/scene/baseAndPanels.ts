import * as THREE from 'three';
import { DIORAMA_SCALE } from './constants';
import { ProceduralTextureSet } from './textures';

export interface BaseAndPanelsBuildResult {
  baseGroup: THREE.Group;
  panelsGroup: THREE.Group;
  dispose: () => void;
}

export function buildBaseAndPanels(
  textures: ProceduralTextureSet,
): BaseAndPanelsBuildResult {
  const baseGroup = new THREE.Group();
  baseGroup.name = 'Exhibition Base';

  const panelsGroup = new THREE.Group();
  panelsGroup.name = 'Information Panels';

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

  // --- Collection 8: Exhibition Base (180 cm x 120 cm x 8 cm) ---
  const charcoalMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#171b22',
      roughness: 0.72,
      metalness: 0.14,
    }),
  );

  const brushedMetalMat = tMat(
    new THREE.MeshPhysicalMaterial({
      color: '#94a3b8',
      metalness: 0.9,
      roughness: 0.24,
      anisotropy: 0.75,
    }),
  );

  // Main matte charcoal base slab
  const baseGeo = tGeo(new THREE.BoxGeometry(baseLength, baseHeight, baseWidth));
  const baseMesh = new THREE.Mesh(baseGeo, charcoalMat);
  baseMesh.name = 'Tabletop_Exhibition_Base_180x120x8cm';
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseGroup.add(baseMesh);

  // Smooth finished rim trim & brushed metal corner brackets
  const cornerGeo = tGeo(new THREE.BoxGeometry(0.65, baseHeight + 0.04, 0.12));
  const cornerSideGeo = tGeo(new THREE.BoxGeometry(0.12, baseHeight + 0.04, 0.65));

  const corners: [number, number, number, number][] = [
    [-baseLength / 2 + 0.3, -baseWidth / 2 - 0.02, -baseLength / 2 - 0.02, -baseWidth / 2 + 0.3],
    [baseLength / 2 - 0.3, -baseWidth / 2 - 0.02, baseLength / 2 + 0.02, -baseWidth / 2 + 0.3],
    [-baseLength / 2 + 0.3, baseWidth / 2 + 0.02, -baseLength / 2 - 0.02, baseWidth / 2 - 0.3],
    [baseLength / 2 - 0.3, baseWidth / 2 + 0.02, baseLength / 2 + 0.02, baseWidth / 2 - 0.3],
  ];

  corners.forEach(([cx, cz, sx, sz], idx) => {
    const c1 = new THREE.Mesh(cornerGeo, brushedMetalMat);
    c1.position.set(cx, 0, cz);
    c1.name = `Base_Metal_Corner_X_${idx + 1}`;
    const c2 = new THREE.Mesh(cornerSideGeo, brushedMetalMat);
    c2.position.set(sx, 0, sz);
    c2.name = `Base_Metal_Corner_Z_${idx + 1}`;
    baseGroup.add(c1, c2);
  });

  // Subtle studio tabletop surface + soft contact shadow grounding below base
  const studioFloorGeo = tGeo(new THREE.PlaneGeometry(54, 44));
  studioFloorGeo.rotateX(-Math.PI / 2);
  const studioFloorMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#0e1117',
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const studioFloor = new THREE.Mesh(studioFloorGeo, studioFloorMat);
  studioFloor.position.y = -baseHeight / 2 - 0.01;
  studioFloor.receiveShadow = true;
  studioFloor.name = 'Studio_Exhibition_Tabletop';
  baseGroup.add(studioFloor);

  // Soft radial contact shadow under base
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = 256;
  contactCanvas.height = 256;
  const cCtx = contactCanvas.getContext('2d')!;
  const grad = cCtx.createRadialGradient(128, 128, 30, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 256, 256);
  const contactTex = new THREE.CanvasTexture(contactCanvas);
  const contactGeo = tGeo(new THREE.PlaneGeometry(baseLength + 2.4, baseWidth + 2.4));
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
  baseGroup.add(contactPlane);

  // --- Collection 9: Information Panels, Title Plaque, Wiring Diagram & Map Display ---
  const panelBackMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.5,
      metalness: 0.3,
    }),
  );

  // 1. Front-Facing Project Title Plaque on Base Front Edge
  const titleGeo = tGeo(new THREE.BoxGeometry(15.2, 0.72, 0.06));
  const titleFaceMat = tMat(
    new THREE.MeshStandardMaterial({
      map: textures.frontTitlePlaque,
      roughness: 0.35,
      metalness: 0.15,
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
  titlePlaque.position.set(0, 0.0, baseWidth / 2 + 0.03);
  titlePlaque.castShadow = true;
  panelsGroup.add(titlePlaque);

  // Helper to build tilted tabletop presentation boards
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

    // Pedestal stand wedge
    const standGeo = tGeo(new THREE.BoxGeometry(w * 0.7, 0.18, 0.28));
    const stand = new THREE.Mesh(standGeo, charcoalMat);
    stand.position.y = 0.09;
    stand.castShadow = true;
    holder.add(stand);

    const boardGeo = tGeo(new THREE.BoxGeometry(w, h, 0.05));
    const faceMat = tMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: emissiveGlow ? 0.24 : 0.38,
        metalness: 0.08,
        emissive: emissiveGlow ? '#0f172a' : '#000000',
        emissiveMap: emissiveGlow ? tex : null,
        emissiveIntensity: emissiveGlow ? 0.55 : 0,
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

    panelsGroup.add(holder);
  };

  // 2. Technical Wiring Diagram Panel (Center-Left between Road A & B Control Units)
  createAngledBoard(
    'Technical_Wiring_Diagram_Panel',
    textures.wiringDiagramBoard,
    3.6,
    1.55,
    -1.92,
    0.42,
    4.02,
    -0.88, // Tilted upward toward elevated 3/4 camera
  );

  // 3. Map-Style Project Display (Center-Right between Road A & B Control Units)
  createAngledBoard(
    'Map_Style_Project_Display',
    textures.mapDisplayScreen,
    3.6,
    1.55,
    1.92,
    0.42,
    4.02,
    -0.88,
    true,
  );

  // 4. Three Project Information Panels Board along front center apron
  createAngledBoard(
    'Project_Information_Panels_Board',
    textures.infoPanelsBoard,
    7.8,
    1.12,
    0.0,
    0.40,
    5.48,
    -0.96,
  );

  return {
    baseGroup,
    panelsGroup,
    dispose: () => {
      contactTex.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
