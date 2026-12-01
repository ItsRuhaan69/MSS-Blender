import * as THREE from 'three';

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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface ProceduralTextureSet {
  roadAsphalt: THREE.CanvasTexture;
  terrainDetail: THREE.CanvasTexture;
  arduinoPcb: THREE.CanvasTexture;
  hcsr04Pcb: THREE.CanvasTexture;
  frontTitlePlaque: THREE.CanvasTexture;
  infoPanelsBoard: THREE.CanvasTexture;
  wiringDiagramBoard: THREE.CanvasTexture;
  mapDisplayScreen: THREE.CanvasTexture;
  controlUnitBoardA: THREE.CanvasTexture;
  controlUnitBoardB: THREE.CanvasTexture;
  signHairpin: THREE.CanvasTexture;
  signBlindTurn: THREE.CanvasTexture;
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

  // 1. Weathered Asphalt Texture with Road Markings & Yellow Blind-Turn Safety Lines
  // U runs across road width (0=left edge, 1=right edge), V runs along road length (0..1)
  const roadAsphalt = (() => {
    const [canvas, ctx] = makeCanvas(512, 2048);
    // Dark asphalt base
    ctx.fillStyle = '#25282e';
    ctx.fillRect(0, 0, 512, 2048);

    // Subtle aggregate grain
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 28000; i++) {
      const x = rand() * 512;
      const y = rand() * 2048;
      const v = Math.floor(28 + rand() * 34);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Tire wear tracks
    ctx.fillStyle = 'rgba(14, 16, 20, 0.25)';
    ctx.fillRect(110, 0, 70, 2048);
    ctx.fillRect(332, 0, 70, 2048);

    // Small weathered asphalt cracks
    ctx.strokeStyle = 'rgba(12, 13, 16, 0.65)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 18; c++) {
      let cx = 50 + rand() * 412;
      let cy = rand() * 2048;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rand() - 0.5) * 34;
        cy += 12 + rand() * 26;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // White road-edge markings
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(28, 0, 14, 2048);
    ctx.fillRect(470, 0, 14, 2048);

    // Yellow safety lines near the central blind hairpin (V in [0.34..0.66])
    const bendStart = Math.floor(2048 * 0.34);
    const bendEnd = Math.floor(2048 * 0.66);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(48, bendStart, 10, bendEnd - bendStart);
    ctx.fillRect(454, bendStart, 10, bendEnd - bendStart);
    // Double solid yellow center line inside blind turn
    ctx.fillRect(244, bendStart, 9, bendEnd - bendStart);
    ctx.fillRect(259, bendStart, 9, bendEnd - bendStart);

    // White dashed center markings on Road A and Road B approaches
    ctx.fillStyle = '#e2e8f0';
    for (let y = 24; y < 2048; y += 92) {
      if (y > bendStart - 30 && y < bendEnd + 10) continue;
      ctx.fillRect(250, y, 12, 50);
    }

    // Road A / Road B subtle painted stencil labels on asphalt near approaches
    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(256, 2048 * 0.12);
    ctx.fillText('ROAD A', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(256, 2048 * 0.88);
    ctx.rotate(Math.PI);
    ctx.fillText('ROAD B', 0, 0);
    ctx.restore();

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 2. Terrain micro-detail overlay texture (multiplied with vertex colors)
  const terrainDetail = (() => {
    const [canvas, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, 512, 512);
    let s = 9001;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 14000; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const g = Math.floor(175 + r() * 75);
      ctx.fillStyle = `rgba(${g},${g},${g},0.45)`;
      ctx.fillRect(x, y, 3, 3);
    }
    return track(finalizeColorTexture(canvas, maxAnisotropy, 6, 6));
  })();

  // 3. Arduino UNO R3 Blue PCB Silkscreen
  const arduinoPcb = (() => {
    const [canvas, ctx] = makeCanvas(512, 360);
    ctx.fillStyle = '#0b5c7a';
    ctx.fillRect(0, 0, 512, 360);

    // Subtle board border & copper traces
    ctx.strokeStyle = '#1888ad';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 492, 340);

    // White silkscreen text
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Outfit", sans-serif';
    ctx.fillText('ARDUINO', 200, 110);
    ctx.font = 'bold 34px "Outfit", sans-serif';
    ctx.fillText('UNO', 330, 112);

    ctx.font = '14px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('DIGITAL (PWM~)', 210, 42);
    ctx.fillText('13 12 11 10  9  8   7  6  5  4  3  2  1  0', 148, 26);
    ctx.fillText('POWER          ANALOG IN', 175, 338);
    ctx.fillText('GND 5V 3V3      A0 A1 A2 A3 A4 A5', 165, 318);
    ctx.fillText('ON', 435, 130);
    ctx.fillText('TX / RX', 160, 155);

    // Copper mounting holes
    const holes = [[35, 35], [475, 35], [35, 325], [475, 325]];
    for (const [hx, hy] of holes) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(hx, hy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 4. HC-SR04 Ultrasonic Sensor PCB Texture
  const hcsr04Pcb = (() => {
    const [canvas, ctx] = makeCanvas(512, 240);
    ctx.fillStyle = '#0c4a8a';
    ctx.fillRect(0, 0, 512, 240);
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 224);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HC-SR04', 256, 46);
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.fillText('T', 112, 208);
    ctx.fillText('R', 400, 208);
    ctx.font = 'bold 18px "IBM Plex Mono", monospace';
    ctx.fillText('VCC  TRIG  ECHO  GND', 256, 224);

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 5. Front-Facing Exhibition Title Plaque
  const frontTitlePlaque = (() => {
    const [canvas, ctx] = makeCanvas(2048, 256);
    ctx.fillStyle = '#11151d';
    ctx.fillRect(0, 0, 2048, 256);

    // Subtle metallic trim top and bottom
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 2048, 8);
    ctx.fillRect(0, 248, 2048, 8);

    // Subtle sky-blue & amber accent stripe on left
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
    ctx.fillText('STREAM FAIR 2026 · GRADE 8 STEM PROTOTYPE', 1984, 174);

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 6. Three Project Information Panels Board
  const infoPanelsBoard = (() => {
    const [canvas, ctx] = makeCanvas(2048, 384);
    ctx.fillStyle = '#131822';
    ctx.fillRect(0, 0, 2048, 384);

    const panels = [
      {
        title: 'THE PROBLEM',
        accent: '#ef4444',
        body: 'Mountain blind turns reduce visibility. Vehicles approaching from opposite directions may not see each other in time.',
        icon: 'warning',
      },
      {
        title: 'OUR SOLUTION',
        accent: '#38bdf8',
        body: 'Two independent ultrasonic detection systems provide early warnings using LEDs and buzzers.',
        icon: 'sensor',
      },
      {
        title: 'HOW IT WORKS',
        accent: '#22c55e',
        body: 'Detect → Process → Alert → Drive Carefully',
        icon: 'flow',
      },
    ];

    const colW = 640;
    const gap = 32;
    const startX = 32;

    panels.forEach((p, idx) => {
      const x = startX + idx * (colW + gap);
      ctx.fillStyle = '#1a212e';
      ctx.fillRect(x, 22, colW, 340);
      ctx.strokeStyle = '#2d3748';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, 22, colW, 340);

      // Top accent bar
      ctx.fillStyle = p.accent;
      ctx.fillRect(x, 22, colW, 8);

      // Clean vector icon
      ctx.save();
      ctx.strokeStyle = p.accent;
      ctx.fillStyle = p.accent;
      ctx.lineWidth = 4;
      const ix = x + 52;
      const iy = 86;
      if (p.icon === 'warning') {
        ctx.beginPath();
        ctx.moveTo(ix, iy - 22);
        ctx.lineTo(ix + 22, iy + 18);
        ctx.lineTo(ix - 22, iy + 18);
        ctx.closePath();
        ctx.stroke();
        ctx.fillRect(ix - 2.5, iy - 6, 5, 13);
        ctx.fillRect(ix - 2.5, iy + 10, 5, 4);
      } else if (p.icon === 'sensor') {
        ctx.beginPath();
        ctx.arc(ix - 10, iy, 6, 0, Math.PI * 2);
        ctx.fill();
        for (let r = 14; r <= 28; r += 7) {
          ctx.beginPath();
          ctx.arc(ix - 10, iy, r, -0.65, 0.65);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(ix - 12, iy, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ix + 2, iy);
        ctx.lineTo(ix + 22, iy);
        ctx.lineTo(ix + 14, iy - 8);
        ctx.moveTo(ix + 22, iy);
        ctx.lineTo(ix + 14, iy + 8);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 32px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(p.title, x + 94, 96);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
      const lines = wrapLines(ctx, p.body, colW - 64);
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, x + 32, 165 + lIdx * 42);
      });

      if (p.icon === 'flow') {
        const steps = ['1. Detect', '2. Process', '3. Alert', '4. Safe'];
        steps.forEach((s, sIdx) => {
          const sx = x + 32 + sIdx * 148;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(sx, 275, 136, 48);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx, 275, 136, 48);
          ctx.fillStyle = '#86efac';
          ctx.font = '600 20px "IBM Plex Mono", monospace';
          ctx.fillText(s, sx + 12, 306);
        });
      }
    });

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 7. Technical Wiring Diagram Panel
  const wiringDiagramBoard = (() => {
    const [canvas, ctx] = makeCanvas(1024, 512);
    ctx.fillStyle = '#0f141c';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 1012, 500);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 30px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TECHNICAL WIRING DIAGRAM', 512, 46);

    const drawUnit = (
      x: number,
      title: string,
      pins: Array<{ label: string; pin: string; color: string }>,
    ) => {
      ctx.fillStyle = '#161d29';
      ctx.fillRect(x, 72, 464, 412);
      ctx.strokeStyle = '#293548';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 72, 464, 412);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 24px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 24, 110);

      // Arduino box schematic
      ctx.fillStyle = '#0b5c7a';
      ctx.fillRect(x + 280, 140, 154, 300);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 280, 140, 154, 300);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ARDUINO', x + 357, 275);
      ctx.fillText('UNO', x + 357, 305);

      pins.forEach((p, idx) => {
        const y = 165 + idx * 72;
        // Component label box
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 22, y - 24, 152, 46);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 22, y - 24, 152, 46);

        ctx.fillStyle = '#f1f5f9';
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(p.label, x + 32, y + 6);

        // Colored wire trace
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x + 174, y);
        ctx.lineTo(x + 280, y);
        ctx.stroke();

        // Pin label on Arduino side
        ctx.fillStyle = '#fde047';
        ctx.font = '700 18px "IBM Plex Mono", monospace';
        ctx.fillText(p.pin, x + 292, y + 6);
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

  // 8. Map-Style Project Display (Concept Navigation Display Mockup)
  const mapDisplayScreen = (() => {
    const [canvas, ctx] = makeCanvas(1024, 512);
    ctx.fillStyle = '#090e17';
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle map grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Header
    ctx.fillStyle = '#111a28';
    ctx.fillRect(0, 0, 1024, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 24px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MOUNTAIN GUARD · CONCEPT MAP DISPLAY', 28, 42);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('VISUAL PROTOTYPE CONCEPT', 996, 42);

    // Simplified hairpin road SVG-like path
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 54;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(120, 420);
    ctx.quadraticCurveTo(220, 230, 460, 140);
    ctx.quadraticCurveTo(512, 118, 564, 140);
    ctx.quadraticCurveTo(804, 230, 904, 420);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 14]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Road A & Road B labels
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 26px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROAD A', 180, 340);
    ctx.fillText('ROAD B', 844, 340);

    // Blue car icon (Road A)
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(210, 260, 48, 28);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(222, 265, 24, 18);

    // Red car icon (Road B)
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(766, 260, 48, 28);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(778, 265, 24, 18);

    // Sharp turn warning triangle at apex
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(512, 76);
    ctx.lineTo(548, 136);
    ctx.lineTo(476, 136);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#090e17';
    ctx.font = '700 28px "Outfit", sans-serif';
    ctx.fillText('!', 512, 128);

    // Speed limit indicator & AQI indicator widgets
    ctx.fillStyle = '#111a28';
    ctx.fillRect(28, 88, 170, 96);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(82, 136, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillText('20', 82, 144);
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KM/H', 148, 142);

    ctx.fillStyle = '#111a28';
    ctx.fillRect(806, 88, 190, 96);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.strokeRect(806, 88, 190, 96);
    ctx.fillStyle = '#86efac';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AQI · 38', 826, 126);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Mountain Air · Good', 826, 158);

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  // 9. Control Unit Boards (Road A & Road B Display Area labels)
  const makeControlUnitBoard = (unitLabel: string, pinText: string) => {
    const [canvas, ctx] = makeCanvas(1024, 512);
    ctx.fillStyle = '#151b24';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 496);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(unitLabel, 36, 58);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(pinText, 988, 58);

    // Component mounting silkscreen labels along bottom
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

  // 10. Indian Mountain-Road Warning Signs
  const signHairpin = (() => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(128, 22);
    ctx.lineTo(234, 222);
    ctx.lineTo(22, 222);
    ctx.closePath();
    ctx.stroke();

    // Hairpin bend arrow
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
    // Arrowhead
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(160, 202);
    ctx.lineTo(140, 174);
    ctx.lineTo(180, 174);
    ctx.closePath();
    ctx.fill();

    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const signBlindTurn = (() => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.fillStyle = '#111827';
    ctx.font = '700 36px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BLIND', 128, 92);
    ctx.fillText('TURN', 128, 138);
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SLOW DOWN', 128, 194);
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const signSpeedLimit = (() => {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#f8fafc';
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
    return track(finalizeColorTexture(canvas, maxAnisotropy));
  })();

  const signSafety = (() => {
    const [canvas, ctx] = makeCanvas(384, 256);
    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(0, 0, 384, 256);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 364, 236);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MOUNTAIN ROAD', 192, 82);
    ctx.fillText('SAFETY ZONE', 192, 124);
    ctx.fillStyle = '#fde047';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('WATCH FOR SIGNALS', 192, 188);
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
    terrainDetail,
    arduinoPcb,
    hcsr04Pcb,
    frontTitlePlaque,
    infoPanelsBoard,
    wiringDiagramBoard,
    mapDisplayScreen,
    controlUnitBoardA,
    controlUnitBoardB,
    signHairpin,
    signBlindTurn,
    signSpeedLimit,
    signSafety,
    signDetectionSystem,
    signVehicleDetected,
    disposeAll: () => {
      for (const tex of textures) tex.dispose();
    },
  };
}
