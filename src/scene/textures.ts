import * as THREE from 'three';
import { LightingMode, SimulationTelemetry } from './constants';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  roadAsphalt: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  terrainDetail: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  arduinoPcb: THREE.CanvasTexture;
  hcsr04Pcb: THREE.CanvasTexture;
  hcsr04Mesh: THREE.CanvasTexture;
  frontTitlePlaque: THREE.CanvasTexture;
  wiringDiagramBoard: THREE.CanvasTexture;
  liveDashboard: THREE.CanvasTexture;
  updateLiveDashboard: (
    telemetry: SimulationTelemetry,
    simMode: 'AUTO' | 'MANUAL',
    lightingMode: LightingMode,
    rangeCm: number,
  ) => void;
  controlUnitBoardA: THREE.CanvasTexture;
  controlUnitBoardB: THREE.CanvasTexture;
  signBlindTurn: THREE.CanvasTexture;
  signChevronLeft: THREE.CanvasTexture;
  signChevronRight: THREE.CanvasTexture;
  signSpeedLimit: THREE.CanvasTexture;
  signSafety: THREE.CanvasTexture;
  signDetectionSystem: THREE.CanvasTexture;
  signVehicleDetected: THREE.CanvasTexture;
  disposeAll: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // 1. High-Resolution Continuous Circular Weathered Asphalt (1024 x 4096)
  // V=0 & V=1 wrap seamlessly at Central Blind Turn Apex
  const { roadAsphalt, roadBump, roadRoughness } = (() => {
    const W = 1024;
    const H = 4096;
    const [canvas, ctx] = makeCanvas(W, H);
    const [bCanvas, bCtx] = makeCanvas(W, H);
    const [rCanvas, rCtx] = makeCanvas(W, H);

    ctx.fillStyle = '#25282e';
    ctx.fillRect(0, 0, W, H);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, W, H);
    rCtx.fillStyle = '#dcdcdc'; // High roughness (~0.86) matte aggregate base
    rCtx.fillRect(0, 0, W, H);

    let seed = 2026;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Subtle weathered asphalt repair patches & tonal variation
    for (let p = 0; p < 38; p++) {
      const px = 70 + rand() * (W - 140);
      const py = rand() * H;
      const pw = 65 + rand() * 170;
      const ph = 90 + rand() * 260;
      const tone = rand() > 0.5 ? 'rgba(20, 22, 26, 0.22)' : 'rgba(54, 58, 66, 0.16)';
      ctx.fillStyle = tone;
      ctx.fillRect(px - pw * 0.5, py - ph * 0.5, pw, ph);
      rCtx.fillStyle = rand() > 0.5 ? 'rgba(185,185,185,0.28)' : 'rgba(235,235,235,0.28)';
      rCtx.fillRect(px - pw * 0.5, py - ph * 0.5, pw, ph);
    }

    // Fine mineral aggregate stones (basalt, quartz, granite dust)
    for (let i = 0; i < 110000; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const sz = rand() > 0.85 ? 3 : 2;
      const roll = rand();
      let rCol: number;
      let gCol: number;
      let bCol: number;
      if (roll > 0.93) {
        // Quartz fleck
        const v = Math.floor(82 + rand() * 38);
        rCol = v;
        gCol = v;
        bCol = v - 2;
      } else if (roll < 0.15) {
        // Warm weathered dust fleck
        const v = Math.floor(48 + rand() * 26);
        rCol = v + 6;
        gCol = v + 2;
        bCol = v - 4;
      } else {
        const v = Math.floor(24 + rand() * 36);
        rCol = v;
        gCol = v + 2;
        bCol = v + 5;
      }
      ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      ctx.fillRect(x, y, sz, sz);

      const bv = Math.floor(85 + rand() * 90);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, sz, sz);
    }

    // Dual-lane tire-wear polish tracks (slightly darker albedo + lower roughness for realistic specular sheen)
    const wheelTracks = [195, 295, 729, 829];
    for (const tx of wheelTracks) {
      const grad = ctx.createLinearGradient(tx - 58, 0, tx + 58, 0);
      grad.addColorStop(0, 'rgba(12, 14, 18, 0)');
      grad.addColorStop(0.5, 'rgba(12, 14, 18, 0.26)');
      grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 58, 0, 116, H);

      const rGrad = rCtx.createLinearGradient(tx - 58, 0, tx + 58, 0);
      rGrad.addColorStop(0, 'rgba(135, 135, 135, 0)');
      rGrad.addColorStop(0.5, 'rgba(135, 135, 135, 0.45)');
      rGrad.addColorStop(1, 'rgba(135, 135, 135, 0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(tx - 58, 0, 116, H);
    }

    // Mountain soil / dust fade along outer worn shoulders
    const leftDust = ctx.createLinearGradient(0, 0, 82, 0);
    leftDust.addColorStop(0, 'rgba(72, 62, 50, 0.55)');
    leftDust.addColorStop(1, 'rgba(72, 62, 50, 0)');
    ctx.fillStyle = leftDust;
    ctx.fillRect(0, 0, 82, H);

    const rightDust = ctx.createLinearGradient(W - 82, 0, W, 0);
    rightDust.addColorStop(0, 'rgba(72, 62, 50, 0)');
    rightDust.addColorStop(1, 'rgba(72, 62, 50, 0.55)');
    ctx.fillStyle = rightDust;
    ctx.fillRect(W - 82, 0, 82, H);

    // Branching asphalt micro-cracks & sealed tar fractures
    for (let c = 0; c < 46; c++) {
      let cx = 80 + rand() * (W - 160);
      let cy = rand() * H;
      ctx.strokeStyle = rand() > 0.7 ? 'rgba(9, 10, 13, 0.85)' : 'rgba(15, 17, 21, 0.65)';
      ctx.lineWidth = rand() > 0.7 ? 3 : 2;
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 3;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      for (let s = 0; s < 8; s++) {
        cx += (rand() - 0.5) * 48;
        cy += 16 + rand() * 34;
        ctx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      ctx.stroke();
      bCtx.stroke();
    }

    // Helper for naturally weathered road paint (slight asphalt grain showing through paint)
    const drawWeatheredStripe = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      // Wear speckles over painted line so it never looks sticker-flat
      const chips = Math.floor((w * h) / 95);
      for (let k = 0; k < chips; k++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h;
        ctx.fillStyle = 'rgba(34, 38, 44, 0.52)';
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      rCtx.fillStyle = 'rgba(165, 165, 165, 0.45)';
      rCtx.fillRect(x, y, w, h);
    };

    // Continuous weathered white edge lines
    drawWeatheredStripe(54, 0, 22, H, '#dde2e8');
    drawWeatheredStripe(W - 76, 0, 22, H, '#dde2e8');

    // Blind turn double yellow safety lines (top & bottom 12% of loop texture)
    const zoneH = Math.floor(H * 0.12);
    drawWeatheredStripe(92, 0, 16, zoneH, '#eab308');
    drawWeatheredStripe(W - 108, 0, 16, zoneH, '#eab308');
    drawWeatheredStripe(488, 0, 16, zoneH, '#eab308');
    drawWeatheredStripe(520, 0, 16, zoneH, '#eab308');

    drawWeatheredStripe(92, H - zoneH, 16, zoneH, '#eab308');
    drawWeatheredStripe(W - 108, H - zoneH, 16, zoneH, '#eab308');
    drawWeatheredStripe(488, H - zoneH, 16, zoneH, '#eab308');
    drawWeatheredStripe(520, H - zoneH, 16, zoneH, '#eab308');

    // White dashed center markings along remaining mountain pass
    for (let y = zoneH + 44; y < H - zoneH - 44; y += 168) {
      drawWeatheredStripe(501, y, 22, 92, '#dfe4ea');
    }

    // Worn stenciled ROAD A and ROAD B markings on respective approach lanes
    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
    ctx.font = 'bold 70px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(W * 0.5, Math.floor(H * 0.14));
    ctx.fillText('ROAD A', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
    ctx.font = 'bold 70px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(W * 0.5, Math.floor(H * 0.86));
    ctx.rotate(Math.PI);
    ctx.fillText('ROAD B', 0, 0);
    ctx.restore();

    const asphaltTex = track(finalizeColorTexture(canvas, maxAnisotropy));
    asphaltTex.wrapS = THREE.ClampToEdgeWrapping;
    asphaltTex.wrapT = THREE.RepeatWrapping;

    const bumpTex = track(
      finalizeDataTexture(bCanvas, maxAnisotropy, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping),
    );
    const roughTex = track(
      finalizeDataTexture(rCanvas, maxAnisotropy, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping),
    );

    return { roadAsphalt: asphaltTex, roadBump: bumpTex, roadRoughness: roughTex };
  })();

  // 2. Stratified Himalayan Granite, Sedimentary Cracks & Moss Detail/Bump/Roughness (1024 x 1024)
  const { terrainDetail, terrainBump, terrainRoughness } = (() => {
    const S = 1024;
    const [canvas, ctx] = makeCanvas(S, S);
    const [bCanvas, bCtx] = makeCanvas(S, S);
    const [rCanvas, rCtx] = makeCanvas(S, S);

    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, S, S);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, S, S);
    rCtx.fillStyle = '#e8e8e8';
    rCtx.fillRect(0, 0, S, S);

    let s = 9182;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    // Geological strata bedding bands
    for (let y = 0; y < S; y += 3) {
      const wave =
        Math.sin(y * 0.045) * 16 +
        Math.sin(y * 0.17) * 9 +
        Math.cos(y * 0.015) * 12 +
        190;
      const clamped = Math.max(120, Math.min(242, wave));
      ctx.fillStyle = `rgba(${clamped},${clamped - 2},${clamped - 5},0.26)`;
      ctx.fillRect(0, y, S, 3);
      const bVal = Math.max(55, Math.min(205, clamped - 30));
      bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.42)`;
      bCtx.fillRect(0, y, S, 3);
    }

    // Rock fracture veins
    for (let f = 0; f < 55; f++) {
      let fx = r() * S;
      let fy = r() * S;
      ctx.strokeStyle = 'rgba(42, 46, 52, 0.38)';
      ctx.lineWidth = 1.5 + r() * 1.5;
      bCtx.strokeStyle = 'rgba(30, 30, 30, 0.65)';
      bCtx.lineWidth = 2;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(fx, fy);
      bCtx.moveTo(fx, fy);
      for (let seg = 0; seg < 6; seg++) {
        fx += (r() - 0.5) * 70;
        fy += (r() - 0.3) * 55;
        ctx.lineTo(fx, fy);
        bCtx.lineTo(fx, fy);
      }
      ctx.stroke();
      bCtx.stroke();
    }

    // Fine rock crystal grain, gravel & soil roughness micro-variation
    for (let i = 0; i < 65000; i++) {
      const x = r() * S;
      const y = r() * S;
      const g = Math.floor(138 + r() * 106);
      ctx.fillStyle = `rgba(${g},${g},${g},0.42)`;
      ctx.fillRect(x, y, 2.5, 2.5);
      const bg = Math.floor(100 + r() * 125);
      bCtx.fillStyle = `rgba(${bg},${bg},${bg},0.48)`;
      bCtx.fillRect(x, y, 2.5, 2.5);
      const rg = Math.floor(195 + r() * 55);
      rCtx.fillStyle = `rgba(${rg},${rg},${rg},0.35)`;
      rCtx.fillRect(x, y, 3, 3);
    }

    const colTex = track(finalizeColorTexture(canvas, maxAnisotropy, 9, 9));
    const bumpTex = track(
      finalizeDataTexture(bCanvas, maxAnisotropy, THREE.RepeatWrapping, THREE.RepeatWrapping, 9, 9),
    );
    const roughTex = track(
      finalizeDataTexture(rCanvas, maxAnisotropy, THREE.RepeatWrapping, THREE.RepeatWrapping, 9, 9),
    );

    return { terrainDetail: colTex, terrainBump: bumpTex, terrainRoughness: roughTex };
  })();

  // 3. Macro-Detailed Arduino UNO R3 Blue PCB (1024 x 720)
  const arduinoPcb = (() => {
    const [canvas, ctx] = makeCanvas(1024, 720);
    ctx.fillStyle = '#08526e';
    ctx.fillRect(0, 0, 1024, 720);

    // Subtle internal copper traces beneath blue solder mask
    ctx.strokeStyle = '#0e6d91';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const tx = 280 + i * 32;
      ctx.beginPath();
      ctx.moveTo(tx, 90);
      ctx.lineTo(tx, 210);
      ctx.lineTo(tx - 24, 250);
      ctx.lineTo(tx - 24, 340);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tx, 630);
      ctx.lineTo(tx, 520);
      ctx.lineTo(tx + 18, 480);
      ctx.lineTo(tx + 18, 410);
      ctx.stroke();
    }

    // Perimeter silkscreen frame
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 992, 688);

    // White Arduino UNO silkscreen graphics
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 52px "Outfit", sans-serif';
    ctx.fillText('ARDUINO', 385, 218);
    ctx.font = 'bold 68px "Outfit", sans-serif';
    ctx.fillText('UNO', 648, 222);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.strokeRect(365, 160, 445, 82);

    // Digital & Analog Silkscreen Pin Labels
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('DIGITAL (PWM~)', 430, 88);
    ctx.fillText('13 12 11 10  9  8   7  6  5  4  3  2  1  0', 278, 52);
    ctx.fillText('POWER             ANALOG IN', 345, 678);
    ctx.fillText('IOREF RST 3V3 5V GND Vin   A0 A1 A2 A3 A4 A5', 228, 638);
    ctx.fillText('ON', 875, 252);
    ctx.fillText('TX', 320, 290);
    ctx.fillText('RX', 320, 326);
    ctx.fillText('L', 320, 240);
    ctx.fillText('ICSP', 900, 418);
    ctx.fillText('ATMEGA328P', 515, 535);

    // Copper mounting pad rings
    const holes = [
      [68, 68],
      [956, 68],
      [68, 652],
      [956, 652],
    ];
    for (const [hx, hy] of holes) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(hx, hy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(hx, hy, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 4. HC-SR04 PCB Silkscreen (768 x 360) & Perforated Ultrasonic Mesh Face (256 x 256)
  const hcsr04Pcb = (() => {
    const [canvas, ctx] = makeCanvas(768, 360);
    ctx.fillStyle = '#0b4785';
    ctx.fillRect(0, 0, 768, 360);
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 748, 340);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HC-SR04', 384, 68);
    ctx.font = 'bold 34px "IBM Plex Mono", monospace';
    ctx.fillText('T', 168, 312);
    ctx.fillText('R', 600, 312);
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    ctx.fillText('VCC   TRIG   ECHO   GND', 384, 338);

    // Solder pad rings at bottom
    [252, 340, 428, 516].forEach((px) => {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(px, 294, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, 294, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const hcsr04Mesh = (() => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(0, 0, 256, 256);
    // Concentric perforated acoustic grille holes
    ctx.fillStyle = '#181c22';
    for (let ring = 1; ring <= 6; ring++) {
      const r = ring * 18;
      const dots = ring * 7;
      for (let k = 0; k < dots; k++) {
        const a = (k / dots) * Math.PI * 2;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r;
        ctx.beginPath();
        ctx.arc(x, y, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.arc(128, 128, 5.5, 0, Math.PI * 2);
    ctx.fill();
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 5. Front Title Plaque
  const frontTitlePlaque = (() => {
    const [canvas, ctx] = makeCanvas(2048, 256);
    ctx.fillStyle = '#10141c';
    ctx.fillRect(0, 0, 2048, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 2048, 8);
    ctx.fillRect(0, 248, 2048, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(54, 46, 10, 164);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 84px "Outfit", sans-serif';
    ctx.fillText('MOUNTAIN GUARD', 92, 118);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SMART BLIND-TURN MOUNTAIN ROAD SAFETY SYSTEM', 94, 174);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 32px "Outfit", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('SEE AHEAD. STAY SAFE.', 1984, 120);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 24px "IBM Plex Mono", monospace';
    ctx.fillText('DUAL-MOUNTAIN LOOP · GRADE 8 STEM PROTOTYPE', 1984, 174);

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 6. Technical Wiring Diagram Panel (Exact Pins)
  const wiringDiagramBoard = (() => {
    const [canvas, ctx] = makeCanvas(1024, 512);
    ctx.fillStyle = '#0e131b';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 1012, 500);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 26px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PROTOTYPE HARDWARE WIRING SCHEMATIC', 512, 42);

    const drawUnit = (
      x: number,
      title: string,
      pins: Array<{ label: string; pin: string; color: string }>,
    ) => {
      ctx.fillStyle = '#141b26';
      ctx.fillRect(x, 66, 464, 418);
      ctx.strokeStyle = '#293548';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 66, 464, 418);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 22px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 22, 104);

      ctx.fillStyle = '#0b5c7a';
      ctx.fillRect(x + 284, 134, 152, 312);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 284, 134, 152, 312);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ARDUINO', x + 360, 275);
      ctx.fillText('UNO', x + 360, 305);

      pins.forEach((p, idx) => {
        const y = 165 + idx * 72;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 22, y - 24, 154, 46);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 22, y - 24, 154, 46);

        ctx.fillStyle = '#f1f5f9';
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(p.label, x + 32, y + 6);

        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x + 176, y);
        ctx.lineTo(x + 284, y);
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.font = '700 18px "IBM Plex Mono", monospace';
        ctx.fillText(p.pin, x + 296, y + 6);
      });
    };

    drawUnit(32, 'ROAD A ARDUINO UNO', [
      { label: 'TRIG', pin: 'D2', color: '#38bdf8' },
      { label: 'ECHO', pin: 'D3', color: '#facc15' },
      { label: 'LED (220Ω)', pin: 'D9', color: '#ef4444' },
      { label: 'BUZZER', pin: 'D8', color: '#f97316' },
    ]);

    drawUnit(528, 'ROAD B ARDUINO UNO', [
      { label: 'TRIG', pin: 'D4', color: '#38bdf8' },
      { label: 'ECHO', pin: 'D5', color: '#facc15' },
      { label: 'LED (220Ω)', pin: 'D7', color: '#ef4444' },
      { label: 'BUZZER', pin: 'D8', color: '#f97316' },
    ]);

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 7. Dark Automotive Engineering Live Safety Simulation Dashboard (1024 x 512)
  const [dashCanvas, dashCtx] = makeCanvas(1024, 512);
  const liveDashboard = track(finalizeColorTexture(dashCanvas, maxAnisotropy));

  let lastDashKey = '';
  const updateLiveDashboard = (
    telemetry: SimulationTelemetry,
    simMode: 'AUTO' | 'MANUAL',
    lightingMode: LightingMode,
    rangeCm: number,
  ) => {
    const key = [
      telemetry.roadADetected,
      telemetry.roadBDetected,
      telemetry.roadADistanceCm,
      telemetry.roadBDistanceCm,
      telemetry.sensorAActive,
      telemetry.sensorBActive,
      telemetry.ledAOn,
      telemetry.ledBOn,
      telemetry.buzzerAActive,
      telemetry.buzzerBActive,
      telemetry.vehiclesInZoneCount,
      telemetry.overallStatus,
      simMode,
      lightingMode,
      rangeCm,
    ].join('|');

    if (key === lastDashKey) return;
    lastDashKey = key;

    const ctx = dashCtx;
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 1016, 504);

    // Sleek Automotive Cluster Header
    ctx.fillStyle = '#0d131f';
    ctx.fillRect(4, 4, 1016, 70);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(4, 72, 1016, 2);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MOUNTAIN GUARD', 28, 36);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillText('LIVE SAFETY SIMULATION', 28, 60);

    const lightLabel =
      lightingMode === 'goldenHour'
        ? 'GOLDEN HOUR'
        : lightingMode.toUpperCase();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`MODE: ${simMode}  |  LIGHT: ${lightLabel}  |  THRESHOLD: ${rangeCm} CM`, 996, 48);

    const drawRoadCard = (
      x: number,
      title: string,
      accent: string,
      detected: boolean,
      distCm: number,
      sensorActive: boolean,
      ledOn: boolean,
      buzzerActive: boolean,
    ) => {
      ctx.fillStyle = '#0f1622';
      ctx.fillRect(x, 90, 470, 290);
      ctx.strokeStyle = detected ? '#ef4444' : '#243044';
      ctx.lineWidth = detected ? 3 : 2;
      ctx.strokeRect(x, 90, 470, 290);

      ctx.fillStyle = accent;
      ctx.fillRect(x, 90, 470, 6);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 22, 130);

      // Proximity distance gauge bar
      const fillRatio = Math.max(0.05, Math.min(1, 1 - distCm / 90));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 22, 146, 426, 8);
      ctx.fillStyle = detected ? '#ef4444' : accent;
      ctx.fillRect(x + 22, 146, 426 * fillRatio, 8);

      const rows: Array<[string, string, string]> = [
        ['Vehicle Detected', detected ? 'YES' : 'NO', detected ? '#f87171' : '#94a3b8'],
        ['Distance', `${distCm} cm`, '#e2e8f0'],
        ['HC-SR04 Sensor', sensorActive ? 'ACTIVE' : 'INACTIVE', sensorActive ? '#38bdf8' : '#64748b'],
        ['Warning LED', ledOn ? 'ON' : 'OFF', ledOn ? '#f87171' : '#64748b'],
        ['5V Active Buzzer', buzzerActive ? 'ACTIVE' : 'INACTIVE', buzzerActive ? '#fbbf24' : '#64748b'],
      ];

      rows.forEach(([label, val, col], idx) => {
        const y = 188 + idx * 39;
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, x + 22, y);

        ctx.fillStyle = col;
        ctx.font = '700 19px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(val, x + 448, y);
      });
    };

    drawRoadCard(
      28,
      'ROAD A · BLUE SEDAN',
      '#3b82f6',
      telemetry.roadADetected,
      telemetry.roadADistanceCm,
      telemetry.sensorAActive,
      telemetry.ledAOn,
      telemetry.buzzerAActive,
    );

    drawRoadCard(
      526,
      'ROAD B · RED SEDAN',
      '#ef4444',
      telemetry.roadBDetected,
      telemetry.roadBDistanceCm,
      telemetry.sensorBActive,
      telemetry.ledBOn,
      telemetry.buzzerBActive,
    );

    // Bottom Summary Status Bar
    ctx.fillStyle = '#0d131f';
    ctx.fillRect(28, 396, 968, 90);
    ctx.strokeStyle = telemetry.vehiclesInZoneCount > 0 ? '#991b1b' : '#243044';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 396, 968, 90);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText('BLIND-TURN CORRIDOR STATUS', 52, 428);
    ctx.fillStyle = telemetry.vehiclesInZoneCount > 0 ? '#f87171' : '#4ade80';
    ctx.font = '700 28px "Outfit", sans-serif';
    ctx.fillText(telemetry.overallStatus, 52, 466);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText('ACTIVE DETECTION ZONES', 972, 428);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillText(`${telemetry.vehiclesInZoneCount} / 2`, 972, 466);

    liveDashboard.needsUpdate = true;
  };

  // 8. Control Unit Boards
  const makeControlUnitBoard = (unitLabel: string, pinText: string) => {
    const [canvas, ctx] = makeCanvas(1024, 512);
    ctx.fillStyle = '#121821';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 496);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 32px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(unitLabel, 36, 56);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 21px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(pinText, 988, 56);

    const labels = ['ARDUINO UNO', 'HC-SR04', '220Ω', 'RED LED', '5V BUZZER'];
    const xs = [190, 480, 660, 795, 920];
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    labels.forEach((lbl, idx) => {
      ctx.fillText(lbl, xs[idx], 472);
    });

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  };

  const controlUnitBoardA = makeControlUnitBoard(
    'ROAD A CONTROL UNIT',
    'TRIG:D2  ECHO:D3  LED:D9  BUZ:D8',
  );
  const controlUnitBoardB = makeControlUnitBoard(
    'ROAD B CONTROL UNIT',
    'TRIG:D4  ECHO:D5  LED:D7  BUZ:D8',
  );

  // 9. Road Signs (with subtle natural weathering edge)
  const addSignWeathering = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  };

  const signBlindTurn = (() => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#eef2f6';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(128, 22);
    ctx.lineTo(234, 222);
    ctx.lineTo(22, 222);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 200);
    ctx.lineTo(96, 128);
    ctx.arc(128, 128, 32, Math.PI, 0, false);
    ctx.lineTo(160, 185);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(160, 202);
    ctx.lineTo(140, 174);
    ctx.lineTo(180, 174);
    ctx.closePath();
    ctx.fill();
    addSignWeathering(ctx, 256, 256);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const makeChevronSign = (dirRight: boolean) => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 240, 240);

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 30;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    const drawChevron = (cx: number) => {
      ctx.beginPath();
      if (dirRight) {
        ctx.moveTo(cx - 32, 54);
        ctx.lineTo(cx + 26, 128);
        ctx.lineTo(cx - 32, 202);
      } else {
        ctx.moveTo(cx + 32, 54);
        ctx.lineTo(cx - 26, 128);
        ctx.lineTo(cx + 32, 202);
      }
      ctx.stroke();
    };
    drawChevron(92);
    drawChevron(164);
    addSignWeathering(ctx, 256, 256);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  };

  const signChevronLeft = makeChevronSign(false);
  const signChevronRight = makeChevronSign(true);

  const signSpeedLimit = (() => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#eef2f6';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = '700 96px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('20', 128, 152);
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KM/H', 128, 192);
    addSignWeathering(ctx, 256, 256);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const signSafety = (() => {
    const [canvas, ctx] = makeCanvas(384, 256);
    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(0, 0, 384, 256);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 364, 236);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BLIND TURN AHEAD', 192, 86);
    ctx.fillText('SOUND HORN & SLOW', 192, 130);
    ctx.fillStyle = '#fde047';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('WATCH LED & BUZZER ALERT', 192, 188);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const signDetectionSystem = (() => {
    const [canvas, ctx] = makeCanvas(512, 192);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VEHICLE DETECTION', 256, 84);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('SYSTEM', 256, 134);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const signVehicleDetected = (() => {
    const [canvas, ctx] = makeCanvas(512, 160);
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#fecaca';
    ctx.font = '700 38px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VEHICLE DETECTED', 256, 94);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  return {
    roadAsphalt,
    roadBump,
    roadRoughness,
    terrainDetail,
    terrainBump,
    terrainRoughness,
    arduinoPcb,
    hcsr04Pcb,
    hcsr04Mesh,
    frontTitlePlaque,
    wiringDiagramBoard,
    liveDashboard,
    updateLiveDashboard,
    controlUnitBoardA,
    controlUnitBoardB,
    signBlindTurn,
    signChevronLeft,
    signChevronRight,
    signSpeedLimit,
    signSafety,
    signDetectionSystem,
    signVehicleDetected,
    disposeAll: () => {
      for (const tex of textures) tex.dispose();
    },
  };
}
