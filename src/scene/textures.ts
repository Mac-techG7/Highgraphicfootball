// 100% procedural CanvasTexture generators — zero external file dependencies.
import * as THREE from 'three';
import { KitDef, SimConstants } from '../sim/contracts';

export function createPitchTextures(maxAniso: number, isWet: boolean): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  // Pitch texture covers full field + runoff apron
  const padX = 8;
  const padZ = 8;
  const totalW = SimConstants.PitchWidth + padX * 2; // 84 m
  const totalL = SimConstants.PitchLength + padZ * 2; // 121 m

  const W = 1536;
  const H = 2048;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (x: number) => ((x + totalW * 0.5) / totalW) * W;
  const toV = (z: number) => ((z + totalL * 0.5) / totalL) * H;
  const scaleX = W / totalW;
  const scaleZ = H / totalL;

  // Darker green surround turf
  ctx.fillStyle = isWet ? '#1f4421' : '#295727';
  ctx.fillRect(0, 0, W, H);

  // Subtle alternating mowed grass stripes across pitch length
  const numStripes = 18;
  const stripeL = SimConstants.PitchLength / numStripes;
  for (let i = 0; i < numStripes; i++) {
    const z0 = -SimConstants.HalfPitchLength + i * stripeL;
    ctx.fillStyle =
      i % 2 === 0
        ? isWet ? '#265c29' : '#317030'
        : isWet ? '#1e4c21' : '#285e28';
    ctx.fillRect(
      toU(-SimConstants.HalfPitchWidth - 1.5),
      toV(z0),
      (SimConstants.PitchWidth + 3) * scaleX,
      stripeL * scaleZ + 1
    );
  }

  // Subtle cross-cut mow sheen
  const numCross = 10;
  const crossW = SimConstants.PitchWidth / numCross;
  for (let i = 0; i < numCross; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(
      toU(-SimConstants.HalfPitchWidth + i * crossW),
      toV(-SimConstants.HalfPitchLength),
      crossW * scaleX,
      SimConstants.PitchLength * scaleZ
    );
  }

  // Goal-mouth wear patches
  for (const sign of [-1, 1]) {
    const gx = toU(0);
    const gz = toV(sign * (SimConstants.HalfPitchLength - 2.2));
    const grad = ctx.createRadialGradient(gx, gz, 4, gx, gz, 6.2 * scaleX);
    grad.addColorStop(0, 'rgba(104, 88, 52, 0.30)');
    grad.addColorStop(1, 'rgba(104, 88, 52, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 8 * scaleX, gz - 8 * scaleZ, 16 * scaleX, 16 * scaleZ);
  }

  // Fine organic grass grain speckles
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 24000; i++) {
    const rx = rand() * W;
    const ry = rand() * H;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Crisp white FIFA pitch markings
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = Math.max(2.5, 0.14 * scaleX);
  ctx.lineJoin = 'miter';

  const hw = SimConstants.HalfPitchWidth;
  const hl = SimConstants.HalfPitchLength;

  // Outer pitch rectangle
  ctx.strokeRect(toU(-hw), toV(-hl), SimConstants.PitchWidth * scaleX, SimConstants.PitchLength * scaleZ);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(toU(-hw), toV(0));
  ctx.lineTo(toU(hw), toV(0));
  ctx.stroke();

  // Centre circle & spot
  ctx.beginPath();
  ctx.ellipse(toU(0), toV(0), SimConstants.CentreCircleRadius * scaleX, SimConstants.CentreCircleRadius * scaleZ, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(toU(0), toV(0), 0.25 * scaleX, 0.25 * scaleZ, 0, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, 6-yard boxes, penalty spots, penalty arcs
  for (const sign of [-1, 1]) {
    const goalLineZ = sign * hl;
    const penL = SimConstants.PenaltyAreaLength;
    const penHW = SimConstants.PenaltyAreaWidth * 0.5;
    const penZ0 = sign > 0 ? goalLineZ - penL : goalLineZ;
    ctx.strokeRect(toU(-penHW), toV(penZ0), SimConstants.PenaltyAreaWidth * scaleX, penL * scaleZ);

    const gL = SimConstants.GoalAreaLength;
    const gHW = SimConstants.GoalAreaWidth * 0.5;
    const gZ0 = sign > 0 ? goalLineZ - gL : goalLineZ;
    ctx.strokeRect(toU(-gHW), toV(gZ0), SimConstants.GoalAreaWidth * scaleX, gL * scaleZ);

    const spotZ = goalLineZ - sign * SimConstants.PenaltySpotDistance;
    ctx.beginPath();
    ctx.ellipse(toU(0), toV(spotZ), 0.22 * scaleX, 0.22 * scaleZ, 0, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arc (D)
    const arcAngle = Math.acos((penL - SimConstants.PenaltySpotDistance) / SimConstants.CentreCircleRadius);
    ctx.beginPath();
    const baseAngle = sign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    ctx.ellipse(
      toU(0),
      toV(spotZ),
      SimConstants.CentreCircleRadius * scaleX,
      SimConstants.CentreCircleRadius * scaleZ,
      0,
      baseAngle - arcAngle,
      baseAngle + arcAngle
    );
    ctx.stroke();
  }

  // Corner arcs
  const cr = 1.0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const startA =
        sx < 0 && sz < 0 ? 0 : sx > 0 && sz < 0 ? Math.PI * 0.5 : sx > 0 && sz > 0 ? Math.PI : Math.PI * 1.5;
      ctx.beginPath();
      ctx.ellipse(toU(sx * hw), toV(sz * hl), cr * scaleX, cr * scaleZ, 0, startA, startA + Math.PI * 0.5);
      ctx.stroke();
    }
  }

  // Technical area dashes on touchline
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.strokeRect(toU(-hw - 3.6), toV(-15), 2.4 * scaleX, 10 * scaleZ);
  ctx.strokeRect(toU(-hw - 3.6), toV(5), 2.4 * scaleX, 10 * scaleZ);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  // Roughness map (lower roughness in rain for slick wet sheen!)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = isWet ? '#626262' : '#d2d2d2';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < numStripes; i++) {
    rCtx.fillStyle = i % 2 === 0 ? (isWet ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.06)') : 'rgba(0,0,0,0.08)';
    rCtx.fillRect(0, (i / numStripes) * 512, 512, 512 / numStripes);
  }
  if (isWet) {
    for (let i = 0; i < 40; i++) {
      const px = rand() * 512;
      const py = rand() * 512;
      const pr = 18 + rand() * 36;
      const pGrad = rCtx.createRadialGradient(px, py, 2, px, py, pr);
      pGrad.addColorStop(0, 'rgba(35,35,35,0.75)');
      pGrad.addColorStop(1, 'rgba(35,35,35,0)');
      rCtx.fillStyle = pGrad;
      rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = maxAniso;

  // Subtle grass bump map
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const v = 90 + Math.floor(rand() * 75);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 12);

  return { map, roughnessMap, bumpMap };
}

export function createBallTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Pure match-ball white base
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, S, S);

  // Subtle hexagonal panel seam grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 3;
  const step = 64;
  for (let y = 0; y <= S; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }

  // Bold aerodynamic dark/emerald match-ball graphic panels (makes spin super visible!)
  const panels = [
    [96, 128], [256, 128], [416, 128],
    [176, 256], [336, 256], [16, 256], [496, 256],
    [96, 384], [256, 384], [416, 384],
  ];
  for (let i = 0; i < panels.length; i++) {
    const [cx, cy] = panels[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      const r = 34;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#10b981';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createJerseyTexture(kit: KitDef, isGk: boolean, maxAniso: number): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const primary = isGk ? kit.gkPrimary : kit.primary;
  const secondary = isGk ? kit.gkSecondary : kit.secondary;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, W, H);

  if (!isGk) {
    if (kit.pattern === 'stripes') {
      ctx.fillStyle = secondary;
      for (let x = 0; x < W; x += 48) {
        ctx.fillRect(x, 0, 20, H);
      }
    } else if (kit.pattern === 'sash') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.15);
      ctx.lineTo(W * 0.25, 0);
      ctx.lineTo(W, H * 0.85);
      ctx.lineTo(W * 0.75, H);
      ctx.closePath();
      ctx.fill();
    } else if (kit.pattern === 'halves') {
      ctx.fillStyle = secondary;
      ctx.fillRect(W * 0.5, 0, W * 0.5, H);
    }
  } else {
    ctx.fillStyle = secondary;
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
    ctx.fillRect(0, 0, W, H * 0.12);
  }

  // Subtle fabric collar trim
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, W, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createNumberTexture(num: number, color: string): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);
  ctx.font = 'bold 82px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeText(String(num), S / 2, S / 2 + 4);
  ctx.fillText(String(num), S / 2, S / 2 + 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAdBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const panels = [
    { bg: '#090f1a', fg: '#f8fafc', accent: '#10b981', text: 'HIGH GRAPHIC FOOTBALL' },
    { bg: '#10b981', fg: '#052e16', accent: '#ffffff', text: 'ARENA CHAMPIONSHIP' },
    { bg: '#0f172a', fg: '#f59e0b', accent: '#f8fafc', text: 'LIVE MATCHDAY' },
    { bg: '#1e293b', fg: '#f8fafc', accent: '#38bdf8', text: 'STADIUM SERIES' },
  ];

  const pw = W / panels.length;
  panels.forEach((p, idx) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(idx * pw, 0, pw, H);
    ctx.fillStyle = p.accent;
    ctx.fillRect(idx * pw, 0, pw, 8);
    ctx.fillRect(idx * pw, H - 8, pw, 8);
    ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.fg;
    ctx.fillText(p.text, idx * pw + pw * 0.5, H * 0.5);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createNetTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3;
  const step = 16;
  for (let i = 0; i <= S; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 5);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(canvas);
}
