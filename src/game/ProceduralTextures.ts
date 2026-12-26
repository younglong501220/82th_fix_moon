import * as THREE from 'three';
import type { EraType } from './types';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * 程式化 PBR 貼圖快取管理器（100% 原生 Canvas 生成，零外部資源依賴）
 */
export class ProceduralTextures {
  private cache = new Map<string, THREE.CanvasTexture>();

  private getOrCreate(key: string, builder: () => THREE.CanvasTexture): THREE.CanvasTexture {
    const existing = this.cache.get(key);
    if (existing) return existing;
    const created = builder();
    this.cache.set(key, created);
    return created;
  }

  getMoonAlbedo(): THREE.CanvasTexture {
    return this.getOrCreate('moon_albedo', () => {
      const [c, ctx] = makeCanvas(512, 256);
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#dde4ec');
      grad.addColorStop(0.5, '#f2eee3');
      grad.addColorStop(1, '#d3dce6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      // Lunar maria (dark basalt plains)
      const maria = [
        [130, 100, 62, 42, 0.22],
        [205, 86, 54, 38, 0.25],
        [295, 118, 70, 44, 0.19],
        [372, 138, 56, 36, 0.23],
        [170, 152, 42, 30, 0.18],
        [260, 168, 48, 28, 0.16],
      ];
      for (const [x, y, rx, ry, a] of maria) {
        const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
        g.addColorStop(0, `rgba(92, 104, 118, ${a})`);
        g.addColorStop(0.7, `rgba(116, 126, 138, ${a * 0.65})`);
        g.addColorStop(1, 'rgba(130, 140, 152, 0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle craters
      for (let i = 0; i < 65; i++) {
        const cx = hash2D(i, 1.3) * 512;
        const cy = 22 + hash2D(i, 4.7) * 212;
        const r = 3 + hash2D(i, 8.9) * 14;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 + hash2D(i, 2.2) * 0.14})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(96, 106, 118, ${0.09 + hash2D(i, 6.1) * 0.1})`;
        ctx.beginPath();
        ctx.arc(cx + 1.1, cy + 1.1, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      return configureTexture(c, 1, 1, true);
    });
  }

  getRadialGlow(hex = '#b9d8fa'): THREE.CanvasTexture {
    return this.getOrCreate(`glow_${hex}`, () => {
      const [c, ctx] = makeCanvas(256, 256);
      const col = new THREE.Color(hex);
      const r = Math.round(col.r * 255);
      const g = Math.round(col.g * 255);
      const b = Math.round(col.b * 255);
      const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.55)`);
      grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.24)`);
      grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.06)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      const tex = configureTexture(c, 1, 1, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getCloudTexture(): THREE.CanvasTexture {
    return this.getOrCreate('clouds', () => {
      const [c, ctx] = makeCanvas(512, 256);
      ctx.clearRect(0, 0, 512, 256);
      for (let i = 0; i < 48; i++) {
        const x = hash2D(i, 3.1) * 512;
        const y = 30 + hash2D(i, 7.9) * 196;
        const rx = 45 + hash2D(i, 2.5) * 90;
        const ry = 10 + hash2D(i, 9.2) * 20;
        const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
        g.addColorStop(0, 'rgba(218, 232, 248, 0.16)');
        g.addColorStop(0.55, 'rgba(182, 204, 224, 0.07)');
        g.addColorStop(1, 'rgba(160, 180, 205, 0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return configureTexture(c, 2, 1, true);
    });
  }

  getFaceTexture(variant: string): THREE.CanvasTexture {
    return this.getOrCreate(`face_${variant}`, () => {
      const [c, ctx] = makeCanvas(512, 512);
      const isPale = variant === 'man';
      const isElder = variant === 'oldlady' || variant === 'shengui' || variant === 'yanyuezi';
      const isWoman = variant === 'yanniang' || variant === 'oldlady';

      const base = isPale ? '#ebe7e2' : isElder ? '#dfb99c' : '#ecc9ad';
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 512, 512);

      // Gentle forehead / jaw contour shading for lifelike facial volume
      const topShade = ctx.createLinearGradient(0, 0, 0, 512);
      topShade.addColorStop(0, 'rgba(65, 42, 32, 0.2)');
      topShade.addColorStop(0.28, 'rgba(0,0,0,0)');
      topShade.addColorStop(0.75, 'rgba(0,0,0,0)');
      topShade.addColorStop(1, 'rgba(84, 52, 40, 0.2)');
      ctx.fillStyle = topShade;
      ctx.fillRect(0, 0, 512, 512);

      // Side temple rounding shadow
      const sideL = ctx.createLinearGradient(0, 0, 150, 0);
      sideL.addColorStop(0, 'rgba(72, 44, 34, 0.22)');
      sideL.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sideL;
      ctx.fillRect(0, 0, 150, 512);
      const sideR = ctx.createLinearGradient(512, 0, 362, 0);
      sideR.addColorStop(0, 'rgba(72, 44, 34, 0.22)');
      sideR.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sideR;
      ctx.fillRect(362, 0, 150, 512);

      // Warm cheek blush & subtle nose tip warmth
      const blushColor = isPale
        ? 'rgba(198,195,212,0.18)'
        : isWoman
          ? 'rgba(218,118,108,0.34)'
          : 'rgba(206,120,102,0.26)';
      for (const [cx, cy, rad] of [
        [176, 304, 58],
        [336, 304, 58],
        [256, 294, 34],
      ]) {
        const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
        bg.addColorStop(0, blushColor);
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft eye-socket shading & subtle double-eyelid crease
      for (const ex of [186, 326]) {
        const sg = ctx.createRadialGradient(ex, 232, 8, ex, 232, 48);
        sg.addColorStop(0, 'rgba(104, 66, 52, 0.26)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(ex, 232, 48, 0, Math.PI * 2);
        ctx.fill();

        // Double-eyelid fold line
        ctx.strokeStyle = 'rgba(102, 62, 48, 0.45)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(ex - 30, 214);
        ctx.quadraticCurveTo(ex, 198, ex + 30, 216);
        ctx.stroke();
      }

      // Crisp high-contrast eyes (sclera + colored iris + pupil + dual catchlights + lashes)
      const irisCol =
        variant === 'man'
          ? '#262b38'
          : variant === 'yanniang'
            ? '#332522'
            : variant === 'shengui'
              ? '#2f241f'
              : '#241a16';

      for (const [idx, ex] of [186, 326].entries()) {
        const dir = idx === 0 ? -1 : 1;
        // Bright sclera so eyes pop clearly even at night
        ctx.fillStyle = '#faf6f0';
        ctx.beginPath();
        ctx.moveTo(ex - 30, 236);
        ctx.quadraticCurveTo(ex, 210, ex + 30, 236);
        ctx.quadraticCurveTo(ex, 258, ex - 30, 236);
        ctx.fill();

        // Outer iris ring
        ctx.fillStyle = irisCol;
        ctx.beginPath();
        ctx.arc(ex, 236, 14.5, 0, Math.PI * 2);
        ctx.fill();

        // Inner warm iris gleam
        ctx.fillStyle = isPale ? '#4a5568' : '#4a3326';
        ctx.beginPath();
        ctx.arc(ex, 238, 10.5, 0, Math.PI);
        ctx.fill();

        // Pupil
        ctx.fillStyle = '#070709';
        ctx.beginPath();
        ctx.arc(ex, 236, 7.2, 0, Math.PI * 2);
        ctx.fill();

        // Primary & secondary catchlight dots
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(ex - 5, 230, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.arc(ex + 5, 241, 2.0, 0, Math.PI * 2);
        ctx.fill();

        // Bold upper lash line with subtle wing
        ctx.strokeStyle = '#141114';
        ctx.lineWidth = isWoman ? 6.2 : 5.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 32, 236 + (dir === 1 ? 1 : -1));
        ctx.quadraticCurveTo(ex, 209, ex + 32, 236 + (dir === -1 ? 1 : -1));
        ctx.stroke();

        // Subtle lower rim line
        ctx.strokeStyle = 'rgba(84, 54, 44, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ex - 22, 244);
        ctx.quadraticCurveTo(ex, 255, ex + 22, 244);
        ctx.stroke();
      }

      // Sculpted nose bridge highlight, side shadows & nostrils
      const noseGrad = ctx.createLinearGradient(236, 252, 276, 252);
      noseGrad.addColorStop(0, 'rgba(122, 78, 56, 0.25)');
      noseGrad.addColorStop(0.5, 'rgba(255, 244, 230, 0.24)');
      noseGrad.addColorStop(1, 'rgba(122, 78, 56, 0.25)');
      ctx.fillStyle = noseGrad;
      ctx.fillRect(236, 244, 40, 56);

      ctx.fillStyle = 'rgba(104, 62, 46, 0.48)';
      ctx.beginPath();
      ctx.ellipse(240, 298, 7.5, 4.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(272, 298, 7.5, 4.6, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Subtle philtrum groove between nose & upper lip
      ctx.strokeStyle = 'rgba(116, 72, 56, 0.25)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(250, 308);
      ctx.lineTo(248, 326);
      ctx.moveTo(262, 308);
      ctx.lineTo(264, 326);
      ctx.stroke();

      // Soft skin shadow beneath lips (articulated 3D mouth renders on top)
      ctx.fillStyle = 'rgba(112, 66, 54, 0.22)';
      ctx.beginPath();
      ctx.ellipse(256, 366, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Elder smile lines & forehead lines for oldlady / shengui / yanyuezi
      if (isElder) {
        ctx.strokeStyle = 'rgba(106, 72, 54, 0.28)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(202, 152);
        ctx.quadraticCurveTo(256, 145, 310, 152);
        ctx.moveTo(212, 168);
        ctx.quadraticCurveTo(256, 162, 300, 168);
        // Gentle crow's feet near outer eyes
        ctx.moveTo(148, 234);
        ctx.lineTo(135, 229);
        ctx.moveTo(148, 240);
        ctx.lineTo(136, 245);
        ctx.moveTo(364, 234);
        ctx.lineTo(377, 229);
        ctx.moveTo(364, 240);
        ctx.lineTo(376, 245);
        ctx.stroke();
      }

      // Youthful subtle freckle/warmth touch for Aque & Yan Niang
      if (variant === 'yanniang') {
        ctx.fillStyle = 'rgba(196, 86, 86, 0.45)';
        ctx.beginPath();
        ctx.arc(256, 178, 5, 0, Math.PI * 2); // tiny classic Tang huadian dot
        ctx.fill();
      }

      // Gentle skin texture grain
      for (let i = 0; i < 650; i++) {
        const px = hash2D(i, 1.9) * 512;
        const py = hash2D(i, 8.3) * 512;
        ctx.fillStyle = hash2D(i, 5.5) > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(90,56,42,0.025)';
        ctx.fillRect(px, py, 2.5, 2.5);
      }

      const tex = configureTexture(c, 1, 1, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getFabricTexture(baseHex: number, stripeTint = '#ffffff', weaveAlpha = 0.08): THREE.CanvasTexture {
    return this.getOrCreate(`fab_${baseHex.toString(16)}_${stripeTint}`, () => {
      const [c, ctx] = makeCanvas(256, 256);
      const col = new THREE.Color(baseHex);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(0, 0, 256, 256);

      // Subtle vertical silk/linen folds
      for (let x = 0; x < 256; x += 24) {
        const fg = ctx.createLinearGradient(x, 0, x + 24, 0);
        fg.addColorStop(0, 'rgba(0,0,0,0.08)');
        fg.addColorStop(0.5, 'rgba(255,255,255,0.05)');
        fg.addColorStop(1, 'rgba(0,0,0,0.08)');
        ctx.fillStyle = fg;
        ctx.fillRect(x, 0, 24, 256);
      }

      // Cross-weave warp & weft threads
      ctx.fillStyle = stripeTint;
      ctx.globalAlpha = weaveAlpha;
      for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 256);
      for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 1);
      ctx.globalAlpha = 1;

      // Subtle bottom edge vignette
      const bg = ctx.createLinearGradient(0, 180, 0, 256);
      bg.addColorStop(0, 'rgba(0,0,0,0)');
      bg.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 180, 256, 76);

      return configureTexture(c, 2, 1, true);
    });
  }

  getHairTexture(hex = 0x17181c): THREE.CanvasTexture {
    return this.getOrCreate(`hair_${hex.toString(16)}`, () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = `#${new THREE.Color(hex).getHexString()}`;
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 2) {
        const bright = hash2D(x, 4.1) > 0.65;
        ctx.fillStyle = bright ? 'rgba(195,205,220,0.12)' : 'rgba(0,0,0,0.18)';
        ctx.fillRect(x, 0, 1.5, 256);
      }
      return configureTexture(c, 2, 1, true);
    });
  }

  getGroundAlbedo(era: EraType | 'prologue'): THREE.CanvasTexture {
    return this.getOrCreate(`ground_${era}`, () => {
      const [c, ctx] = makeCanvas(512, 512);
      if (era === '唐代' || era === 'prologue') {
        ctx.fillStyle = '#182621';
        ctx.fillRect(0, 0, 512, 512);
        // Mossy patches & packed earth
        for (let i = 0; i < 120; i++) {
          const x = hash2D(i, 2.3) * 512;
          const y = hash2D(i, 9.7) * 512;
          const r = 12 + hash2D(i, 4.4) * 34;
          const g = ctx.createRadialGradient(x, y, 2, x, y, r);
          const mossy = hash2D(i, 6.2) > 0.45;
          g.addColorStop(0, mossy ? 'rgba(42, 68, 49, 0.38)' : 'rgba(48, 39, 31, 0.36)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle scattered stone chips & pine needles
        for (let i = 0; i < 420; i++) {
          const x = hash2D(i, 1.1) * 512;
          const y = hash2D(i, 3.9) * 512;
          ctx.fillStyle = hash2D(i, 5.1) > 0.5 ? 'rgba(130, 145, 128, 0.14)' : 'rgba(72, 60, 44, 0.22)';
          ctx.fillRect(x, y, 3, 2);
        }
      } else if (era === '清代') {
        // Flagstone courtyard
        ctx.fillStyle = '#16212c';
        ctx.fillRect(0, 0, 512, 512);
        const step = 64;
        for (let y = 0; y < 512; y += step) {
          const offset = (y / step) % 2 === 0 ? 0 : 32;
          for (let x = -32; x < 512; x += step) {
            const shade = Math.round(hash2D(x, y) * 18);
            ctx.fillStyle = `rgb(${28 + shade}, ${40 + shade}, ${54 + shade})`;
            ctx.fillRect(x + offset + 2, y + 2, step - 4, step - 4);
            ctx.strokeStyle = 'rgba(12, 18, 24, 0.75)';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + offset + 1, y + 1, step - 2, step - 2);
          }
        }
      } else if (era === '現代') {
        // Damp twilight asphalt
        ctx.fillStyle = '#1b1a24';
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 1600; i++) {
          const x = hash2D(i, 1.7) * 512;
          const y = hash2D(i, 6.8) * 512;
          const v = 22 + Math.round(hash2D(i, 9.1) * 28);
          ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 12}, 0.45)`;
          ctx.fillRect(x, y, 2.5, 2.5);
        }
        // Subtle neon reflection damp patches
        for (let i = 0; i < 18; i++) {
          const x = hash2D(i, 4.2) * 512;
          const y = hash2D(i, 8.1) * 512;
          const r = 30 + hash2D(i, 2.9) * 55;
          const g = ctx.createRadialGradient(x, y, 4, x, y, r);
          g.addColorStop(0, 'rgba(65, 58, 92, 0.25)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // 世界 / 結局：風紋砂岩地面
        const isEnd = era === '結局';
        ctx.fillStyle = isEnd ? '#301d14' : '#35291a';
        ctx.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 8) {
          ctx.strokeStyle = isEnd ? 'rgba(92, 56, 38, 0.22)' : 'rgba(112, 88, 56, 0.24)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let x = 0; x <= 512; x += 32) {
            const wy = y + Math.sin(x * 0.025 + y * 0.04) * 5;
            if (x === 0) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }
        for (let i = 0; i < 650; i++) {
          const x = hash2D(i, 3.3) * 512;
          const y = hash2D(i, 7.2) * 512;
          ctx.fillStyle = 'rgba(180, 148, 108, 0.14)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
      return configureTexture(c, 12, 12, true);
    });
  }

  getBarkTexture(): THREE.CanvasTexture {
    return this.getOrCreate('bark', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#3b2c22';
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 6) {
        const w = 2 + hash2D(x, 2.1) * 4;
        ctx.fillStyle = hash2D(x, 5.4) > 0.5 ? '#261b14' : '#4e3a2c';
        ctx.fillRect(x, 0, w, 256);
      }
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = 'rgba(20, 14, 10, 0.35)';
        ctx.fillRect(hash2D(i, 1.2) * 256, hash2D(i, 6.7) * 256, 3, 18 + hash2D(i, 3.9) * 24);
      }
      return configureTexture(c, 2, 2, true);
    });
  }

  getRoofTileTexture(): THREE.CanvasTexture {
    return this.getOrCreate('roof_tile', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#1f252a';
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        const g = ctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, '#121619');
        g.addColorStop(0.45, '#343e46');
        g.addColorStop(1, '#15191d');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 16, 256);
      }
      for (let y = 0; y < 256; y += 22) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, y, 256, 2);
      }
      return configureTexture(c, 3, 2, true);
    });
  }

  getWoodTexture(): THREE.CanvasTexture {
    return this.getOrCreate('wood', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#4c3828';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 4) {
        const shade = Math.round(hash2D(y, 3.7) * 16);
        ctx.fillStyle = `rgb(${70 + shade}, ${50 + shade}, ${35 + shade})`;
        ctx.fillRect(0, y, 256, 3);
      }
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = 'rgba(18, 12, 8, 0.45)';
        ctx.fillRect(0, y, 256, 1.8);
      }
      return configureTexture(c, 2, 1, true);
    });
  }

  getRockTexture(): THREE.CanvasTexture {
    return this.getOrCreate('rock', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#43403c';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 10) {
        const shade = Math.round(hash2D(y, 8.2) * 28);
        ctx.fillStyle = `rgba(${56 + shade}, ${52 + shade}, ${48 + shade}, 0.55)`;
        ctx.fillRect(0, y, 256, 8);
      }
      for (let i = 0; i < 600; i++) {
        const x = hash2D(i, 4.1) * 256;
        const y = hash2D(i, 9.3) * 256;
        ctx.fillStyle = hash2D(i, 2.7) > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, y, 4, 3);
      }
      return configureTexture(c, 2, 2, true);
    });
  }

  getWaterBumpTexture(): THREE.CanvasTexture {
    return this.getOrCreate('water_bump', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 95; i++) {
        const y = hash2D(i, 3.2) * 256;
        const x = hash2D(i, 7.8) * 256;
        const rx = 18 + hash2D(i, 1.4) * 44;
        const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
        g.addColorStop(0, 'rgba(215,215,215,0.28)');
        g.addColorStop(1, 'rgba(128,128,128,0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, 0.22);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return configureTexture(c, 6, 4, false);
    });
  }

  getBuildingFacadeTexture(): THREE.CanvasTexture {
    return this.getOrCreate('facade', () => {
      const [c, ctx] = makeCanvas(256, 512);
      ctx.fillStyle = '#181426';
      ctx.fillRect(0, 0, 256, 512);
      for (let row = 0; row < 18; row++) {
        for (let col = 0; col < 6; col++) {
          const lit = hash2D(col, row * 1.7) > 0.56;
          if (lit) {
            const warm = hash2D(col * 2.1, row) > 0.35;
            ctx.fillStyle = warm ? '#ffd894' : '#9ed4f5';
          } else {
            ctx.fillStyle = '#241e38';
          }
          ctx.fillRect(14 + col * 39, 14 + row * 27, 24, 15);
        }
      }
      return configureTexture(c, 1, 1, true);
    });
  }

  getLatticeWindowTexture(): THREE.CanvasTexture {
    return this.getOrCreate('lattice_win', () => {
      const [c, ctx] = makeCanvas(256, 256);
      const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 150);
      grad.addColorStop(0, '#ffe8b8');
      grad.addColorStop(0.65, '#f2b866');
      grad.addColorStop(1, '#c9883b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = '#332215';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 246, 246);
      ctx.lineWidth = 5;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 64, 0);
        ctx.lineTo(i * 64, 256);
        ctx.moveTo(0, i * 64);
        ctx.lineTo(256, i * 64);
        ctx.stroke();
      }
      const tex = configureTexture(c, 1, 1, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getEarthTexture(): THREE.CanvasTexture {
    return this.getOrCreate('earth', () => {
      const [c, ctx] = makeCanvas(512, 256);
      const og = ctx.createLinearGradient(0, 0, 0, 256);
      og.addColorStop(0, '#1e4260');
      og.addColorStop(0.5, '#0e3252');
      og.addColorStop(1, '#1a3c58');
      ctx.fillStyle = og;
      ctx.fillRect(0, 0, 512, 256);

      // Stylized realistic continents silhouettes
      const blobs = [
        [120, 88, 52, 34, '#2d5940'],
        [152, 162, 26, 42, '#346346'],
        [278, 76, 68, 30, '#3a6648'],
        [264, 134, 34, 42, '#5a613d'],
        [365, 92, 66, 36, '#386342'],
        [418, 174, 28, 18, '#665a3c'],
      ] as const;
      for (const [x, y, rx, ry, col] of blobs) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Soft swirling cloud wisps
      for (let i = 0; i < 36; i++) {
        const x = hash2D(i, 2.9) * 512;
        const y = 18 + hash2D(i, 5.4) * 220;
        const r = 18 + hash2D(i, 8.2) * 32;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(240, 246, 255, 0.32)');
        g.addColorStop(1, 'rgba(240, 246, 255, 0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1.8, 0.45);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Polar ice caps
      ctx.fillStyle = 'rgba(228, 238, 246, 0.65)';
      ctx.fillRect(0, 0, 512, 16);
      ctx.fillRect(0, 240, 512, 16);

      return configureTexture(c, 1, 1, true);
    });
  }

  getAnimalFurTexture(baseHex: string, tipHex: string, spotHex = '#2c343d'): THREE.CanvasTexture {
    return this.getOrCreate(`fur_${baseHex}_${tipHex}_${spotHex}`, () => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 512, 512);

      // Soft natural mottled coat markings (civet / mountain cat pattern)
      for (let i = 0; i < 28; i++) {
        const x = hash2D(i, 1.7) * 512;
        const y = hash2D(i, 6.3) * 512;
        const rx = 24 + hash2D(i, 3.1) * 44;
        const ry = 10 + hash2D(i, 9.4) * 18;
        const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
        g.addColorStop(0, `${spotHex}48`);
        g.addColorStop(1, `${spotHex}00`);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Layered fine directional hair strands for tactile realistic fur depth
      ctx.lineCap = 'round';
      for (let i = 0; i < 3600; i++) {
        const x = hash2D(i, 2.3) * 512;
        const y = hash2D(i, 5.7) * 512;
        const len = 10 + hash2D(i, 8.1) * 18;
        const drift = (hash2D(i, 4.9) - 0.5) * 6;
        const useTip = hash2D(i, 7.2) > 0.42;
        ctx.strokeStyle = useTip ? tipHex : spotHex;
        ctx.globalAlpha = useTip ? 0.24 + hash2D(i, 1.1) * 0.22 : 0.16 + hash2D(i, 3.8) * 0.18;
        ctx.lineWidth = 0.9 + hash2D(i, 9.2) * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + drift, y + len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return configureTexture(c, 1, 1, true);
    });
  }

  getCatEyeTexture(): THREE.CanvasTexture {
    return this.getOrCreate('cat_eye_amber', () => {
      const [c, ctx] = makeCanvas(256, 256);
      // Warm moonlit amber-gold radial iris
      const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 118);
      grad.addColorStop(0, '#f9e39b');
      grad.addColorStop(0.45, '#d9a44a');
      grad.addColorStop(0.82, '#8b5b22');
      grad.addColorStop(1, '#1a1410');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Fine radiating iris fibers
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,200,0.22)' : 'rgba(65,38,10,0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
        ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
        ctx.stroke();
      }

      // Crisp feline vertical slit pupil
      ctx.fillStyle = '#070607';
      ctx.beginPath();
      ctx.ellipse(128, 128, 22, 74, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy moonlight catchlight reflections
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(104, 98, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,235,0.65)';
      ctx.beginPath();
      ctx.arc(152, 152, 8, 0, Math.PI * 2);
      ctx.fill();

      const tex = configureTexture(c, 1, 1, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getSoftParticleTexture(colorHex = '#0c1014'): THREE.CanvasTexture {
    return this.getOrCreate(`soft_pt_${colorHex}`, () => {
      const [c, ctx] = makeCanvas(64, 64);
      const col = new THREE.Color(colorHex);
      const r = Math.round(col.r * 255);
      const g = Math.round(col.g * 255);
      const b = Math.round(col.b * 255);
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.92)`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.52)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      const tex = configureTexture(c, 1, 1, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  dispose(): void {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
  }
}
