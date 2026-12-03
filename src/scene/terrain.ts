import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  DIORAMA_SCALE,
  MOUNTAIN_CENTERS,
  createClosedRoadCurve,
} from './constants';
import { ProceduralTextureSet } from './textures';

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    freq *= 2.05;
    amp *= 0.48;
  }
  return value;
}

function ridgedNoise(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    value += amp * n * n;
    freq *= 2.15;
    amp *= 0.5;
  }
  return value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function prepareMergePart(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!nonIndexed.attributes.normal) {
    nonIndexed.computeVertexNormals();
  }
  // Keep only position + normal for uniform instanced geometry merging
  for (const attr of Object.keys(nonIndexed.attributes)) {
    if (attr !== 'position' && attr !== 'normal') {
      nonIndexed.deleteAttribute(attr);
    }
  }
  geo.dispose();
  return nonIndexed;
}

function perturbVertices(
  geo: THREE.BufferGeometry,
  amp: number,
  freq: number,
  seedOffset: number,
  ySquash = 1.0,
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      noise2D(x * freq + seedOffset, z * freq + y * freq * 0.7 - seedOffset) * 2 - 1;
    const scale = 1 + n * amp;
    pos.setXYZ(i, x * scale, y * scale * ySquash, z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface TerrainBuildResult {
  mainTerrainGroup: THREE.Group;
  mountain1Group: THREE.Group;
  mountain2Group: THREE.Group;
  vegetationGroup: THREE.Group;
  heightAt: (x: number, z: number) => number;
  dispose: () => void;
}

export function buildTerrainAndVegetation(
  textures: ProceduralTextureSet,
): TerrainBuildResult {
  const mainTerrainGroup = new THREE.Group();
  mainTerrainGroup.name = '01 — Main Terrain';

  const mountain1Group = new THREE.Group();
  mountain1Group.name = '02 — Mountain 1';

  const mountain2Group = new THREE.Group();
  mountain2Group.name = '03 — Mountain 2';

  const vegetationGroup = new THREE.Group();
  vegetationGroup.name = '05 — Vegetation';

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

  const baseTop: number = DIORAMA_SCALE.baseTopY;
  const roadCurve = createClosedRoadCurve();
  const roadSamples = roadCurve.getSpacedPoints(360);

  const findRoadInfo = (x: number, z: number): { dist: number; roadY: number } => {
    let minD2 = Infinity;
    let roadY: number = baseTop;
    for (let i = 0; i < roadSamples.length; i++) {
      const p = roadSamples[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) {
        minD2 = d2;
        roadY = p.y;
      }
    }
    return { dist: Math.sqrt(minD2), roadY };
  };

  // --- Shared Terrain Heightfield + High-Detail Sculpted Himalayan Mountains ---
  const minX = -8.75;
  const maxX = 8.75;
  const minZ = -5.75;
  const maxZ = 3.35;
  const widthX = maxX - minX;
  const depthZ = maxZ - minZ;

  const valleyFloorHeight = (x: number, z: number): number => {
    // Undulating Himalayan foothills, rear cliff perimeter & blind-turn rocky/forested saddle
    const dBackRim =
      smoothstep(-3.6, -5.4, z) * (1.28 + 0.72 * Math.sin(x * 0.45) + 0.35 * ridgedNoise(x * 0.8, z * 0.8, 3));
    const dCenterSpur = Math.hypot(x * 0.72, (z + 0.85) * 0.82);
    const blindTurnSpur = 1.98 * Math.exp(-dCenterSpur * dCenterSpur * 1.52);

    const ridge = ridgedNoise(x * 0.48 + 2.3, z * 0.48 - 1.1, 4);
    const soil = fbm(x * 0.92 + 6.7, z * 0.92 + 3.2, 4);
    const micro = fbm(x * 2.8 - 1.4, z * 2.8 + 4.9, 3);

    let h =
      dBackRim +
      blindTurnSpur +
      (ridge - 0.32) * 0.62 +
      (soil - 0.5) * 0.38 +
      (micro - 0.5) * 0.12;

    // Taper smoothly down to exhibition diorama perimeter
    const edgeX = smoothstep(8.75, 7.55, Math.abs(x));
    const edgeBack = smoothstep(-5.75, -4.85, z);
    const edgeFront = smoothstep(3.35, 2.55, z);
    h *= edgeX * edgeBack * edgeFront;

    const raw = baseTop + Math.max(0.035, h);
    const { dist, roadY } = findRoadInfo(x, z);
    const roadHalf = DIORAMA_SCALE.roadWidth * 0.56;
    const blend = smoothstep(roadHalf, roadHalf + 0.92, dist);
    const carved = roadY - 0.035;
    return carved + (raw - carved) * blend;
  };

  // Mountain 1 (Left Peak): Jagged twin-crest Himalayan granite horn with stratified rock shelves & eroded couloirs
  const mountain1Height = (x: number, z: number): number => {
    const cx = MOUNTAIN_CENTERS.m1.x;
    const cz = MOUNTAIN_CENTERS.m1.z;
    const dx = x - cx;
    const dz = z - cz;
    const u = dx * 0.86 - dz * 0.5;
    const v = dx * 0.5 + dz * 0.86;
    const dMain = Math.hypot(u * 0.44, v * 0.57);
    const dSub = Math.hypot((dx + 0.92) * 0.55, (dz - 0.65) * 0.62);
    const dEastShoulder = Math.hypot((dx - 1.05) * 0.68, (dz + 0.35) * 0.72);

    const core =
      5.75 * Math.exp(-dMain * dMain * 1.15) +
      2.25 * Math.exp(-dSub * dSub * 1.45) +
      1.35 * Math.exp(-dEastShoulder * dEastShoulder * 1.6);

    const crags = ridgedNoise(x * 1.05 + 1.4, z * 1.05 - 3.2, 5);
    const fractures = ridgedNoise(x * 2.35 - 3.9, z * 2.35 + 1.7, 4);
    const erosionGully = Math.sin((u * 2.4 + fbm(x * 1.4, z * 1.4, 3) * 1.8) * 2.2);

    // Subtle geological strata terracing on high rock faces
    const strata = Math.sin(core * 3.8 + fractures * 1.4) * 0.095 * smoothstep(1.2, 4.5, core);

    const raw =
      core +
      (crags - 0.34) * (0.28 + core * 0.31) +
      (fractures - 0.35) * (0.12 + core * 0.14) -
      Math.max(0, erosionGully) * 0.18 * smoothstep(1.4, 4.2, core) +
      strata;

    const { dist } = findRoadInfo(x, z);
    const roadSafe = smoothstep(0.74, 1.38, dist);
    return Math.max(0, raw * roadSafe);
  };

  // Mountain 2 (Right Peak): Asymmetric sedimentary & granite massif with steep cliff faces & deep rocky gullies
  const mountain2Height = (x: number, z: number): number => {
    const cx = MOUNTAIN_CENTERS.m2.x;
    const cz = MOUNTAIN_CENTERS.m2.z;
    const dx = x - cx;
    const dz = z - cz;
    const u = dx * 0.78 + dz * 0.62;
    const v = -dx * 0.62 + dz * 0.78;
    const dMain = Math.hypot(u * 0.47, v * 0.51);
    const dSpur = Math.hypot((dx - 0.88) * 0.58, (dz + 0.58) * 0.58);
    const dWestButtress = Math.hypot((dx + 1.02) * 0.66, (dz - 0.25) * 0.64);

    const core =
      5.35 * Math.exp(-dMain * dMain * 1.18) +
      2.45 * Math.exp(-dSpur * dSpur * 1.35) +
      1.45 * Math.exp(-dWestButtress * dWestButtress * 1.65);

    const crags = ridgedNoise(x * 1.12 - 4.7, z * 1.12 + 5.1, 5);
    const crevices = ridgedNoise(x * 2.45 + 6.2, z * 2.45 - 2.9, 4);
    const erosionGully = Math.cos((v * 2.2 + fbm(x * 1.5, z * 1.5, 3) * 1.7) * 2.4);
    const strata = Math.sin(core * 4.2 + crevices * 1.6) * 0.11 * smoothstep(1.0, 4.2, core);

    const raw =
      core +
      (crags - 0.34) * (0.28 + core * 0.32) +
      (crevices - 0.35) * (0.14 + core * 0.15) -
      Math.max(0, erosionGully) * 0.20 * smoothstep(1.3, 4.0, core) +
      strata;

    const { dist } = findRoadInfo(x, z);
    const roadSafe = smoothstep(0.74, 1.38, dist);
    return Math.max(0, raw * roadSafe);
  };

  const heightAt = (x: number, z: number): number => {
    return valleyFloorHeight(x, z) + mountain1Height(x, z) + mountain2Height(x, z);
  };

  // --- Shared Terrain PBR Material (Vertex Colors + High-Res Rock Strata + Bump + Roughness) ---
  const terrainMat = tMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.terrainDetail,
      bumpMap: textures.terrainBump,
      bumpScale: 0.068,
      roughnessMap: textures.terrainRoughness,
      roughness: 0.94,
      metalness: 0.03,
    }),
  );

  // Paint rich geological variation: dark charcoal rock, weathered grey granite, brown sedimentary stone,
  // light grey exposed rock, dark crevices (AO), brown forest floor soil, mud, alpine grass & moss
  const paintTerrainVertices = (geo: THREE.BufferGeometry) => {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);

    const charcoalRock = new THREE.Color('#2d3138');
    const weatheredGranite = new THREE.Color('#69717c');
    const brownSedimentary = new THREE.Color('#6b5442');
    const lightExposedRock = new THREE.Color('#979ea8');
    const forestSoil = new THREE.Color('#473524');
    const mudDark = new THREE.Color('#2f2217');
    const mossDeep = new THREE.Color('#2f5228');
    const alpineGrass = new THREE.Color('#4d7035');
    const lichenOchre = new THREE.Color('#70733f');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = norm.getY(i);
      const relH = y - baseTop;
      const { dist } = findRoadInfo(x, z);

      const patch = fbm(x * 1.15 + 2.4, z * 1.15 - 1.9, 4);
      const strataMix = fbm(x * 0.7 - 3.1, y * 1.85 + z * 0.7, 3);
      const creviceNoise = ridgedNoise(x * 2.35 + 1.1, z * 2.35 - 4.7, 3);
      const lichenNoise = fbm(x * 2.9 - 5.1, z * 2.9 + 4.3, 3);

      // Gentle lower slopes: organic forest soil & damp mud pockets
      tmp.copy(forestSoil).lerp(mudDark, smoothstep(0.65, 0.34, patch) * 0.58);

      // Steep cliffs & high elevation transition across multiple rock types
      const steepness = 1 - smoothstep(0.42, 0.85, ny);
      const rockWeight = Math.max(steepness, smoothstep(2.2, 4.9, relH));

      const rockTone = weatheredGranite.clone();
      if (strataMix < 0.45) {
        rockTone.lerp(brownSedimentary, smoothstep(0.45, 0.22, strataMix) * 0.78);
      } else if (strataMix > 0.62) {
        rockTone.lerp(lightExposedRock, smoothstep(0.62, 0.86, strataMix) * 0.65);
      }
      if (ny < 0.58 || creviceNoise < 0.36) {
        rockTone.lerp(charcoalRock, Math.max((0.62 - ny) * 0.9, (0.36 - creviceNoise) * 0.85));
      }

      tmp.lerp(rockTone, rockWeight);

      // Forest floor moss & patchy alpine grass (never flat uniform green)
      if (relH < 4.5) {
        const vegMask =
          smoothstep(0.48, 0.76, ny) *
          smoothstep(0.38, 0.70, patch) *
          (1 - smoothstep(2.9, 4.5, relH));
        const vegCol = patch > 0.56 ? alpineGrass : mossDeep;
        tmp.lerp(vegCol, vegMask * 0.88);
      }

      // Rock crevice ambient occlusion darkening
      const ao = smoothstep(0.18, 0.55, creviceNoise) * 0.24 + 0.76;
      tmp.multiplyScalar(ao);

      // Lichen patches on mid-altitude weathered ledges
      if (relH > 2.4 && ny > 0.34 && ny < 0.78 && lichenNoise > 0.59) {
        tmp.lerp(lichenOchre, 0.36);
      }
      // Exposed light granite crests near jagged summit ridges
      if (relH > 4.6) {
        tmp.lerp(lightExposedRock, smoothstep(4.6, 7.1, relH) * 0.48);
      }

      // Eroded gravel & dust road margin
      if (dist < 1.06) {
        const shoulderCol = new THREE.Color('#4b4742');
        tmp.lerp(shoulderCol, (1 - smoothstep(0.58, 1.06, dist)) * 0.68);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };

  // --- 01. High-Res Valley Terrain Mesh (220 x 140) ---
  const valleyGeo = tGeo(new THREE.PlaneGeometry(widthX, depthZ, 220, 140));
  valleyGeo.rotateX(-Math.PI / 2);
  valleyGeo.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);
  const vPos = valleyGeo.attributes.position;
  for (let i = 0; i < vPos.count; i++) {
    vPos.setY(i, valleyFloorHeight(vPos.getX(i), vPos.getZ(i)));
  }
  valleyGeo.computeVertexNormals();
  paintTerrainVertices(valleyGeo);

  const valleyMesh = new THREE.Mesh(valleyGeo, terrainMat);
  valleyMesh.name = 'Himalayan_Valley_Floor';
  valleyMesh.castShadow = true;
  valleyMesh.receiveShadow = true;
  mainTerrainGroup.add(valleyMesh);

  // --- 02 & 03. High-Res Sculpted Mountain 1 (Left) & Mountain 2 (Right) (156 x 136 each) ---
  const buildMountainMesh = (
    name: string,
    targetGroup: THREE.Group,
    cx: number,
    cz: number,
    radiusX: number,
    radiusZ: number,
    heightFn: (x: number, z: number) => number,
  ) => {
    const mGeo = tGeo(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2, 156, 136));
    mGeo.rotateX(-Math.PI / 2);
    mGeo.translate(cx, 0, cz);
    const mPos = mGeo.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      const x = mPos.getX(i);
      const z = mPos.getZ(i);
      const baseH = valleyFloorHeight(x, z);
      const peakH = heightFn(x, z);
      mPos.setY(i, peakH > 0.02 ? baseH + peakH : baseH - 0.08);
    }
    mGeo.computeVertexNormals();
    paintTerrainVertices(mGeo);

    const mesh = new THREE.Mesh(mGeo, terrainMat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    targetGroup.add(mesh);
  };

  buildMountainMesh(
    'Mountain_1_Left_Himalayan_Peak',
    mountain1Group,
    MOUNTAIN_CENTERS.m1.x,
    MOUNTAIN_CENTERS.m1.z,
    3.65,
    2.95,
    mountain1Height,
  );
  buildMountainMesh(
    'Mountain_2_Right_Himalayan_Peak',
    mountain2Group,
    MOUNTAIN_CENTERS.m2.x,
    MOUNTAIN_CENTERS.m2.z,
    3.65,
    2.95,
    mountain2Height,
  );

  // --- Multi-Material Fractured Boulders, Cliff Crags & Talus Scree ---
  let seed = 7741;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const makeFracturedRockGeo = (radius: number, detail: number, seedOff: number) => {
    const g = tGeo(new THREE.DodecahedronGeometry(radius, detail));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const n1 = ridgedNoise(vx * 6.5 + seedOff, vz * 6.5 - vy * 4.2, 3);
      const n2 = hash2(Math.round(vx * 30 + seedOff), Math.round(vz * 30 - vy * 20));
      const facet = 0.72 + n1 * 0.45 + (n2 - 0.5) * 0.16;
      p.setXYZ(i, vx * facet, vy * (0.72 * facet), vz * facet);
    }
    g.computeVertexNormals();
    return g;
  };

  const rockGeoGranite = makeFracturedRockGeo(0.20, 1, 1.3);
  const rockGeoCharcoal = makeFracturedRockGeo(0.18, 2, 7.9);
  const rockGeoSedimentary = makeFracturedRockGeo(0.19, 1, 14.2);

  const rockMatGranite = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      bumpMap: textures.terrainBump,
      bumpScale: 0.042,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const rockMatCharcoal = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      bumpMap: textures.terrainBump,
      bumpScale: 0.05,
      roughness: 0.89,
      metalness: 0.06,
    }),
  );
  const rockMatSedimentary = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      bumpMap: textures.terrainBump,
      bumpScale: 0.038,
      roughness: 0.95,
      metalness: 0.02,
    }),
  );

  const dummy = new THREE.Object3D();

  const populateRocksForGroup = (
    targetGroup: THREE.Group,
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    tintBase: [number, number, number],
    count: number,
    xMin: number,
    xMax: number,
    zMin: number,
    zMax: number,
    scaleRange: [number, number],
  ) => {
    const im = new THREE.InstancedMesh(geo, mat, count);
    im.name = name;
    im.castShadow = true;
    im.receiveShadow = true;
    let placed = 0;
    for (let a = 0; a < count * 8 && placed < count; a++) {
      const x = xMin + rand() * (xMax - xMin);
      const z = zMin + rand() * (zMax - zMin);
      const { dist } = findRoadInfo(x, z);
      if (dist < 0.80) continue;

      const y = heightAt(x, z);
      dummy.position.set(x, y - 0.05, z);
      dummy.rotation.set(rand() * 0.9, rand() * Math.PI * 2, rand() * 0.9);
      const s = scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]);
      dummy.scale.set(
        s * (0.8 + rand() * 0.55),
        s * (0.55 + rand() * 0.55),
        s * (0.8 + rand() * 0.55),
      );
      dummy.updateMatrix();
      im.setMatrixAt(placed, dummy.matrix);

      const shade = 0.78 + rand() * 0.44;
      const moss = rand() > 0.72 ? 0.05 : 0;
      im.setColorAt(
        placed,
        new THREE.Color(tintBase[0] * shade, tintBase[1] * shade + moss, tintBase[2] * shade),
      );
      placed++;
    }
    im.count = placed;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    targetGroup.add(im);
  };

  // Pebbles, talus stones & soil-embedded rocks on Main Terrain
  populateRocksForGroup(
    mainTerrainGroup,
    'Ground_Granite_Stones',
    rockGeoGranite,
    rockMatGranite,
    [0.46, 0.49, 0.52],
    90,
    -8.4,
    8.4,
    -5.4,
    3.0,
    [0.18, 0.48],
  );
  populateRocksForGroup(
    mainTerrainGroup,
    'Ground_Sedimentary_Scree',
    rockGeoSedimentary,
    rockMatSedimentary,
    [0.44, 0.36, 0.29],
    75,
    -8.4,
    8.4,
    -5.4,
    3.0,
    [0.16, 0.44],
  );

  // Rugged cliff crags & boulders on Mountain 1 & Mountain 2
  populateRocksForGroup(
    mountain1Group,
    'Mountain_1_Granite_Crags',
    rockGeoGranite,
    rockMatGranite,
    [0.52, 0.55, 0.59],
    34,
    -6.4,
    -0.8,
    -3.9,
    1.0,
    [0.65, 1.45],
  );
  populateRocksForGroup(
    mountain1Group,
    'Mountain_1_Charcoal_Outcrops',
    rockGeoCharcoal,
    rockMatCharcoal,
    [0.25, 0.27, 0.31],
    26,
    -6.4,
    -0.8,
    -3.9,
    1.0,
    [0.60, 1.35],
  );
  populateRocksForGroup(
    mountain2Group,
    'Mountain_2_Sedimentary_Crags',
    rockGeoSedimentary,
    rockMatSedimentary,
    [0.46, 0.38, 0.31],
    34,
    0.8,
    6.4,
    -3.9,
    1.0,
    [0.65, 1.45],
  );
  populateRocksForGroup(
    mountain2Group,
    'Mountain_2_Charcoal_Outcrops',
    rockGeoCharcoal,
    rockMatCharcoal,
    [0.26, 0.28, 0.32],
    26,
    0.8,
    6.4,
    -3.9,
    1.0,
    [0.60, 1.35],
  );

  // --- 05. Organic Multi-Species Himalayan Forest (ZERO simple cones!) ---
  const barkMat = tMat(new THREE.MeshStandardMaterial({ color: '#452e1d', roughness: 0.95 }));
  const pineBarkMat = tMat(new THREE.MeshStandardMaterial({ color: '#5b3924', roughness: 0.93 }));
  const foliageMat = tMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.85,
      metalness: 0.0,
    }),
  );

  // Helper: Organic ruffled needle/leaf cluster lobe (irregular perturbed icosahedron, never a cone)
  const makeFoliageLobe = (
    rx: number,
    ry: number,
    rz: number,
    cx: number,
    cy: number,
    cz: number,
    seedOff: number,
    detail = 1,
  ) => {
    const g = new THREE.IcosahedronGeometry(1.0, detail);
    perturbVertices(g, 0.24, 2.8, seedOff, 1.0);
    g.scale(rx, ry, rz);
    g.translate(cx, cy, cz);
    return prepareMergePart(g);
  };

  // 1. Chir Pine (Gnarled Trunk + Flared Roots + Open Multi-Bough Umbrella Crown)
  const buildChirPineGeo = () => {
    const trunkParts: THREE.BufferGeometry[] = [];
    const mainTrunk = new THREE.CylinderGeometry(0.018, 0.046, 0.72, 8, 4);
    const tp = mainTrunk.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const y = tp.getY(i);
      tp.setX(i, tp.getX(i) + Math.sin(y * 5.2) * 0.018);
      tp.setZ(i, tp.getZ(i) + Math.cos(y * 4.4) * 0.014);
    }
    mainTrunk.computeVertexNormals();
    mainTrunk.translate(0, 0.36, 0);
    trunkParts.push(prepareMergePart(mainTrunk));

    // Exposed root buttresses & upper branches
    for (let r = 0; r < 3; r++) {
      const ang = (r / 3) * Math.PI * 2 + 0.4;
      const root = new THREE.CylinderGeometry(0.010, 0.022, 0.14, 5);
      root.rotateZ(1.08);
      root.rotateY(ang);
      root.translate(Math.cos(ang) * 0.055, 0.025, Math.sin(ang) * 0.055);
      trunkParts.push(prepareMergePart(root));

      const branch = new THREE.CylinderGeometry(0.008, 0.016, 0.24, 5);
      branch.rotateZ(-0.78);
      branch.rotateY(ang + 0.5);
      branch.translate(Math.cos(ang + 0.5) * 0.09, 0.54 + r * 0.06, Math.sin(ang + 0.5) * 0.09);
      trunkParts.push(prepareMergePart(branch));
    }

    const crownParts: THREE.BufferGeometry[] = [];
    // Multi-tiered irregular needle cloud pads (Chir Pine silhouette)
    const padCoords: Array<[number, number, number, number, number, number]> = [
      [0.0, 0.82, 0.0, 0.24, 0.11, 0.23],
      [-0.14, 0.68, 0.10, 0.19, 0.09, 0.18],
      [0.15, 0.72, -0.09, 0.18, 0.09, 0.17],
      [0.06, 0.62, 0.14, 0.17, 0.08, 0.16],
      [-0.10, 0.56, -0.13, 0.16, 0.08, 0.16],
      [0.02, 0.90, -0.02, 0.14, 0.08, 0.14],
    ];
    padCoords.forEach(([x, y, z, rx, ry, rz], idx) => {
      crownParts.push(makeFoliageLobe(rx, ry, rz, x, y, z, 11.4 + idx * 3.7, 1));
    });

    const trunkGeo = tGeo(mergeGeometries(trunkParts, false));
    const crownGeo = tGeo(mergeGeometries(crownParts, false));
    trunkParts.forEach((g) => g.dispose());
    crownParts.forEach((g) => g.dispose());
    return { trunkGeo, crownGeo };
  };

  // 2. Himalayan Silver Fir (Tall Trunk + 6 Irregular Drooping Multi-Lobe Bough Tiers)
  const buildSilverFirGeo = () => {
    const trunkParts: THREE.BufferGeometry[] = [];
    const trunk = new THREE.CylinderGeometry(0.012, 0.042, 0.86, 7);
    trunk.translate(0, 0.43, 0);
    trunkParts.push(prepareMergePart(trunk));

    const crownParts: THREE.BufferGeometry[] = [];
    const tiers = [
      { y: 0.34, r: 0.22, lobes: 5 },
      { y: 0.49, r: 0.19, lobes: 5 },
      { y: 0.63, r: 0.15, lobes: 4 },
      { y: 0.76, r: 0.11, lobes: 4 },
      { y: 0.88, r: 0.075, lobes: 3 },
    ];
    tiers.forEach((tier, tIdx) => {
      for (let k = 0; k < tier.lobes; k++) {
        const ang = (k / tier.lobes) * Math.PI * 2 + tIdx * 0.72;
        const bx = Math.cos(ang) * tier.r * 0.56;
        const bz = Math.sin(ang) * tier.r * 0.56;
        const lobe = new THREE.IcosahedronGeometry(1.0, 1);
        perturbVertices(lobe, 0.28, 3.4, 30.1 + tIdx * 5.2 + k * 2.1, 0.58);
        lobe.scale(tier.r * 0.62, tier.r * 0.34, tier.r * 0.54);
        lobe.rotateZ(-0.22);
        lobe.rotateY(-ang);
        lobe.translate(bx, tier.y, bz);
        crownParts.push(prepareMergePart(lobe));
      }
      // Central core fullness
      crownParts.push(
        makeFoliageLobe(
          tier.r * 0.55,
          tier.r * 0.38,
          tier.r * 0.55,
          0,
          tier.y + 0.03,
          0,
          50.3 + tIdx,
          1,
        ),
      );
    });
    // Irregular pointed leader crown
    crownParts.push(makeFoliageLobe(0.055, 0.10, 0.055, 0, 0.99, 0, 88.2, 1));

    const trunkGeo = tGeo(mergeGeometries(trunkParts, false));
    const crownGeo = tGeo(mergeGeometries(crownParts, false));
    trunkParts.forEach((g) => g.dispose());
    crownParts.forEach((g) => g.dispose());
    return { trunkGeo, crownGeo };
  };

  // 3. Himalayan Spruce (Dense Irregular Layered Evergreen)
  const buildSpruceGeo = () => {
    const trunk = new THREE.CylinderGeometry(0.015, 0.044, 0.76, 7);
    trunk.translate(0, 0.38, 0);
    const trunkGeo = tGeo(prepareMergePart(trunk));

    const crownParts: THREE.BufferGeometry[] = [];
    for (let t = 0; t < 4; t++) {
      const y = 0.32 + t * 0.15;
      const rad = 0.23 - t * 0.045;
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2 + t * 0.65;
        crownParts.push(
          makeFoliageLobe(
            rad * 0.66,
            rad * 0.42,
            rad * 0.66,
            Math.cos(ang) * rad * 0.48,
            y,
            Math.sin(ang) * rad * 0.48,
            71.2 + t * 4 + b * 1.9,
            1,
          ),
        );
      }
    }
    crownParts.push(makeFoliageLobe(0.08, 0.12, 0.08, 0, 0.88, 0, 99.1, 1));
    const crownGeo = tGeo(mergeGeometries(crownParts, false));
    crownParts.forEach((g) => g.dispose());
    return { trunkGeo, crownGeo };
  };

  // 4. Mountain Deciduous Shrub-Tree (Forked Woody Branches + Organic Leaf Canopy)
  const buildDeciduousGeo = () => {
    const trunkParts: THREE.BufferGeometry[] = [];
    const main = new THREE.CylinderGeometry(0.018, 0.036, 0.34, 6);
    main.translate(0, 0.17, 0);
    trunkParts.push(prepareMergePart(main));

    for (let f = 0; f < 3; f++) {
      const ang = (f / 3) * Math.PI * 2 + 0.2;
      const limb = new THREE.CylinderGeometry(0.009, 0.016, 0.22, 5);
      limb.rotateZ(-0.55);
      limb.rotateY(ang);
      limb.translate(Math.cos(ang) * 0.06, 0.34, Math.sin(ang) * 0.06);
      trunkParts.push(prepareMergePart(limb));
    }

    const leafParts: THREE.BufferGeometry[] = [
      makeFoliageLobe(0.20, 0.14, 0.19, 0.0, 0.47, 0.0, 12.7, 1),
      makeFoliageLobe(0.15, 0.12, 0.15, 0.12, 0.41, 0.08, 22.4, 1),
      makeFoliageLobe(0.15, 0.11, 0.14, -0.11, 0.42, -0.09, 31.8, 1),
      makeFoliageLobe(0.13, 0.10, 0.13, -0.03, 0.53, 0.10, 44.1, 1),
    ];

    const trunkGeo = tGeo(mergeGeometries(trunkParts, false));
    const crownGeo = tGeo(mergeGeometries(leafParts, false));
    trunkParts.forEach((g) => g.dispose());
    leafParts.forEach((g) => g.dispose());
    return { trunkGeo, crownGeo };
  };

  // 5. Dense Multi-Lobed Bush / Shrub
  const buildBushGeo = () => {
    const parts: THREE.BufferGeometry[] = [
      makeFoliageLobe(0.13, 0.10, 0.12, 0, 0.08, 0, 5.1, 1),
      makeFoliageLobe(0.10, 0.08, 0.10, 0.075, 0.06, 0.05, 9.4, 1),
      makeFoliageLobe(0.095, 0.08, 0.095, -0.07, 0.065, -0.04, 15.8, 1),
      makeFoliageLobe(0.08, 0.075, 0.08, 0.01, 0.13, -0.02, 23.2, 1),
    ];
    const g = tGeo(mergeGeometries(parts, false));
    parts.forEach((p) => p.dispose());
    return g;
  };

  // 6. Mountain Fern Cluster (Arching Radial Fronds)
  const buildFernGeo = () => {
    const fronds: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2 + (f % 2) * 0.2;
      const blade = new THREE.BoxGeometry(0.035, 0.006, 0.16, 1, 1, 3);
      const bp = blade.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const z = bp.getZ(i) + 0.08; // 0..0.16
        const t = z / 0.16;
        bp.setX(i, bp.getX(i) * (1 - t * 0.85));
        bp.setY(i, bp.getY(i) + Math.sin(t * Math.PI * 0.85) * 0.055 - t * t * 0.025);
        bp.setZ(i, z);
      }
      blade.computeVertexNormals();
      blade.rotateY(ang);
      fronds.push(prepareMergePart(blade));
    }
    const g = tGeo(mergeGeometries(fronds, false));
    fronds.forEach((f) => f.dispose());
    return g;
  };

  // 7. Multi-Blade Grass Cluster
  const buildGrassClusterGeo = () => {
    const blades: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2;
      const rOff = 0.015 + (b % 3) * 0.014;
      const h = 0.085 + (b % 3) * 0.028;
      const blade = new THREE.CylinderGeometry(0.001, 0.007, h, 3, 2);
      blade.translate(0, h * 0.5, 0);
      blade.rotateZ(0.18 + (b % 2) * 0.12);
      blade.rotateY(ang);
      blade.translate(Math.cos(ang) * rOff, 0, Math.sin(ang) * rOff);
      blades.push(prepareMergePart(blade));
    }
    const g = tGeo(mergeGeometries(blades, false));
    blades.forEach((b) => b.dispose());
    return g;
  };

  const chirPine = buildChirPineGeo();
  const silverFir = buildSilverFirGeo();
  const spruce = buildSpruceGeo();
  const deciduous = buildDeciduousGeo();
  const bushGeo = buildBushGeo();
  const fernGeo = buildFernGeo();
  const grassGeo = buildGrassClusterGeo();

  interface TreeSpot {
    x: number;
    y: number;
    z: number;
    scale: number;
    rotY: number;
    tint: number;
  }

  const pineSpots: TreeSpot[] = [];
  const firSpots: TreeSpot[] = [];
  const spruceSpots: TreeSpot[] = [];
  const deciduousSpots: TreeSpot[] = [];

  const candidateSpot = (
    x: number,
    z: number,
    minRoadDist: number,
    maxRelH: number,
  ): TreeSpot | null => {
    const { dist } = findRoadInfo(x, z);
    if (dist < minRoadDist) return null;
    const y = heightAt(x, z);
    const relH = y - baseTop;
    if (relH < 0.12 || relH > maxRelH) return null;

    const dyX = Math.abs(heightAt(x + 0.16, z) - heightAt(x - 0.16, z)) / 0.32;
    const dyZ = Math.abs(heightAt(x, z + 0.16) - heightAt(x, z - 0.16)) / 0.32;
    if (Math.hypot(dyX, dyZ) > 1.55) return null;

    return {
      x,
      y: y - 0.03,
      z,
      scale: 0.74 + rand() * 0.52,
      rotY: rand() * Math.PI * 2,
      tint: rand(),
    };
  };

  const allTreeSpots = () => [...pineSpots, ...firSpots, ...spruceSpots, ...deciduousSpots];

  // 1. Dense Central Blind-Turn Sightline Screen (x in [-2.2..2.2], z in [-1.85..0.05])
  for (let a = 0; a < 520 && allTreeSpots().length < 52; a++) {
    const x = -2.15 + rand() * 4.3;
    const z = -1.8 + rand() * 1.75;
    const sp = candidateSpot(x, z, 0.80, 3.85);
    if (!sp) continue;
    sp.scale *= 0.90;
    if (allTreeSpots().some((t) => Math.hypot(t.x - sp.x, t.z - sp.z) < 0.28)) continue;
    const pick = rand();
    if (pick < 0.34) firSpots.push(sp);
    else if (pick < 0.66) spruceSpots.push(sp);
    else if (pick < 0.86) pineSpots.push(sp);
    else deciduousSpots.push(sp);
  }

  // 2. Mountain 1, Mountain 2, and Valley Forest
  for (let a = 0; a < 1600 && allTreeSpots().length < 210; a++) {
    const x = minX + 0.4 + rand() * (widthX - 0.8);
    const z = minZ + 0.4 + rand() * (depthZ - 0.8);
    const sp = candidateSpot(x, z, 0.94, 4.95);
    if (!sp) continue;
    if (allTreeSpots().some((t) => Math.hypot(t.x - sp.x, t.z - sp.z) < 0.36)) continue;
    const pick = rand();
    if (pick < 0.32) pineSpots.push(sp);
    else if (pick < 0.62) firSpots.push(sp);
    else if (pick < 0.84) spruceSpots.push(sp);
    else deciduousSpots.push(sp);
  }

  const pinePalette = [
    new THREE.Color('#234926'),
    new THREE.Color('#2d562d'),
    new THREE.Color('#1d3d1f'),
    new THREE.Color('#376233'),
  ];
  const firPalette = [
    new THREE.Color('#1c3c22'),
    new THREE.Color('#22472a'),
    new THREE.Color('#17331d'),
    new THREE.Color('#2a522f'),
  ];
  const decPalette = [
    new THREE.Color('#3b5f2a'),
    new THREE.Color('#4c6b2d'),
    new THREE.Color('#315125'),
    new THREE.Color('#5a6d30'),
  ];

  const instantiateSpecies = (
    spots: TreeSpot[],
    trunkGeo: THREE.BufferGeometry,
    crownGeo: THREE.BufferGeometry,
    tMatRef: THREE.Material,
    palette: THREE.Color[],
    prefix: string,
  ) => {
    if (spots.length === 0) return;

    const trunkInst = new THREE.InstancedMesh(trunkGeo, tMatRef, spots.length);
    trunkInst.name = `${prefix}_Trunks`;
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const crownInst = new THREE.InstancedMesh(crownGeo, foliageMat, spots.length);
    crownInst.name = `${prefix}_Foliage`;
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;

    spots.forEach((s, idx) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set((rand() - 0.5) * 0.06, s.rotY, (rand() - 0.5) * 0.06);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      crownInst.setMatrixAt(idx, dummy.matrix);

      const base = palette[Math.floor(s.tint * palette.length) % palette.length];
      crownInst.setColorAt(idx, base.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.03));
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    vegetationGroup.add(trunkInst, crownInst);
  };

  instantiateSpecies(pineSpots, chirPine.trunkGeo, chirPine.crownGeo, pineBarkMat, pinePalette, 'Chir_Pines');
  instantiateSpecies(firSpots, silverFir.trunkGeo, silverFir.crownGeo, barkMat, firPalette, 'Silver_Firs');
  instantiateSpecies(spruceSpots, spruce.trunkGeo, spruce.crownGeo, barkMat, firPalette, 'Himalayan_Spruces');
  instantiateSpecies(deciduousSpots, deciduous.trunkGeo, deciduous.crownGeo, barkMat, decPalette, 'Mountain_Deciduous');

  // Thick Bushes & Wild Shrubs (dense screen around central blind turn)
  const bushInst = new THREE.InstancedMesh(bushGeo, foliageMat, 185);
  bushInst.name = 'Dense_Shrubs_And_Bushes';
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;
  let bCount = 0;
  for (let a = 0; a < 900 && bCount < 185; a++) {
    const inCenter = a < 320;
    const x = inCenter ? -2.35 + rand() * 4.7 : minX + 0.4 + rand() * (widthX - 0.8);
    const z = inCenter ? -1.9 + rand() * 1.95 : minZ + 0.4 + rand() * (depthZ - 0.8);
    const { dist } = findRoadInfo(x, z);
    if (dist < 0.72) continue;
    const y = heightAt(x, z);
    if (y - baseTop > 4.4) continue;

    dummy.position.set(x, y - 0.025, z);
    dummy.rotation.set(rand() * 0.25, rand() * Math.PI * 2, rand() * 0.25);
    dummy.scale.set(0.85 + rand() * 0.95, 0.72 + rand() * 0.65, 0.85 + rand() * 0.95);
    dummy.updateMatrix();
    bushInst.setMatrixAt(bCount, dummy.matrix);
    bushInst.setColorAt(
      bCount,
      new THREE.Color().setHSL(0.25 + rand() * 0.06, 0.34 + rand() * 0.14, 0.17 + rand() * 0.10),
    );
    bCount++;
  }
  bushInst.count = bCount;
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  vegetationGroup.add(bushInst);

  // Mountain Ferns in Shaded Undergrowth
  const fernInst = new THREE.InstancedMesh(fernGeo, foliageMat, 120);
  fernInst.name = 'Himalayan_Undergrowth_Ferns';
  fernInst.castShadow = true;
  fernInst.receiveShadow = true;
  let fCount = 0;
  for (let a = 0; a < 600 && fCount < 120; a++) {
    const x = -7.2 + rand() * 14.4;
    const z = -4.6 + rand() * 6.8;
    const { dist } = findRoadInfo(x, z);
    if (dist < 0.74) continue;
    const y = heightAt(x, z);
    if (y - baseTop > 3.2) continue;
    dummy.position.set(x, y - 0.008, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.7);
    dummy.updateMatrix();
    fernInst.setMatrixAt(fCount, dummy.matrix);
    fernInst.setColorAt(
      fCount,
      new THREE.Color().setHSL(0.26 + rand() * 0.05, 0.42, 0.22 + rand() * 0.09),
    );
    fCount++;
  }
  fernInst.count = fCount;
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  fernInst.computeBoundingSphere();
  vegetationGroup.add(fernInst);

  // Multi-Blade Alpine Grass Clusters
  const grassInst = new THREE.InstancedMesh(grassGeo, foliageMat, 260);
  grassInst.name = 'Wild_Alpine_Grass_Clusters';
  let gCount = 0;
  for (let a = 0; a < 900 && gCount < 260; a++) {
    const x = minX + 0.5 + rand() * (widthX - 1.0);
    const z = minZ + 0.5 + rand() * (depthZ - 1.0);
    const { dist } = findRoadInfo(x, z);
    if (dist < 0.70) continue;
    const y = heightAt(x, z);
    if (y - baseTop > 3.8) continue;
    dummy.position.set(x, y - 0.012, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.setScalar(0.85 + rand() * 0.85);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gCount, dummy.matrix);
    grassInst.setColorAt(
      gCount,
      new THREE.Color().setHSL(0.22 + rand() * 0.07, 0.36, 0.24 + rand() * 0.13),
    );
    gCount++;
  }
  grassInst.count = gCount;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  vegetationGroup.add(grassInst);

  // Fallen Dry Branches & Exposed Forest Debris
  const logGeo = tGeo(new THREE.CylinderGeometry(0.016, 0.030, 0.44, 6, 3));
  const lp = logGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const ly = lp.getY(i);
    lp.setX(i, lp.getX(i) + Math.sin(ly * 8.0) * 0.018);
  }
  logGeo.computeVertexNormals();
  logGeo.rotateZ(Math.PI / 2);

  const logInst = new THREE.InstancedMesh(logGeo, barkMat, 36);
  logInst.name = 'Fallen_Dry_Branches';
  logInst.castShadow = true;
  logInst.receiveShadow = true;
  let lCount = 0;
  for (let a = 0; a < 240 && lCount < 36; a++) {
    const x = -7.0 + rand() * 14.0;
    const z = -4.4 + rand() * 5.6;
    const { dist } = findRoadInfo(x, z);
    if (dist < 0.88) continue;
    const y = heightAt(x, z);
    if (y - baseTop > 3.4) continue;
    dummy.position.set(x, y + 0.01, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.setScalar(0.65 + rand() * 0.7);
    dummy.updateMatrix();
    logInst.setMatrixAt(lCount, dummy.matrix);
    lCount++;
  }
  logInst.count = lCount;
  logInst.instanceMatrix.needsUpdate = true;
  logInst.computeBoundingSphere();
  vegetationGroup.add(logInst);

  return {
    mainTerrainGroup,
    mountain1Group,
    mountain2Group,
    vegetationGroup,
    heightAt,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
