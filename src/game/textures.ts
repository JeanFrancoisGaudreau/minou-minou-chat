import * as THREE from 'three';

export interface ProceduralTexturePack {
  woodFloorMap: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  kitchenTileMap: THREE.CanvasTexture;
  kitchenTileBump: THREE.CanvasTexture;
  rugMap: THREE.CanvasTexture;
  furnitureWoodMap: THREE.CanvasTexture;
  ceramicGlazeMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  spillPuddleMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeHardwoodFloor(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [cColor, ctx] = createCanvas(512, 512);
  const [cBump, bCtx] = createCanvas(512, 512);

  ctx.fillStyle = '#c89b6e';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;
  const tones = ['#c99c6b', '#bf905f', '#d2a879', '#b98856', '#cca072', '#c39463'];

  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 140 + (row % 3) * 45;
    const joints = [offset % 512, (offset + 256) % 512].sort((a, b) => a - b);
    const segments = [
      [0, joints[0]],
      [joints[0], joints[1]],
      [joints[1], 512],
    ];

    segments.forEach(([x0, x1], idx) => {
      const tone = tones[(row * 3 + idx) % tones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x0, y, x1 - x0, plankH);

      // Subtle wood grain lines
      for (let g = 0; g < 14; g++) {
        const gy = y + 3 + ((g * 4.4 + idx * 3) % (plankH - 6));
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(92, 58, 28, 0.14)' : 'rgba(255, 232, 200, 0.12)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.bezierCurveTo(
          x0 + (x1 - x0) * 0.33,
          gy + Math.sin(row + g) * 2.5,
          x0 + (x1 - x0) * 0.66,
          gy - Math.cos(row + g) * 2.5,
          x1,
          gy,
        );
        ctx.stroke();

        bCtx.strokeStyle = g % 2 === 0 ? 'rgba(70, 70, 70, 0.25)' : 'rgba(200, 200, 200, 0.2)';
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(x0, gy);
        bCtx.lineTo(x1, gy);
        bCtx.stroke();
      }
    });

    // Horizontal seam
    ctx.fillStyle = 'rgba(66, 40, 18, 0.45)';
    ctx.fillRect(0, y, 512, 2);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y, 512, 2);

    // Vertical joints
    joints.forEach((jx) => {
      ctx.fillStyle = 'rgba(66, 40, 18, 0.45)';
      ctx.fillRect(jx, y, 2, plankH);
      bCtx.fillStyle = '#242424';
      bCtx.fillRect(jx, y, 2, plankH);
    });
  }

  return {
    map: finalizeTexture(cColor, true, anisotropy, 6, 5),
    bump: finalizeTexture(cBump, false, anisotropy, 6, 5),
  };
}

function makeKitchenTiles(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [cColor, ctx] = createCanvas(256, 256);
  const [cBump, bCtx] = createCanvas(256, 256);

  const tiles = 4;
  const size = 256 / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const isWarm = (x + y) % 2 === 0;
      ctx.fillStyle = isWarm ? '#ece4d7' : '#d5c7b4';
      ctx.fillRect(x * size, y * size, size, size);

      // Subtle ceramic speckle
      ctx.fillStyle = isWarm ? 'rgba(180,162,138,0.16)' : 'rgba(255,250,240,0.14)';
      ctx.fillRect(x * size + 4, y * size + 4, size - 8, size - 8);

      bCtx.fillStyle = '#dcdcdc';
      bCtx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);
    }
  }

  // Grout lines
  ctx.strokeStyle = '#9c8f7d';
  ctx.lineWidth = 3;
  bCtx.strokeStyle = '#252525';
  bCtx.lineWidth = 4;
  for (let i = 0; i <= tiles; i++) {
    const p = i * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, 256);
    bCtx.moveTo(0, p);
    bCtx.lineTo(256, p);
    bCtx.stroke();
  }

  return {
    map: finalizeTexture(cColor, true, anisotropy, 4, 4),
    bump: finalizeTexture(cBump, false, anisotropy, 4, 4),
  };
}

function makeWovenRug(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#efe5d3';
  ctx.fillRect(0, 0, 512, 512);

  // Outer woven border
  ctx.strokeStyle = '#c96b43';
  ctx.lineWidth = 22;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = '#3b655c';
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, 416, 416);

  // Mid-century geometric diamond pattern
  ctx.strokeStyle = '#b45a35';
  ctx.lineWidth = 5;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = 104 + col * 100;
      const cy = 104 + row * 100;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 32);
      ctx.lineTo(cx + 32, cy);
      ctx.lineTo(cx, cy + 32);
      ctx.lineTo(cx - 32, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = (row + col) % 2 === 0 ? '#3b655c' : '#d69946';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine woven fiber texture
  ctx.fillStyle = 'rgba(72, 52, 34, 0.06)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  return finalizeTexture(canvas, true, anisotropy, 1, 1);
}

function makeFurnitureWood(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#8b5a34';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(48, 26, 10, 0.22)' : 'rgba(195, 145, 96, 0.16)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 5, 170, y - Math.cos(i) * 5, 256, y);
    ctx.stroke();
  }
  return finalizeTexture(canvas, true, anisotropy, 1, 1);
}

function makeCeramicGlaze(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#f6f2ea';
  ctx.fillRect(0, 0, 256, 256);

  // Decorative cobalt bands & botanical diamond motifs
  ctx.fillStyle = '#29578c';
  ctx.fillRect(0, 32, 256, 12);
  ctx.fillRect(0, 206, 256, 14);

  ctx.strokeStyle = '#29578c';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const cx = 16 + i * 32;
    ctx.beginPath();
    ctx.arc(cx, 125, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#3c77b8';
    ctx.beginPath();
    ctx.arc(cx, 125, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, true, anisotropy, 1, 1);
}

function makePlasterBump(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 450; i++) {
    const x = (i * 37) % 128;
    const y = (i * 73) % 128;
    const shade = 112 + ((i * 19) % 32);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, 3, 2);
  }
  return finalizeTexture(canvas, false, anisotropy, 4, 2);
}

function makeContactShadow(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 14, 10, 0.58)');
  grad.addColorStop(0.55, 'rgba(20, 14, 10, 0.28)');
  grad.addColorStop(1, 'rgba(20, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeSpillPuddle(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#ffffff';

  // Organic central splash + satellite droplets
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r =
      74 +
      Math.sin(a * 3) * 14 +
      Math.cos(a * 5 + 0.8) * 11 +
      Math.sin(a * 7 + 2.1) * 7;
    const px = 128 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const drops = [
    [40, 56, 12],
    [214, 72, 10],
    [206, 202, 14],
    [54, 206, 9],
    [134, 24, 7],
    [232, 138, 8],
  ];
  for (const [dx, dy, dr] of drops) {
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const wood = makeHardwoodFloor(maxAniso);
  const tiles = makeKitchenTiles(maxAniso);
  const rugMap = makeWovenRug(maxAniso);
  const furnitureWoodMap = makeFurnitureWood(maxAniso);
  const ceramicGlazeMap = makeCeramicGlaze(maxAniso);
  const plasterBump = makePlasterBump(maxAniso);
  const contactShadowMap = makeContactShadow(maxAniso);
  const spillPuddleMap = makeSpillPuddle(maxAniso);

  const allTextures = [
    wood.map,
    wood.bump,
    tiles.map,
    tiles.bump,
    rugMap,
    furnitureWoodMap,
    ceramicGlazeMap,
    plasterBump,
    contactShadowMap,
    spillPuddleMap,
  ];

  return {
    woodFloorMap: wood.map,
    woodFloorBump: wood.bump,
    kitchenTileMap: tiles.map,
    kitchenTileBump: tiles.bump,
    rugMap,
    furnitureWoodMap,
    ceramicGlazeMap,
    plasterBump,
    contactShadowMap,
    spillPuddleMap,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
