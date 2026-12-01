import * as THREE from 'three';
import { DIORAMA_SCALE, createRoadCurve } from './constants';

// Deterministic 2D hash & value noise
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
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

function ridgedNoise(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    value += amp * n * n;
    freq *= 2.1;
    amp *= 0.5;
  }
  return value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface TerrainBuildResult {
  group: THREE.Group;
  heightAt: (x: number, z: number) => number;
  nearestRoadDist: (x: number, z: number) => number;
  dispose: () => void;
}

export function buildMountainTerrain(detailMap: THREE.Texture): TerrainBuildResult {
  const group = new THREE.Group();
  group.name = 'Mountain Terrain';

  const baseTop: number = DIORAMA_SCALE.baseTopY;
  const roadCurve = createRoadCurve();
  const roadSamples = roadCurve.getSpacedPoints(260);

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

  // Terrain footprint: leaves front apron z in [+3.45 .. +6.0] clean for electronics display
  const minX = -8.75;
  const maxX = 8.75;
  const minZ = -5.75;
  const maxZ = 3.35;
  const widthX = maxX - minX;
  const depthZ = maxZ - minZ;

  const rawMountainHeight = (x: number, z: number): number => {
    // Primary asymmetric Himalayan twin peaks behind the hairpin
    const dPeak1 = Math.hypot((x + 2.4) * 0.42, (z + 4.4) * 0.55);
    const peak1 = 7.45 * Math.exp(-dPeak1 * dPeak1 * 1.15);

    const dPeak2 = Math.hypot((x - 3.1) * 0.44, (z + 4.1) * 0.58);
    const peak2 = 6.25 * Math.exp(-dPeak2 * dPeak2 * 1.2);

    // Distant flanking shoulder ridges
    const dWestRidge = Math.hypot((x + 6.4) * 0.48, (z + 3.5) * 0.52);
    const westRidge = 4.65 * Math.exp(-dWestRidge * dWestRidge * 1.1);

    const dEastRidge = Math.hypot((x - 6.6) * 0.50, (z + 3.2) * 0.54);
    const eastRidge = 4.25 * Math.exp(-dEastRidge * dEastRidge * 1.15);

    // Central blind-turn inner island spur (blocks sightline between Road A and Road B)
    const dIsland = Math.hypot(x * 0.58, (z + 0.35) * 0.62);
    const island = 2.68 * Math.exp(-dIsland * dIsland * 1.45);

    // Natural ridged rock & erosion noise
    const ridge = ridgedNoise(x * 0.36 + 4.2, z * 0.36 - 1.7, 4);
    const detail = fbm(x * 0.55 + 11.3, z * 0.55 + 7.1, 4);

    let h = peak1 + peak2 + westRidge + eastRidge + island;
    h += (ridge - 0.35) * (0.45 + h * 0.24);
    h += (detail - 0.5) * (0.35 + h * 0.14);

    // Taper smoothly to diorama edges so mountain sits cleanly on the exhibition base
    const edgeX = smoothstep(8.75, 7.35, Math.abs(x));
    const edgeBack = smoothstep(-5.75, -4.65, z);
    const edgeFront = smoothstep(3.35, 2.35, z);
    const envelope = edgeX * edgeBack * edgeFront;

    return Math.max(0.02, h * envelope);
  };

  const heightAt = (x: number, z: number): number => {
    const raw = baseTop + rawMountainHeight(x, z);
    const { dist, roadY } = findRoadInfo(x, z);
    // Carve road corridor cleanly into mountainside
    const roadHalf = DIORAMA_SCALE.roadWidth * 0.58; // 0.696
    const blend = smoothstep(roadHalf, roadHalf + 0.95, dist);
    // Keep road bed slightly below asphalt underside (-0.03)
    const carved = roadY - 0.035;
    return carved + (raw - carved) * blend;
  };

  const segX = 160;
  const segZ = 104;
  const geo = new THREE.PlaneGeometry(widthX, depthZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);

  const posAttr = geo.attributes.position;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = heightAt(x, z);
    posAttr.setY(i, y);
  }
  geo.computeVertexNormals();

  // Compute realistic vertex colors from slope, height above base, and procedural moss/soil noise
  const normAttr = geo.attributes.normal;
  const rockCol = new THREE.Color('#68707a');
  const darkRockCol = new THREE.Color('#474d56');
  const soilCol = new THREE.Color('#52402e');
  const mossCol = new THREE.Color('#3b5d31');
  const grassCol = new THREE.Color('#4d7238');
  const ridgeHighlight = new THREE.Color('#8c949e');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = normAttr.getY(i); // 1 = flat, 0 = vertical cliff
    const relH = y - baseTop;
    const { dist } = findRoadInfo(x, z);

    const patchNoise = fbm(x * 0.9 + 3.1, z * 0.9 - 2.4, 3);
    const mossMask = smoothstep(0.45, 0.72, ny) * smoothstep(0.35, 0.65, patchNoise);

    // Base soil/rock blend by steepness
    const steepRock = 1 - smoothstep(0.55, 0.86, ny);
    tmpCol.copy(soilCol).lerp(rockCol, Math.max(steepRock, smoothstep(2.4, 5.2, relH)));

    // Add darker slate striations on very steep cliffs
    if (ny < 0.62) {
      tmpCol.lerp(darkRockCol, 0.35 * (1 - ny));
    }

    // Add lush Himalayan moss & alpine grass on gentler slopes below timberline
    if (relH < 4.9) {
      const vegColor = patchNoise > 0.56 ? grassCol : mossCol;
      tmpCol.lerp(vegColor, mossMask * (1 - smoothstep(3.4, 4.9, relH)));
    }

    // Subtle weathered granite highlights on high peaks
    if (relH > 4.6) {
      tmpCol.lerp(ridgeHighlight, smoothstep(4.6, 7.2, relH) * 0.55);
    }

    // Gravel shoulder near road edges
    if (dist < 1.05) {
      const shoulder = 1 - smoothstep(0.62, 1.05, dist);
      tmpCol.lerp(darkRockCol, shoulder * 0.55);
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.name = 'Himalayan_Mountain_Mesh';
  terrainMesh.castShadow = true;
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Skirt walls around outer mountain perimeter down to baseTop so edges look solid like a physical model
  const skirtGeo = new THREE.BoxGeometry(widthX, 0.06, depthZ);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#3c3328',
    roughness: 0.95,
    metalness: 0.0,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.set((minX + maxX) * 0.5, baseTop + 0.01, (minZ + maxZ) * 0.5);
  skirtMesh.receiveShadow = true;
  skirtMesh.name = 'Mountain_Base_Bed';
  group.add(skirtMesh);

  // --- Instanced Coniferous Pine Trees (trunks + 3 foliage tiers) ---
  // Seeded placement avoiding road corridor and steep vertical cliffs
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  interface TreeSpot {
    x: number;
    y: number;
    z: number;
    scale: number;
    rotY: number;
    tint: number;
  }
  const treeSpots: TreeSpot[] = [];

  for (let attempt = 0; attempt < 950 && treeSpots.length < 130; attempt++) {
    const x = minX + 0.45 + rand() * (widthX - 0.9);
    const z = minZ + 0.45 + rand() * (depthZ - 0.9);
    const { dist } = findRoadInfo(x, z);
    if (dist < 1.18) continue; // Keep clear of road & guardrails & sensor poles

    const y = heightAt(x, z);
    const relH = y - baseTop;
    if (relH < 0.14 || relH > 4.6) continue; // Keep off base edge & highest bare rocky summit

    // Estimate local slope
    const dyX = Math.abs(heightAt(x + 0.18, z) - heightAt(x - 0.18, z)) / 0.36;
    const dyZ = Math.abs(heightAt(x, z + 0.18) - heightAt(x, z - 0.18)) / 0.36;
    if (Math.hypot(dyX, dyZ) > 1.35) continue;

    // Avoid crowding other trees
    let tooClose = false;
    for (let k = 0; k < treeSpots.length; k++) {
      if (Math.hypot(treeSpots[k].x - x, treeSpots[k].z - z) < 0.42) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    // Also keep central island peak trees moderate height so Camera 1 sees apex clearly
    const inInnerIsland = Math.hypot(x, z + 0.35) < 1.65;
    const scale = (inInnerIsland ? 0.62 : 0.85) * (0.85 + rand() * 0.30);

    treeSpots.push({
      x,
      y: y - 0.03,
      z,
      scale,
      rotY: rand() * Math.PI * 2,
      tint: rand(),
    });
  }

  const treeCount = treeSpots.length;
  const trunkGeo = new THREE.CylinderGeometry(0.032, 0.055, 0.32, 7);
  trunkGeo.translate(0, 0.16, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3320', roughness: 0.92 });

  const tier1Geo = new THREE.ConeGeometry(0.24, 0.44, 7);
  tier1Geo.translate(0, 0.42, 0);
  const tier2Geo = new THREE.ConeGeometry(0.19, 0.38, 7);
  tier2Geo.translate(0, 0.66, 0);
  const tier3Geo = new THREE.ConeGeometry(0.13, 0.32, 7);
  tier3Geo.translate(0, 0.88, 0);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.85,
    metalness: 0.0,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tier1Inst = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
  const tier2Inst = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
  const tier3Inst = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);

  trunkInst.name = 'Pine_Tree_Trunks';
  tier1Inst.name = 'Pine_Tree_Canopy_Lower';
  tier2Inst.name = 'Pine_Tree_Canopy_Mid';
  tier3Inst.name = 'Pine_Tree_Canopy_Top';

  [trunkInst, tier1Inst, tier2Inst, tier3Inst].forEach((im) => {
    im.castShadow = true;
    im.receiveShadow = true;
  });

  const dummy = new THREE.Object3D();
  const pinePalette = [
    new THREE.Color('#244729'),
    new THREE.Color('#2d5530'),
    new THREE.Color('#1f3e24'),
    new THREE.Color('#355f34'),
  ];

  for (let i = 0; i < treeCount; i++) {
    const t = treeSpots[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(i, dummy.matrix);
    tier1Inst.setMatrixAt(i, dummy.matrix);
    tier2Inst.setMatrixAt(i, dummy.matrix);
    tier3Inst.setMatrixAt(i, dummy.matrix);

    const basePine = pinePalette[Math.floor(t.tint * pinePalette.length) % pinePalette.length];
    tier1Inst.setColorAt(i, basePine);
    tier2Inst.setColorAt(i, basePine.clone().offsetHSL(0, 0, 0.02));
    tier3Inst.setColorAt(i, basePine.clone().offsetHSL(0, 0, 0.04));
  }

  [trunkInst, tier1Inst, tier2Inst, tier3Inst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });

  // --- Instanced Weathered Mountain Rock Boulders ---
  const rockCount = 72;
  const boulderGeo = new THREE.DodecahedronGeometry(0.18, 1);
  // Slightly irregularize vertices
  const bPos = boulderGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const jitter = 0.85 + 0.3 * hash2(vx * 13.7 + vy * 7.3, vz * 19.1);
    bPos.setXYZ(i, vx * jitter, vy * (0.72 * jitter), vz * jitter);
  }
  boulderGeo.computeVertexNormals();

  const boulderMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.94,
    metalness: 0.03,
  });
  const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, rockCount);
  boulderInst.name = 'Rocky_Outcrops_And_Boulders';
  boulderInst.castShadow = true;
  boulderInst.receiveShadow = true;

  let bPlaced = 0;
  for (let attempt = 0; attempt < 500 && bPlaced < rockCount; attempt++) {
    const x = minX + 0.5 + rand() * (widthX - 1.0);
    const z = minZ + 0.5 + rand() * (depthZ - 1.0);
    const { dist } = findRoadInfo(x, z);
    if (dist < 0.92) continue;

    const y = heightAt(x, z);
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
    const sx = 0.65 + rand() * 1.3;
    const sy = 0.55 + rand() * 0.85;
    const sz = 0.65 + rand() * 1.3;
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(bPlaced, dummy.matrix);

    const shade = 0.36 + rand() * 0.20;
    const mossTint = rand() > 0.68 ? 0.05 : 0;
    boulderInst.setColorAt(bPlaced, new THREE.Color(shade, shade + mossTint, shade + 0.02));
    bPlaced++;
  }
  boulderInst.count = bPlaced;
  boulderInst.instanceMatrix.needsUpdate = true;
  if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  group.add(boulderInst);

  // --- Instanced Alpine Shrubs & Moss Patches ---
  const shrubCount = 85;
  const shrubGeo = new THREE.IcosahedronGeometry(0.11, 1);
  shrubGeo.translate(0, 0.06, 0);
  const shrubMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.90,
    metalness: 0.0,
  });
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  shrubInst.name = 'Alpine_Shrubs_And_Grass_Patches';
  shrubInst.castShadow = true;
  shrubInst.receiveShadow = true;

  let sPlaced = 0;
  for (let attempt = 0; attempt < 500 && sPlaced < shrubCount; attempt++) {
    const x = minX + 0.4 + rand() * (widthX - 0.8);
    const z = minZ + 0.4 + rand() * (depthZ - 0.8);
    const { dist } = findRoadInfo(x, z);
    if (dist < 0.88) continue;

    const y = heightAt(x, z);
    if (y - baseTop > 4.2) continue;

    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(0.8 + rand() * 0.7, 0.6 + rand() * 0.5, 0.8 + rand() * 0.7);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(sPlaced, dummy.matrix);

    shrubInst.setColorAt(
      sPlaced,
      new THREE.Color().setHSL(0.27 + rand() * 0.06, 0.35 + rand() * 0.15, 0.22 + rand() * 0.1),
    );
    sPlaced++;
  }
  shrubInst.count = sPlaced;
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  shrubInst.computeBoundingSphere();
  group.add(shrubInst);

  const nearestRoadDist = (x: number, z: number) => findRoadInfo(x, z).dist;

  return {
    group,
    heightAt,
    nearestRoadDist,
    dispose: () => {
      geo.dispose();
      terrainMat.dispose();
      skirtGeo.dispose();
      skirtMat.dispose();
      trunkGeo.dispose();
      trunkMat.dispose();
      tier1Geo.dispose();
      tier2Geo.dispose();
      tier3Geo.dispose();
      foliageMat.dispose();
      boulderGeo.dispose();
      boulderMat.dispose();
      shrubGeo.dispose();
      shrubMat.dispose();
    },
  };
}
