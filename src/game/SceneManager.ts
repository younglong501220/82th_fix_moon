import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CharacterType, EpisodeData, EraType } from './types';
import type { GameState } from './GameState';
import { ProceduralTextures } from './ProceduralTextures';

const _vecTarget = new THREE.Vector3();
const _vecLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface StageRefs {
  ground: THREE.Mesh;
  propAnchor: THREE.Group;
  leakOrb: THREE.Mesh;
  specialObj: THREE.Object3D | { eyeL: THREE.Mesh; eyeR: THREE.Mesh } | null;
  player: THREE.Group;
  companions: Partial<Record<'shengui' | 'yanniang' | 'mosheng', THREE.Group>>;
  feifei: THREE.Group | null;
  npc: THREE.Group;
}

export type CharacterMood = 'neutral' | 'curious' | 'warm' | 'concerned' | 'surprised' | 'calm';

export interface CharacterActionState {
  isMoving?: boolean;
  speed?: number;
  isSpeaking?: boolean;
  isListening?: boolean;
  lookAtPos?: THREE.Vector3;
  mood?: CharacterMood;
}

interface CharacterAnimRig {
  charType?: CharacterType | 'feifei';
  body?: THREE.Object3D;
  upper?: THREE.Object3D;
  head?: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  sashTail?: THREE.Object3D;
  browL?: THREE.Object3D;
  browR?: THREE.Object3D;
  lidL?: THREE.Object3D;
  lidR?: THREE.Object3D;
  mouthGroup?: THREE.Object3D;
  mouthOpen?: THREE.Object3D;
  lipUpper?: THREE.Object3D;
  lipLower?: THREE.Object3D;
  teeth?: THREE.Object3D;
  tail?: THREE.Object3D;
  tailSeg2?: THREE.Object3D;
  tailSeg3?: THREE.Object3D;
  jaw?: THREE.Object3D;
  legFL?: THREE.Object3D;
  legFR?: THREE.Object3D;
  legBL?: THREE.Object3D;
  legBR?: THREE.Object3D;
  earL?: THREE.Object3D;
  earR?: THREE.Object3D;
  phase: number;
  nextBlinkAt: number;
  blinkEndAt: number;
  smoothHeadYaw: number;
  smoothHeadPitch: number;
  smoothHeadRoll: number;
  smoothBodyPitch: number;
  smoothMouth: number;
  smoothBrowY: number;
  smoothBrowTilt: number;
  smoothArmLX: number;
  smoothArmLZ: number;
  smoothArmRX: number;
  smoothArmRZ: number;
  smoothBodyY: number;
  smoothBodyRoll: number;
  lastUpdatedFrame: number;
}

/**
 * SceneManager：Three.js 擬真寫意 3D 場景管理器
 * - 全程使用原生程式化幾何體 + 高解析度 Canvas PBR 貼圖（零外部版權資源）
 * - 擬真比例人物建模（交領長袍、分節四肢與手掌、五官貼圖、髮絲與髮髻、呼吸與行走擺動）
 * - 漸層夜空穹頂、飄移薄雲、月海隕石坑月亮與柔化月暈、起伏山巒、真實樹幹分枝、水面波紋與窗格建築
 * - 預留標準 GLTFLoader 接口，可隨時以本地 CC0 .glb 模型替換角色
 */
export class SceneManager {
  container: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  gltfLoader: GLTFLoader;
  textures: ProceduralTextures;

  camYaw = 0;
  camPitch = 0.28;
  camDistance = 5.6;
  camHeight = 2.35;
  camTargetOverride: THREE.Vector3 | null = null;
  camPosOverride: THREE.Vector3 | null = null;
  overrideYawOffset = 0;
  overridePitchOffset = 0;
  overrideZoomScale = 1.0;

  dynamicGroup: THREE.Group;
  hemiLight!: THREE.HemisphereLight;
  moonLight!: THREE.DirectionalLight;
  rimLight!: THREE.DirectionalLight;
  mainMoon!: THREE.Mesh;
  moonChipMask!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private cloudLayer!: THREE.Mesh;
  private waterBumpMat: THREE.MeshStandardMaterial | null = null;
  private pmremEnv: THREE.WebGLRenderTarget | null = null;
  private ambientTime = 0;
  private onContextLost?: (msg: string) => void;
  private onContextRestored?: () => void;

  constructor(
    container: HTMLElement,
    callbacks?: { onContextLost?: (msg: string) => void; onContextRestored?: () => void }
  ) {
    this.container = container;
    this.onContextLost = callbacks?.onContextLost;
    this.onContextRestored = callbacks?.onContextRestored;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.textures = new ProceduralTextures();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x071311);
    this.scene.fog = new THREE.FogExp2(0x071311, 0.022);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 280);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremEnv.texture;
    this.scene.environmentIntensity = 0.28;
    pmremGenerator.dispose();

    this.gltfLoader = new GLTFLoader();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.initBaseLights();
    this.initSkyAndMoon();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  /**
   * 【擴充接口】載入本地 CC0 .glb 模型以替換原生程式化角色幾何體
   */
  async loadCC0Model(url: string, placeholderGroup: THREE.Group): Promise<void> {
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      placeholderGroup.clear();
      placeholderGroup.add(gltf.scene);
    } catch {
      console.warn('GLB 模型未掛載，維持原生程式化幾何體:', url);
    }
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost?.('WebGL 繪圖環境暫時中斷，正在等待恢復……');
  };

  private handleContextRestored = (): void => {
    this.onContextRestored?.();
  };

  private initBaseLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0xc2dcf8, 0x16221e, 0.72);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0xe0efff, 1.55);
    this.moonLight.position.set(16, 30, -18);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    const d = 22;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.camera.near = 1;
    this.moonLight.shadow.camera.far = 75;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.025;
    this.scene.add(this.moonLight);

    // Warm rim bounce light for lifelike skin & silhouette separation
    this.rimLight = new THREE.DirectionalLight(0xffd296, 0.42);
    this.rimLight.position.set(-14, 11, 16);
    this.scene.add(this.rimLight);
  }

  private initSkyAndMoon(): void {
    // Smooth atmospheric gradient sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x040b14) },
        horizonColor: { value: new THREE.Color(0x132829) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.58));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 24, 16), this.skyMat);
    this.scene.add(skyDome);

    // Starfield with varied warm/cool starlight
    const starGeo = new THREE.BufferGeometry();
    const starPos: number[] = [];
    const starCol: number[] = [];
    const colA = new THREE.Color(0xe6f0ff);
    const colB = new THREE.Color(0xfff0d4);
    const tmp = new THREE.Color();
    for (let i = 0; i < 620; i++) {
      const t = Math.random() * Math.PI * 2;
      const p = Math.random() * Math.PI * 0.46;
      const r = 112;
      starPos.push(
        r * Math.sin(p) * Math.cos(t),
        r * Math.cos(p) + 8,
        r * Math.sin(p) * Math.sin(t)
      );
      tmp.copy(colA).lerp(colB, Math.random() * 0.45);
      starCol.push(tmp.r, tmp.g, tmp.b);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.Float32BufferAttribute(starCol, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        size: 0.55,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        fog: false,
      })
    );
    this.scene.add(stars);

    // Drifting translucent night cloud veil
    const cloudTex = this.textures.getCloudTexture();
    this.cloudLayer = new THREE.Mesh(
      new THREE.CylinderGeometry(96, 96, 36, 32, 1, true),
      new THREE.MeshBasicMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.72,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    this.cloudLayer.position.y = 26;
    this.scene.add(this.cloudLayer);

    // Realistic cratered moon with feathered radial glow halo
    const moonGroup = new THREE.Group();
    this.mainMoon = new THREE.Mesh(
      new THREE.SphereGeometry(4.6, 36, 32),
      new THREE.MeshBasicMaterial({
        map: this.textures.getMoonAlbedo(),
        fog: false,
      })
    );
    this.mainMoon.position.set(14, 31, -58);
    this.mainMoon.rotation.y = -0.6;

    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: this.textures.getRadialGlow('#c9e1ff'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    halo.position.set(14, 31, -59.5);
    halo.lookAt(0, 2, 6);

    this.moonChipMask = new THREE.Mesh(
      new THREE.SphereGeometry(4.25, 28, 24),
      new THREE.MeshBasicMaterial({ color: 0x061018, fog: false })
    );
    this.moonChipMask.position.set(16.6, 32.4, -54.5);
    moonGroup.add(halo, this.mainMoon, this.moonChipMask);
    this.scene.add(moonGroup);
  }

  setAtmosphere(bgHex: number, fogDensity = 0.022, chipOffset = 2.6): void {
    const horizon = new THREE.Color(bgHex);
    const top = horizon.clone().multiplyScalar(0.45);
    this.scene.background = horizon;
    this.scene.fog = new THREE.FogExp2(bgHex, fogDensity);
    this.skyMat.uniforms.horizonColor.value.copy(horizon);
    this.skyMat.uniforms.topColor.value.copy(top);
    (this.moonChipMask.material as THREE.MeshBasicMaterial).color.copy(
      horizon.clone().lerp(top, 0.52)
    );
    this.moonChipMask.position.x = 14 + chipOffset;
  }

  /**
   * 起伏自然的遠近雙層山巒剪影（非單純圓錐）
   */
  addDistantMountains(colorHex = 0x0c1a17, count = 16, radius = 34): void {
    const group = new THREE.Group();
    const layers = [
      { dist: radius, height: 8.5, shade: 1.0, segs: 64 },
      { dist: radius + 22, height: 16.5, shade: 0.72, segs: 72 },
    ];
    const baseCol = new THREE.Color(colorHex);

    layers.forEach((layer, lIdx) => {
      const col = baseCol.clone().multiplyScalar(layer.shade);
      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const segs = layer.segs;

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const angle = t * Math.PI * 2;
        const ridge =
          Math.sin(angle * (count * 0.35 + lIdx) + lIdx * 1.4) * 0.38 +
          Math.sin(angle * (count * 0.75) + lIdx * 2.7) * 0.22 +
          Math.cos(angle * 3.0) * 0.16;
        const peakH = Math.max(2.2, layer.height * (0.68 + ridge));
        const r = layer.dist + Math.sin(angle * 5.0 + lIdx) * 3.5;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;

        verts.push(x, -2.5, z);
        uvs.push(t * 4, 0);
        verts.push(x, peakH, z);
        uvs.push(t * 4, 1);

        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        color: col,
        map: this.textures.getRockTexture(),
        roughness: 0.96,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      group.add(new THREE.Mesh(geo, mat));
    });

    this.dynamicGroup.add(group);
  }

  private scatterGroundDetails(era: EraType | 'prologue', maxWaterZ?: number): void {
    const group = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      color: era === '現代' ? 0x3b3d46 : 0x4b4c47,
      map: this.textures.getRockTexture(),
      roughness: 0.92,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: era === '世界' || era === '結局' ? 0x5c5334 : 0x264231,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    // Natural stepping stones & small rocks around clearing perimeter
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.3;
      const dist = 5.4 + (i % 4) * 2.2;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist - 1.5;
      if (maxWaterZ !== undefined && z < maxWaterZ) continue;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.14, 1), rockMat);
      rock.scale.set(1.2, 0.52, 0.95);
      rock.position.set(x, 0.08, z);
      rock.rotation.y = ang * 1.3;
      rock.receiveShadow = true;
      group.add(rock);
    }

    // Scattered grass tufts for organic outdoor scenes
    if (era !== '現代') {
      const bladeGeo = new THREE.PlaneGeometry(0.08, 0.34);
      bladeGeo.translate(0, 0.17, 0);
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        const dist = 4.2 + (i % 5) * 1.75;
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist - 1.2;
        if (maxWaterZ !== undefined && z < maxWaterZ) continue;
        const tuft = new THREE.Group();
        tuft.position.set(x, 0, z);
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(bladeGeo, grassMat);
          blade.rotation.y = (b / 3) * Math.PI;
          blade.rotation.x = 0.22;
          blade.scale.y = 0.75 + ((i + b) % 3) * 0.22;
          tuft.add(blade);
        }
        group.add(tuft);
      }
    }

    // Traditional stone lantern (石燈籠) on Tang/Qing scenes
    if (era === '唐代' || era === '清代' || era === 'prologue') {
      const lantern = this.createStoneLantern();
      lantern.position.set(-4.2, 0, -2.2);
      group.add(lantern);
    }

    this.dynamicGroup.add(group);
  }

  private createStoneLantern(): THREE.Group {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({
      color: 0x5c5d57,
      map: this.textures.getRockTexture(),
      roughness: 0.92,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 6), stone);
    base.position.y = 0.09;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 8), stone);
    post.position.y = 0.58;
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.12, 6), stone);
    mid.position.y = 1.04;
    const firebox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.26, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd28a })
    );
    firebox.position.y = 1.22;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 6), stone);
    roof.position.y = 1.48;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), stone);
    finial.position.y = 1.66;
    const light = new THREE.PointLight(0xffcb80, 1.35, 8);
    light.position.y = 1.24;
    g.add(base, post, mid, firebox, roof, finial, light);
    return g;
  }

  private createRealisticTree(split = false): THREE.Group {
    const g = new THREE.Group();
    const barkMat = new THREE.MeshStandardMaterial({
      map: this.textures.getBarkTexture(),
      roughness: 0.94,
    });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x1e3b2b, roughness: 0.88 });
    const leafMid = new THREE.MeshStandardMaterial({ color: 0x2b503a, roughness: 0.84 });
    const leafRim = new THREE.MeshStandardMaterial({ color: 0x3a6448, roughness: 0.82 });

    // Curved organic main trunk
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(split ? -0.18 : 0.12, 1.4, 0.08),
      new THREE.Vector3(split ? 0.25 : -0.14, 2.9, -0.06),
      new THREE.Vector3(split ? 0.12 : 0.06, 4.1, 0.02),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.34, 9, false), barkMat);
    trunk.castShadow = true;
    g.add(trunk);

    // Flared root buttresses
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.85, 7), barkMat);
      root.position.set(Math.cos(a) * 0.34, 0.26, Math.sin(a) * 0.34);
      root.rotation.z = -Math.cos(a) * 0.55;
      root.rotation.x = Math.sin(a) * 0.55;
      g.add(root);
    }

    // Secondary branches + layered organic leaf clusters
    const branches = [
      { start: [0, 2.5, 0], end: [1.5, 3.6, 0.4], r: 0.13 },
      { start: [0, 2.7, 0], end: [-1.4, 3.7, -0.35], r: 0.12 },
      { start: [0, 3.3, 0], end: [0.6, 4.6, -0.9], r: 0.1 },
      { start: [0, 3.5, 0], end: [-0.5, 4.8, 0.8], r: 0.1 },
    ];
    for (const br of branches) {
      const bCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(...br.start),
        new THREE.Vector3(...br.end),
      ]);
      const limb = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, br.r, 6, false), barkMat);
      g.add(limb);

      const clusterMats = [leafDark, leafMid, leafRim];
      for (let c = 0; c < 4; c++) {
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.72 + (c % 2) * 0.22, 2),
          clusterMats[(c + Math.round(br.end[0])) % 3]
        );
        puff.scale.set(1.25, 0.72, 1.15);
        puff.position.set(
          br.end[0] + Math.sin(c * 1.9) * 0.45,
          br.end[1] + (c % 2) * 0.26,
          br.end[2] + Math.cos(c * 1.7) * 0.42
        );
        puff.castShadow = true;
        g.add(puff);
      }
    }

    // Crown apex foliage
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), leafMid);
    crown.scale.set(1.3, 0.78, 1.2);
    crown.position.set(0, 4.95, 0);
    g.add(crown);

    return g;
  }

  clearDynamicScene(): void {
    this.waterBumpMat = null;
    this.dynamicGroup.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      }
    });
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.camTargetOverride = null;
    this.camPosOverride = null;
  }

  createShadowStack(layers = 9): THREE.Group {
    const g = new THREE.Group();
    g.userData.layers = [];
    for (let i = 0; i < layers; i++) {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(0.42 + i * 0.045, 26),
        new THREE.MeshBasicMaterial({
          color: 0x020506,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.015 + i * 0.002;
      g.add(m);
      (g.userData.layers as THREE.Mesh[]).push(m);
    }
    return g;
  }

  setShadowLayerCount(sg: THREE.Group | undefined, count: number): void {
    const layers = sg?.userData?.layers as THREE.Mesh[] | undefined;
    if (!layers) return;
    layers.forEach((m, i) => {
      m.visible = i < count;
    });
  }

  /**
   * 擬真比例多關節人物模型（約 7 頭身、交領長袍、獨立手臂手掌、五官貼圖、髮絲髮髻、布鞋與專屬道具）
   */
  createCharacter(type: CharacterType, shadowLayers = 9): THREE.Group {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const phase = Math.random() * Math.PI * 2;
    const rig: CharacterAnimRig = {
      charType: type,
      body,
      phase,
      nextBlinkAt: 1.2 + Math.random() * 3.0,
      blinkEndAt: 0,
      smoothHeadYaw: 0,
      smoothHeadPitch: 0,
      smoothHeadRoll: 0,
      smoothBodyPitch: 0,
      smoothMouth: 0,
      smoothBrowY: 0,
      smoothBrowTilt: 0,
      smoothArmLX: 0,
      smoothArmLZ: 0,
      smoothArmRX: 0,
      smoothArmRZ: 0,
      smoothBodyY: 0,
      smoothBodyRoll: 0,
      lastUpdatedFrame: -1,
    };

    if (type === 'rhino') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x52565b,
        map: this.textures.getRockTexture(),
        roughness: 0.88,
      });
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), mat);
      torso.scale.set(0.88, 0.78, 1.55);
      torso.position.y = 0.78;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.55, 12), mat);
      neck.rotation.x = Math.PI / 2.2;
      neck.position.set(0, 0.84, 0.75);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), mat);
      head.scale.set(0.85, 0.78, 1.35);
      head.position.set(0, 0.86, 1.12);
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.095, 0.44, 10),
        new THREE.MeshStandardMaterial({ color: 0xcbc2b4, roughness: 0.45 })
      );
      horn.position.set(0, 1.14, 1.38);
      horn.rotation.x = 0.35;
      const earGeo = new THREE.ConeGeometry(0.07, 0.18, 6);
      const eL = new THREE.Mesh(earGeo, mat);
      eL.position.set(-0.2, 1.08, 0.96);
      const eR = eL.clone();
      eR.position.x = 0.2;
      const legGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.52, 10);
      [[-0.3, 0.26, 0.48], [0.3, 0.26, 0.48], [-0.3, 0.26, -0.52], [0.3, 0.26, -0.52]].forEach(([x, y, z]) => {
        const leg = new THREE.Mesh(legGeo, mat);
        leg.position.set(x, y, z);
        body.add(leg);
      });
      body.add(torso, neck, head, horn, eL, eR);
    } else if (type === 'pigeon') {
      const mat = new THREE.MeshStandardMaterial({ color: 0xd0dae4, roughness: 0.62 });
      const wingMat = new THREE.MeshStandardMaterial({ color: 0x9faab6, roughness: 0.7 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mat);
      b.scale.set(0.82, 0.8, 1.45);
      b.position.y = 1.42;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), mat);
      head.position.set(0, 1.62, 0.27);
      const beak = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0xe6a64c, roughness: 0.48 })
      );
      beak.position.set(0, 1.6, 0.42);
      beak.rotation.x = Math.PI / 2;
      const wingGeo = new THREE.SphereGeometry(0.28, 12, 8);
      const lw = new THREE.Mesh(wingGeo, wingMat);
      lw.scale.set(1.3, 0.12, 0.55);
      lw.position.set(-0.34, 1.48, -0.02);
      const rw = lw.clone();
      rw.position.x = 0.34;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.28), wingMat);
      tail.position.set(0, 1.38, -0.4);
      tail.rotation.x = 0.18;
      body.add(b, head, beak, lw, rw, tail);
    } else {
      const pal: Record<
        string,
        { robe: number; inner: number; sash: number; hair: number; sy: number; sl: number; skin: number }
      > = {
        aque: { robe: 0xedf1f4, inner: 0xd0d9e0, sash: 0x2e4856, hair: 0x16181c, sy: 1.0, sl: 1.0, skin: 0xe7c7ad },
        shengui: { robe: 0x626f77, inner: 0x3b444a, sash: 0x262c32, hair: 0x2a2c30, sy: 1.09, sl: 0.92, skin: 0xdcbba0 },
        yanniang: { robe: 0x3c5d63, inner: 0xdcebf0, sash: 0xdceaf0, hair: 0x17181c, sy: 0.96, sl: 0.91, skin: 0xeacdb5 },
        mosheng: { robe: 0x23282e, inner: 0x14171a, sash: 0x101215, hair: 0x131417, sy: 1.01, sl: 0.97, skin: 0xdcbba0 },
        man: { robe: 0x1f2329, inner: 0xdee4ea, sash: 0x121519, hair: 0x1a1c20, sy: 1.05, sl: 0.99, skin: 0xe8e3de },
        yanyuezi: { robe: 0x6d7f91, inner: 0xeaf1f7, sash: 0x32404f, hair: 0x3e4044, sy: 1.02, sl: 0.95, skin: 0xe0c0a7 },
        aliang: { robe: 0xd99220, inner: 0x27323d, sash: 0x202730, hair: 0x191a1e, sy: 1.0, sl: 1.02, skin: 0xdfb89a },
        oldlady: { robe: 0x5d5044, inner: 0x877667, sash: 0x362d25, hair: 0x8c8780, sy: 0.89, sl: 1.03, skin: 0xd9b89c },
        traveler: { robe: 0x7a6853, inner: 0x4b3f32, sash: 0x3b3126, hair: 0x1d1b18, sy: 1.0, sl: 1.02, skin: 0xddb99b },
        npc: { robe: 0x526067, inner: 0x343e44, sash: 0x293136, hair: 0x181a1e, sy: 0.98, sl: 0.98, skin: 0xe2c1a5 },
      };
      const cfg = pal[type] ?? pal.npc;

      const rMat = new THREE.MeshStandardMaterial({
        map: this.textures.getFabricTexture(cfg.robe),
        roughness: 0.84,
        metalness: 0.02,
      });
      const innerMat = new THREE.MeshStandardMaterial({
        color: cfg.inner,
        roughness: 0.78,
      });
      const sashMat = new THREE.MeshStandardMaterial({
        map: this.textures.getFabricTexture(cfg.sash, '#f0e2c0', 0.1),
        roughness: 0.62,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: cfg.skin,
        roughness: 0.62,
        metalness: 0.02,
      });
      const faceMat = new THREE.MeshStandardMaterial({
        map: this.textures.getFaceTexture(type),
        roughness: 0.58,
        metalness: 0.02,
      });
      const hairMat = new THREE.MeshStandardMaterial({
        map: this.textures.getHairTexture(cfg.hair),
        roughness: 0.68,
        metalness: 0.08,
      });
      const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 0.82 });

      // Grounded traditional cloth shoes peeking below robe hem
      const shoeGeo = new THREE.SphereGeometry(0.085, 12, 10);
      const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
      shoeL.scale.set(0.84, 0.52, 1.48);
      shoeL.position.set(-0.105 * cfg.sl, 0.045, 0.055);
      const shoeR = shoeL.clone();
      shoeR.position.x = 0.105 * cfg.sl;
      body.add(shoeL, shoeR);

      // Solid internal human anatomy (pelvis, thighs, calves & ankles) so characters are NEVER hollow from any angle
      const trousersMat = new THREE.MeshStandardMaterial({
        color: cfg.inner,
        roughness: 0.88,
      });
      const sockMat = new THREE.MeshStandardMaterial({
        color: 0xd8d6d0,
        roughness: 0.85,
      });
      const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.185 * cfg.sl, 16, 12), trousersMat);
      pelvis.scale.set(1.06, 0.72, 0.78);
      pelvis.position.set(0, 0.74 * cfg.sy, 0);
      body.add(pelvis);

      [-1, 1].forEach((side) => {
        const lx = side * 0.102 * cfg.sl;
        const thigh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.078 * cfg.sl, 0.062 * cfg.sl, 0.42 * cfg.sy, 12),
          trousersMat
        );
        thigh.position.set(lx, 0.54 * cfg.sy, 0.006);
        const calf = new THREE.Mesh(
          new THREE.CylinderGeometry(0.062 * cfg.sl, 0.048 * cfg.sl, 0.34 * cfg.sy, 12),
          trousersMat
        );
        calf.position.set(lx, 0.21 * cfg.sy, 0.01);
        const ankle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042 * cfg.sl, 0.04 * cfg.sl, 0.08, 10),
          sockMat
        );
        ankle.position.set(lx, 0.065, 0.012);
        body.add(thigh, calf, ankle);
      });

      // Sculpted solid lower robe skirt with closed bottom lining & rounded hem edge
      const skirtPts = [
        new THREE.Vector2(0.0, 0.055),
        new THREE.Vector2(0.285 * cfg.sl, 0.055),
        new THREE.Vector2(0.305 * cfg.sl, 0.065),
        new THREE.Vector2(0.275 * cfg.sl, 0.3 * cfg.sy),
        new THREE.Vector2(0.212 * cfg.sl, 0.62 * cfg.sy),
        new THREE.Vector2(0.185 * cfg.sl, 0.82 * cfg.sy),
        new THREE.Vector2(0.0, 0.82 * cfg.sy),
      ];
      const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 28), rMat);
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      body.add(skirt);

      // Soft shadowed underside inner cloth disc + rolled hem torus
      const hemTorus = new THREE.Mesh(
        new THREE.TorusGeometry(0.292 * cfg.sl, 0.018, 10, 28),
        rMat
      );
      hemTorus.rotation.x = Math.PI / 2;
      hemTorus.position.y = 0.065;
      body.add(hemTorus);

      const innerHemDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.286 * cfg.sl, 24),
        trousersMat
      );
      innerHemDisc.rotation.x = Math.PI / 2;
      innerHemDisc.position.y = 0.053;
      body.add(innerHemDisc);

      // Upper body group (for subtle living breathing animation)
      const upper = new THREE.Group();
      upper.position.y = 0.82 * cfg.sy;
      body.add(upper);
      rig.upper = upper;

      // Watertight anatomical tapered torso (closed waist -> full chest -> rounded shoulders)
      const torsoPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.185 * cfg.sl, 0.0),
        new THREE.Vector2(0.215 * cfg.sl, 0.22 * cfg.sy),
        new THREE.Vector2(0.232 * cfg.sl, 0.42 * cfg.sy),
        new THREE.Vector2(0.165 * cfg.sl, 0.54 * cfg.sy),
        new THREE.Vector2(0.082 * cfg.sl, 0.58 * cfg.sy),
        new THREE.Vector2(0.0, 0.585 * cfg.sy),
      ];
      const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 26), rMat);
      torso.scale.set(1.06, 1.0, 0.74);
      torso.castShadow = true;
      upper.add(torso);

      // Cross-collar lapels (交領右衽)
      const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26 * cfg.sy, 0.025), innerMat);
      collarL.position.set(-0.055 * cfg.sl, 0.43 * cfg.sy, 0.145);
      collarL.rotation.z = -0.45;
      collarL.rotation.x = -0.18;
      const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26 * cfg.sy, 0.025), sashMat);
      collarR.position.set(0.055 * cfg.sl, 0.43 * cfg.sy, 0.155);
      collarR.rotation.z = 0.45;
      collarR.rotation.x = -0.18;
      upper.add(collarL, collarR);

      // Layered waist sash & silk hanging tassel (腰帶與飄帶)
      const sash = new THREE.Mesh(
        new THREE.TorusGeometry(0.195 * cfg.sl, 0.036, 10, 26),
        sashMat
      );
      sash.scale.set(1.02, 0.76, 1.0);
      sash.rotation.x = Math.PI / 2;
      sash.position.y = 0.04 * cfg.sy;
      upper.add(sash);

      const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36 * cfg.sy, 0.014), sashMat);
      sashTail.position.set(0.05, -0.16 * cfg.sy, 0.16);
      sashTail.rotation.z = -0.06;
      upper.add(sashTail);
      rig.sashTail = sashTail;

      // Neck
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.066, 0.14, 14), skinMat);
      neck.position.y = 0.59 * cfg.sy;
      upper.add(neck);

      // Sculpted head & expressive face
      const headGroup = new THREE.Group();
      headGroup.position.y = 0.735 * cfg.sy;
      upper.add(headGroup);
      rig.head = headGroup;

      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.142, 24, 20), skinMat);
      skull.scale.set(0.9, 1.06, 0.96);
      skull.castShadow = true;
      headGroup.add(skull);

      // Subtle jaw taper chin
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), skinMat);
      jaw.scale.set(0.92, 0.85, 0.9);
      jaw.position.set(0, -0.072, 0.042);
      headGroup.add(jaw);

      // Front face patch mapped with hand-painted eyes, brows, nose & lips (+Z forward)
      const faceOverlay = new THREE.Mesh(
        new THREE.SphereGeometry(
          0.1445,
          22,
          18,
          Math.PI * 0.5 - Math.PI * 0.32,
          Math.PI * 0.64,
          Math.PI * 0.2,
          Math.PI * 0.58
        ),
        faceMat
      );
      faceOverlay.scale.set(0.9, 1.06, 0.96);
      headGroup.add(faceOverlay);

      // Sculpted subtle nose bridge (keeps eyes & mouth crisp and unobstructed)
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.038, 8), skinMat);
      nose.rotation.x = 0.42;
      nose.position.set(0, -0.011, 0.141);
      headGroup.add(nose);

      // Articulated 3D eyebrows (aligned precisely above painted eyes)
      const browCol =
        type === 'oldlady' ? 0x8d8882 : type === 'yanyuezi' ? 0x52504c : type === 'shengui' ? 0x353230 : 0x1d1a19;
      const browMat = new THREE.MeshStandardMaterial({ color: browCol, roughness: 0.72 });
      const browGeo = new THREE.BoxGeometry(0.034, 0.008, 0.012);
      const browL = new THREE.Mesh(browGeo, browMat);
      browL.position.set(-0.036, 0.035, 0.133);
      browL.rotation.set(-0.08, -0.26, 0.06);
      const browR = new THREE.Mesh(browGeo, browMat);
      browR.position.set(0.036, 0.035, 0.133);
      browR.rotation.set(-0.08, 0.26, -0.06);
      headGroup.add(browL, browR);
      rig.browL = browL;
      rig.browR = browR;

      // Articulated blinking eyelids (aligned precisely over painted eyes)
      const lidMat = new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: 0.6 });
      const lidGeo = new THREE.BoxGeometry(0.034, 0.022, 0.012);
      const lidL = new THREE.Mesh(lidGeo, lidMat);
      lidL.position.set(-0.035, 0.016, 0.137);
      lidL.rotation.set(0, -0.27, 0);
      lidL.scale.y = 0.01;
      const lidR = new THREE.Mesh(lidGeo, lidMat);
      lidR.position.set(0.035, 0.016, 0.137);
      lidR.rotation.set(0, 0.27, 0);
      lidR.scale.y = 0.01;
      headGroup.add(lidL, lidR);
      rig.lidL = lidL;
      rig.lidR = lidR;

      // Articulated 3D talking mouth (lips + dark mouth interior + subtle teeth glimpse)
      const isWomanChar = type === 'yanniang' || type === 'oldlady';
      const lipCol = isWomanChar ? 0xb45f5b : type === 'man' ? 0x9b6668 : 0xa66358;
      const lipMat = new THREE.MeshStandardMaterial({ color: lipCol, roughness: 0.48 });
      const mouthGroup = new THREE.Group();
      mouthGroup.position.set(0, -0.044, 0.135);
      const mouthOpen = new THREE.Mesh(
        new THREE.SphereGeometry(0.019, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x381515 })
      );
      mouthOpen.scale.set(1.05, 0.14, 0.42);
      const teeth = new THREE.Mesh(
        new THREE.BoxGeometry(0.027, 0.0075, 0.006),
        new THREE.MeshBasicMaterial({ color: 0xf6efe6 })
      );
      teeth.position.set(0, 0.007, 0.008);
      teeth.scale.y = 0.01;
      const lipUpper = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.007, 0.01), lipMat);
      lipUpper.position.set(0, 0.005, 0.007);
      const lipLower = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.008, 0.01), lipMat);
      lipLower.position.set(0, -0.006, 0.006);
      mouthGroup.add(mouthOpen, teeth, lipUpper, lipLower);
      headGroup.add(mouthGroup);
      rig.mouthGroup = mouthGroup;
      rig.mouthOpen = mouthOpen;
      rig.teeth = teeth;
      rig.lipUpper = lipUpper;
      rig.lipLower = lipLower;

      // Ears
      const earGeo = new THREE.SphereGeometry(0.032, 10, 8);
      const earL = new THREE.Mesh(earGeo, skinMat);
      earL.scale.set(0.45, 1.15, 0.72);
      earL.position.set(-0.128, -0.005, 0.005);
      const earR = earL.clone();
      earR.position.x = 0.128;
      headGroup.add(earL, earR);

      // Layered realistic hair volume (tilted back so forehead, eyebrows & eyes are completely unobstructed!)
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.148, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
        hairMat
      );
      hairCap.scale.set(0.93, 1.04, 1.02);
      hairCap.position.set(0, 0.028, -0.016);
      hairCap.rotation.x = -0.22;
      headGroup.add(hairCap);

      // Side temple hair locks gently framing cheeks (never crossing eyes)
      const sideLockGeo = new THREE.CylinderGeometry(0.02, 0.012, 0.18, 10);
      const lockL = new THREE.Mesh(sideLockGeo, hairMat);
      lockL.position.set(-0.118, -0.032, 0.032);
      lockL.rotation.z = -0.14;
      const lockR = lockL.clone();
      lockR.position.x = 0.118;
      lockR.rotation.z = 0.14;
      headGroup.add(lockL, lockR);

      // Smooth sculpted back hair drape for Tang/Qing historical characters (replaces boxy slab)
      if (type !== 'man' && type !== 'aliang') {
        const backDrape = new THREE.Mesh(
          new THREE.CylinderGeometry(0.118, 0.092, 0.25, 16, 1, false, Math.PI * 0.55, Math.PI * 0.9),
          hairMat
        );
        backDrape.scale.set(0.96, 1.0, 0.85);
        backDrape.position.set(0, -0.055, -0.032);
        headGroup.add(backDrape);

        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), hairMat);
        bun.scale.set(1.0, 0.84, 1.0);
        bun.position.set(0, type === 'oldlady' ? 0.045 : 0.175, type === 'oldlady' ? -0.142 : -0.024);
        headGroup.add(bun);

        // Wooden / silver hairpin (玉簪 / 木簪)
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.006, 0.21, 6),
          new THREE.MeshStandardMaterial({
            color: type === 'yanniang' ? 0xe5f0f7 : 0x8e6b48,
            metalness: type === 'yanniang' ? 0.65 : 0.1,
            roughness: 0.35,
          })
        );
        pin.rotation.z = Math.PI / 2.2;
        pin.position.copy(bun.position);
        headGroup.add(pin);
      }

      // Articulated shoulders, sleeves, forearms & hands
      const buildArm = (side: -1 | 1, shortLeft = false) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.24 * cfg.sl, 0.48 * cfg.sy, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), rMat);
        shoulder.add(cap);

        const sleeveLen = shortLeft ? 0.29 : 0.44;
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.062, shortLeft ? 0.072 : 0.095, sleeveLen, 12),
          rMat
        );
        sleeve.position.set(side * 0.02, -sleeveLen / 2, 0.02);
        sleeve.rotation.z = side * -0.12;
        sleeve.castShadow = true;
        shoulder.add(sleeve);

        const handMat = type === 'mosheng' ? new THREE.MeshStandardMaterial({ color: 0x101215, roughness: 0.85 }) : skinMat;
        if (shortLeft) {
          // 阿缺短兩寸的左袖露出真實前臂與手掌
          const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.031, 0.21, 10), handMat);
          forearm.position.set(side * 0.04, -sleeveLen - 0.08, 0.045);
          forearm.rotation.x = -0.22;
          shoulder.add(forearm);
        }
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), handMat);
        hand.scale.set(0.85, 1.1, 0.65);
        hand.position.set(side * 0.042, shortLeft ? -sleeveLen - 0.19 : -sleeveLen - 0.01, 0.065);
        shoulder.add(hand);

        return shoulder;
      };

      const armL = buildArm(-1, type === 'aque');
      const armR = buildArm(1, false);
      upper.add(armL, armR);
      rig.armL = armL;
      rig.armR = armR;

      // Hero character props
      if (type === 'aque') {
        // Cloth repair scroll bundle on back
        const bundle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12),
          new THREE.MeshStandardMaterial({ color: 0x3b4d54, roughness: 0.88 })
        );
        bundle.rotation.z = Math.PI / 3.2;
        bundle.position.set(0, 0.28 * cfg.sy, -0.18);
        upper.add(bundle);
      } else if (type === 'aliang') {
        const hatMat = new THREE.MeshStandardMaterial({
          color: 0xf4c531,
          roughness: 0.28,
          metalness: 0.15,
        });
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.165, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
          hatMat
        );
        dome.position.y = 0.045;
        const visor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.19, 0.018, 18),
          hatMat
        );
        visor.position.set(0, 0.035, 0.035);
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.04, 0.04),
          new THREE.MeshBasicMaterial({ color: 0xfff3d0 })
        );
        lamp.position.set(0, 0.1, 0.15);
        headGroup.add(dome, visor, lamp);
      } else if (type === 'yanniang') {
        const hem = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.025, 10, 28),
          new THREE.MeshPhysicalMaterial({
            color: 0xf2faff,
            emissive: 0x344f5c,
            roughness: 0.16,
            metalness: 0.15,
            clearcoat: 1.0,
          })
        );
        hem.rotation.x = Math.PI / 2;
        hem.position.y = 0.055;
        body.add(hem);
      } else if (type === 'shengui') {
        // Thread-bound shadow ledger under left arm
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.27, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x2a2930, roughness: 0.78 })
        );
        book.position.set(-0.24, 0.08 * cfg.sy, 0.1);
        upper.add(book);

        // Curved bamboo pole & warm octagonal paper lantern
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.013, 0.42, 8),
          new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.7 })
        );
        pole.position.set(0.06, -0.34, 0.2);
        pole.rotation.x = Math.PI / 2.6;
        armR.add(pole);

        const lanternFrame = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.068, 0.18, 6),
          new THREE.MeshBasicMaterial({ color: 0xffe4aa })
        );
        lanternFrame.position.set(0.06, -0.46, 0.36);
        const capTop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.082, 0.082, 0.022, 6),
          new THREE.MeshStandardMaterial({ color: 0x2a221c })
        );
        capTop.position.set(0.06, -0.36, 0.36);
        const capBot = capTop.clone();
        capBot.position.y = -0.56;
        const glowSprite = new THREE.Mesh(
          new THREE.PlaneGeometry(0.68, 0.68),
          new THREE.MeshBasicMaterial({
            map: this.textures.getRadialGlow('#ffd288'),
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        glowSprite.position.copy(lanternFrame.position);
        const pl = new THREE.PointLight(0xffdaa0, 2.2, 11);
        pl.position.copy(lanternFrame.position);
        armR.add(lanternFrame, capTop, capBot, glowSprite, pl);
      }
    }

    const sh = this.createShadowStack(shadowLayers);
    root.add(sh);
    root.userData.shadowStack = sh;
    root.userData.bodyGroup = body;
    root.userData.animRig = rig;
    return root;
  }

  /**
   * 全身活潑表情與肢體表演：呼吸、晃動重心、眨眼、講話嘴動與揮手、聽話轉頭點頭與情緒反應
   */
  animateCharacter(
    group: THREE.Group | null,
    isMovingOrState: boolean | CharacterActionState = false,
    speed = 1,
    dt = 0.016
  ): void {
    if (!group) return;
    const rig = group.userData.animRig as CharacterAnimRig | undefined;
    if (!rig) return;

    const state: CharacterActionState =
      typeof isMovingOrState === 'boolean'
        ? { isMoving: isMovingOrState, speed }
        : isMovingOrState;

    const t = this.ambientTime + rig.phase;
    const lerpF = Math.min(1, Math.max(0.06, dt * 8.5));
    const isSleeping = group.rotation.x < -0.5;
    const shadowStack = group.userData.shadowStack as THREE.Object3D | undefined;
    if (shadowStack) {
      shadowStack.visible = !isSleeping;
    }

    // 朏朏小獸專屬寫實動態（四足對角小跑、呼吸、眨眼、耳尖抖動、三節長白尾波浪擺動、張口輕鳴）
    if (rig.charType === 'feifei') {
      const isMoving = !!state.isMoving;
      const excited = state.isSpeaking || state.isListening ? 1.65 : 1.0;

      // 呼吸起伏與小跑步態彈跳
      if (rig.body) {
        const baseY = rig.body.userData.baseY ?? (rig.body.userData.baseY = rig.body.position.y);
        rig.body.position.y =
          baseY +
          (isMoving
            ? Math.abs(Math.sin(t * 10.5)) * 0.022
            : Math.sin(t * 2.4) * 0.006);
        rig.body.rotation.x = isMoving ? Math.sin(t * 10.5) * 0.035 : Math.sin(t * 2.4) * 0.01;
      }

      // 四足自然對角步態（FL + BR 同步，FR + BL 同步）
      if (rig.legFL && rig.legFR && rig.legBL && rig.legBR) {
        const stride = isMoving ? Math.sin(t * 10.5) * 0.44 : 0;
        const targetFL = stride;
        const targetBR = stride * 0.92;
        const targetFR = -stride;
        const targetBL = -stride * 0.92;
        rig.legFL.rotation.x = THREE.MathUtils.lerp(rig.legFL.rotation.x, targetFL, lerpF * 1.4);
        rig.legBR.rotation.x = THREE.MathUtils.lerp(rig.legBR.rotation.x, targetBR, lerpF * 1.4);
        rig.legFR.rotation.x = THREE.MathUtils.lerp(rig.legFR.rotation.x, targetFR, lerpF * 1.4);
        rig.legBL.rotation.x = THREE.MathUtils.lerp(rig.legBL.rotation.x, targetBL, lerpF * 1.4);
      }

      // 三節柔順白尾（S 型波浪擺動，跟隨情緒加快）
      if (rig.tail) {
        rig.tail.rotation.y = Math.sin(t * 3.1 * excited) * 0.24;
        rig.tail.rotation.x = isMoving ? -0.35 + Math.sin(t * 5.2) * 0.08 : -0.18 + Math.sin(t * 2.2) * 0.06;
      }
      if (rig.tailSeg2) {
        rig.tailSeg2.rotation.y = Math.sin(t * 3.1 * excited - 0.85) * 0.28;
        rig.tailSeg2.rotation.x = 0.22 + Math.sin(t * 2.8) * 0.07;
      }
      if (rig.tailSeg3) {
        rig.tailSeg3.rotation.y = Math.sin(t * 3.1 * excited - 1.7) * 0.34;
        rig.tailSeg3.rotation.x = 0.14 + Math.cos(t * 2.6) * 0.06;
      }

      // 雙耳靈敏抖動
      if (rig.earL && rig.earR) {
        const twitch = Math.sin(t * 2.9) > 0.86 ? Math.sin(t * 30) * 0.17 : 0;
        const alertPitch = state.isListening || state.isSpeaking ? 0.1 : 0;
        rig.earL.rotation.z = 0.22 + twitch;
        rig.earL.rotation.x = alertPitch;
        rig.earR.rotation.z = -0.22 - twitch * 0.72;
        rig.earR.rotation.x = alertPitch;
      }

      // 頭部轉向講話者／玩家並微歪頭傾聽
      if (rig.head) {
        let hYaw = Math.sin(t * 1.05) * 0.18;
        let hRoll = state.isListening ? 0.16 + Math.sin(t * 1.5) * 0.05 : Math.sin(t * 0.85) * 0.05;
        let hPitch = state.isListening ? -0.12 + Math.sin(t * 2.4) * 0.06 : Math.sin(t * 1.7) * 0.05;
        if (state.lookAtPos && !isMoving) {
          const dx = state.lookAtPos.x - group.position.x;
          const dz = state.lookAtPos.z - group.position.z;
          if (dx * dx + dz * dz > 0.04) {
            let rel = Math.atan2(dx, dz) - group.rotation.y;
            while (rel > Math.PI) rel -= Math.PI * 2;
            while (rel < -Math.PI) rel += Math.PI * 2;
            hYaw = THREE.MathUtils.clamp(rel, -0.82, 0.82);
          }
        }
        rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, hYaw, lerpF);
        rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, hPitch, lerpF);
        rig.head.rotation.z = THREE.MathUtils.lerp(rig.head.rotation.z, hRoll, lerpF);
      }

      // 自然眨眼
      let blinkAmt = 0;
      if (this.ambientTime >= rig.nextBlinkAt) {
        rig.blinkEndAt = this.ambientTime + 0.16;
        rig.nextBlinkAt = this.ambientTime + 2.6 + Math.random() * 3.4;
      }
      if (this.ambientTime < rig.blinkEndAt) {
        blinkAmt = Math.sin(((rig.blinkEndAt - this.ambientTime) / 0.16) * Math.PI);
      }
      if (rig.lidL && rig.lidR) {
        rig.lidL.scale.y = Math.max(0.01, blinkAmt * 1.25);
        rig.lidR.scale.y = Math.max(0.01, blinkAmt * 1.25);
      }

      // 輕鳴／聞光時的下顎開合
      if (rig.jaw) {
        const jawOpen = state.isSpeaking
          ? 0.14 + Math.abs(Math.sin(t * 10.2)) * 0.24
          : Math.sin(t * 2.1) > 0.92
            ? 0.06
            : 0;
        rig.jaw.rotation.x = THREE.MathUtils.lerp(rig.jaw.rotation.x, jawOpen, Math.min(1, dt * 14));
      }
      return;
    }

    // 1) 呼吸與自然重心起伏（不再僵硬站著不動）
    const isMoving = !!state.isMoving;
    const spd = state.speed ?? speed;
    const breathAmp = isSleeping ? 0.028 : state.isSpeaking ? 0.022 : 0.017;
    if (rig.upper) {
      const baseY = rig.upper.userData.baseY ?? (rig.upper.userData.baseY = rig.upper.position.y);
      rig.upper.position.y = baseY + Math.sin(t * (isSleeping ? 1.3 : 2.35)) * breathAmp;
    }

    // 2) 計算目標轉頭角度（讓講話者與聽話者彼此眼神交流）
    let targetHeadYaw = Math.sin(t * 0.85) * 0.14;
    let targetHeadPitch = Math.sin(t * 1.45) * 0.05;
    let targetHeadRoll = Math.sin(t * 0.72) * 0.04;
    let targetBodyPitch = Math.sin(t * 1.15) * 0.02;
    let targetBodyRoll = Math.sin(t * 0.82) * 0.025;
    let targetBodyY = isMoving ? Math.abs(Math.sin(t * 7.2 * spd)) * 0.045 : Math.sin(t * 1.65) * 0.008;

    if (state.lookAtPos && !isSleeping && !isMoving) {
      const dx = state.lookAtPos.x - group.position.x;
      const dz = state.lookAtPos.z - group.position.z;
      if (dx * dx + dz * dz > 0.04) {
        const desiredWorldYaw = Math.atan2(dx, dz);
        let relYaw = desiredWorldYaw - group.rotation.y;
        while (relYaw > Math.PI) relYaw -= Math.PI * 2;
        while (relYaw < -Math.PI) relYaw += Math.PI * 2;
        targetHeadYaw = THREE.MathUtils.clamp(relYaw, -0.78, 0.78);
        // 講話或聽話時，讓身體也微微朝向對方（但避免打斷坐在椅子上的角色）
        if (Math.abs(relYaw) > 0.25 && rig.charType !== 'oldlady') {
          group.rotation.y += THREE.MathUtils.clamp(relYaw, -0.9, 0.9) * Math.min(1, dt * 2.4);
          targetHeadYaw = THREE.MathUtils.clamp(relYaw * 0.35, -0.55, 0.55);
        }
      }
    }

    // 3) 目標手臂動作、表情與嘴型
    let targetMouth = 0;
    let targetBrowY = 0;
    let targetBrowTilt = 0;
    let targetArmLX = Math.sin(t * 1.55) * 0.085;
    let targetArmLZ = -0.05 - Math.abs(Math.sin(t * 1.1)) * 0.04;
    let targetArmRX = -Math.sin(t * 1.4) * 0.085;
    let targetArmRZ = 0.05 + Math.abs(Math.sin(t * 1.05)) * 0.04;

    // 角色個性待機小動作
    if (rig.charType === 'shengui') {
      targetArmRX = -0.34 + Math.sin(t * 1.65) * 0.075; // 提燈輕晃
      targetArmRZ = 0.08;
    } else if (rig.charType === 'yanniang') {
      targetArmLX = -0.14 + Math.sin(t * 1.45) * 0.065;
      targetArmRX = -0.14 + Math.cos(t * 1.45) * 0.065;
      targetBodyRoll = Math.sin(t * 0.95) * 0.032;
    } else if (rig.charType === 'mosheng') {
      targetArmLX = -0.1 + Math.sin(t * 1.8) * 0.055;
      targetBodyPitch = 0.04 + Math.sin(t * 1.3) * 0.015;
    } else if (rig.charType === 'man') {
      targetHeadRoll = Math.sin(t * 0.55) * 0.03;
      targetArmLX = 0.04;
      targetArmRX = 0.04;
    }

    const mood = state.mood ?? 'neutral';

    if (isSleeping) {
      targetMouth = 0.14 + Math.sin(t * 1.3) * 0.1;
      targetHeadPitch = 0.12;
    } else if (state.isSpeaking) {
      // 講話中：生動嘴型開合（模擬音節起伏與換氣停頓）
      const cadence = 0.5 + 0.5 * Math.sin(t * 11.5);
      const syllable = 0.5 + 0.5 * Math.sin(t * 18.2 + Math.sin(t * 3.1));
      const pause = Math.sin(t * 2.4) > -0.68 ? 1.0 : 0.12;
      targetMouth = Math.max(0.08, (0.3 + cadence * 0.48 + syllable * 0.34) * pause);

      // 講話者頭部點動、身體前傾與生動雙手手勢
      targetHeadPitch = -0.05 + Math.sin(t * 4.4) * 0.11;
      targetHeadRoll += Math.sin(t * 2.6) * 0.09;
      targetBodyPitch = 0.07 + Math.sin(t * 2.4) * 0.035;
      targetBrowY = 0.0045 + cadence * 0.004;
      targetBrowTilt = mood === 'concerned' ? 0.16 : mood === 'surprised' ? -0.14 : -0.06;

      targetArmRX = -0.58 + Math.sin(t * 4.2) * 0.24;
      targetArmRZ = 0.22 + Math.sin(t * 2.7) * 0.12;
      targetArmLX = -0.34 + Math.cos(t * 3.5) * 0.18;
      targetArmLZ = -0.16 - Math.abs(Math.sin(t * 2.3)) * 0.08;
    } else if (state.isListening) {
      // 聽話者反應：專注凝視講話者、點頭回應、依情緒挑眉/微驚/關心
      targetBodyPitch = 0.045;
      if (mood === 'surprised') {
        targetBrowY = 0.011;
        targetBrowTilt = -0.16;
        targetMouth = 0.34;
        targetHeadPitch = -0.08 + Math.sin(t * 2.0) * 0.04;
        targetArmLX = -0.36;
        targetArmRX = -0.38;
        targetArmLZ = -0.18;
        targetArmRZ = 0.18;
      } else if (mood === 'concerned') {
        targetBrowY = 0.002;
        targetBrowTilt = 0.22;
        targetMouth = 0.08;
        targetHeadPitch = 0.08 + Math.sin(t * 2.1) * 0.04;
        targetHeadRoll = 0.09;
        targetArmLX = -0.22;
        targetArmRX = -0.22;
      } else if (mood === 'warm') {
        targetBrowY = 0.004;
        targetBrowTilt = -0.05;
        targetMouth = 0.04;
        targetHeadPitch = Math.sin(t * 3.1) * 0.1; // 溫柔點頭贊同
        targetHeadRoll = Math.sin(t * 1.4) * 0.06;
      } else if (mood === 'curious') {
        targetBrowY = 0.007;
        targetBrowTilt = -0.08;
        targetHeadRoll = 0.14 + Math.sin(t * 1.2) * 0.05; // 歪頭傾聽
        targetHeadPitch = -0.03 + Math.sin(t * 2.4) * 0.06;
      } else {
        // 自然回應點頭
        targetHeadPitch = Math.sin(t * 2.6) > 0.45 ? 0.11 : -0.02;
        targetBrowY = 0.002;
      }
    }

    if (isMoving) {
      const swing = Math.sin(t * 7.4 * spd) * 0.38;
      targetArmLX = swing;
      targetArmRX = -swing * 0.78;
      targetBodyPitch = 0.065;
      targetHeadPitch = 0.03 + Math.sin(t * 3.7 * spd) * 0.03;
    }

    // 平滑插值所有骨架關節，避免動作抽動
    rig.smoothHeadYaw = THREE.MathUtils.lerp(rig.smoothHeadYaw, targetHeadYaw, lerpF);
    rig.smoothHeadPitch = THREE.MathUtils.lerp(rig.smoothHeadPitch, targetHeadPitch, lerpF);
    rig.smoothHeadRoll = THREE.MathUtils.lerp(rig.smoothHeadRoll, targetHeadRoll, lerpF);
    rig.smoothBodyPitch = THREE.MathUtils.lerp(rig.smoothBodyPitch, targetBodyPitch, lerpF);
    rig.smoothBodyRoll = THREE.MathUtils.lerp(rig.smoothBodyRoll, targetBodyRoll, lerpF);
    rig.smoothBodyY = THREE.MathUtils.lerp(rig.smoothBodyY, targetBodyY, lerpF);
    rig.smoothMouth = THREE.MathUtils.lerp(rig.smoothMouth, targetMouth, Math.min(1, dt * 16));
    rig.smoothBrowY = THREE.MathUtils.lerp(rig.smoothBrowY, targetBrowY, lerpF);
    rig.smoothBrowTilt = THREE.MathUtils.lerp(rig.smoothBrowTilt, targetBrowTilt, lerpF);
    rig.smoothArmLX = THREE.MathUtils.lerp(rig.smoothArmLX, targetArmLX, lerpF);
    rig.smoothArmLZ = THREE.MathUtils.lerp(rig.smoothArmLZ, targetArmLZ, lerpF);
    rig.smoothArmRX = THREE.MathUtils.lerp(rig.smoothArmRX, targetArmRX, lerpF);
    rig.smoothArmRZ = THREE.MathUtils.lerp(rig.smoothArmRZ, targetArmRZ, lerpF);

    if (rig.body) {
      rig.body.position.y = rig.smoothBodyY;
      rig.body.rotation.z = rig.smoothBodyRoll;
    }
    if (rig.upper) {
      rig.upper.rotation.x = rig.smoothBodyPitch;
      rig.upper.rotation.y = THREE.MathUtils.clamp(rig.smoothHeadYaw * 0.28, -0.25, 0.25);
    }
    if (rig.head) {
      rig.head.rotation.y = rig.smoothHeadYaw;
      rig.head.rotation.x = rig.smoothHeadPitch;
      rig.head.rotation.z = rig.smoothHeadRoll;
    }
    if (rig.armL && rig.armR) {
      rig.armL.rotation.x = rig.smoothArmLX;
      rig.armL.rotation.z = rig.smoothArmLZ;
      rig.armR.rotation.x = rig.smoothArmRX;
      rig.armR.rotation.z = rig.smoothArmRZ;
    }
    if (rig.sashTail) {
      rig.sashTail.rotation.x = isMoving
        ? 0.28 + Math.sin(t * 8.2) * 0.14
        : Math.sin(t * 2.0) * 0.09 + (state.isSpeaking ? 0.08 : 0);
    }

    // 4) 眉毛高度與角度反應
    if (rig.browL && rig.browR) {
      rig.browL.position.y = 0.035 + rig.smoothBrowY;
      rig.browR.position.y = 0.035 + rig.smoothBrowY;
      rig.browL.rotation.z = 0.06 - rig.smoothBrowTilt;
      rig.browR.rotation.z = -0.06 + rig.smoothBrowTilt;
    }

    // 5) 自然眨眼動畫（每 2.4～5.4 秒眨眼一次，睡覺時閉眼）
    let blinkAmt = 0;
    if (isSleeping) {
      blinkAmt = 1;
    } else {
      if (this.ambientTime >= rig.nextBlinkAt) {
        rig.blinkEndAt = this.ambientTime + 0.14;
        rig.nextBlinkAt = this.ambientTime + 2.4 + Math.random() * 3.0;
      }
      if (this.ambientTime < rig.blinkEndAt) {
        const rem = (rig.blinkEndAt - this.ambientTime) / 0.14;
        blinkAmt = Math.sin(rem * Math.PI);
      } else if (state.isListening && mood === 'warm') {
        blinkAmt = 0.2;
      }
    }
    if (rig.lidL && rig.lidR) {
      rig.lidL.scale.y = Math.max(0.01, blinkAmt * 1.15);
      rig.lidR.scale.y = Math.max(0.01, blinkAmt * 1.15);
    }

    // 6) 講話嘴唇開合與牙齒微露
    if (rig.mouthOpen && rig.lipUpper && rig.lipLower && rig.teeth) {
      const m = rig.smoothMouth;
      rig.mouthOpen.scale.set(
        0.92 + (state.isSpeaking ? Math.sin(t * 9.5) * 0.14 : 0) + (mood === 'surprised' ? -0.18 : 0),
        0.12 + m * 1.15,
        0.44
      );
      rig.lipUpper.position.y = 0.004 + m * 0.009;
      rig.lipLower.position.y = -0.005 - m * 0.012;
      rig.teeth.scale.y = m > 0.28 ? Math.min(1.0, (m - 0.24) * 1.9) : 0.01;
      rig.teeth.position.y = 0.006 + m * 0.004;
    }
  }

  private ambientFrame = 0;

  updateAmbient(dt: number, skipGroups?: Set<THREE.Object3D>): void {
    this.ambientTime += dt;
    this.ambientFrame++;
    if (this.cloudLayer) {
      this.cloudLayer.rotation.y += dt * 0.008;
    }
    if (this.waterBumpMat?.bumpMap) {
      this.waterBumpMat.bumpMap.offset.x += dt * 0.025;
      this.waterBumpMat.bumpMap.offset.y += dt * 0.012;
    }
    // 遞迴掃描所有子物件（包含坐在老屋內的老太太等），確保場景中每個人物都不僵硬
    this.dynamicGroup.traverse((child) => {
      if (child.userData?.animRig && (!skipGroups || !skipGroups.has(child))) {
        const rig = child.userData.animRig as CharacterAnimRig;
        if (rig.lastUpdatedFrame !== this.ambientFrame) {
          rig.lastUpdatedFrame = this.ambientFrame;
          this.animateCharacter(child as THREE.Group, false, 1, dt);
        }
      }
    });
  }

  /**
   * 擬真《山海經》朏朏小獸（形如狸、白尾）
   * - 程式化方向性毛皮 PBR 貼圖（map + bumpMap）、柔和乳白胸毛與腹毛
   * - 四肢多關節骨骼（肩／臀／腿／肉墊爪）支援對角小跑步態
   * - 立體貓狸吻部、口套、濕潤粉黑鼻頭、可動下顎、6 根細鬚
   * - 玻璃質感琥珀金豎瞳貓眼 + 眨眼眼皮
   * - 雙層耳殼（粉嫩耳內 + 耳尖深色猞猁耳毛）
   * - 三節柔順連結蓬鬆白尾（自然 S 型波浪擺動）
   */
  createFeifei(): THREE.Group {
    const g = new THREE.Group();

    const slateFurTex = this.textures.getAnimalFurTexture('#5f6b75', '#8b99a5', '#323c46');
    const creamFurTex = this.textures.getAnimalFurTexture('#dce3e8', '#f5f8fa', '#b7c2cc');
    const whiteTailTex = this.textures.getAnimalFurTexture('#eef3f7', '#ffffff', '#cad6e0');

    const furMat = new THREE.MeshStandardMaterial({
      map: slateFurTex,
      bumpMap: slateFurTex,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.02,
    });
    const darkFurMat = new THREE.MeshStandardMaterial({
      map: slateFurTex,
      color: 0x3b444d,
      roughness: 0.9,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      map: creamFurTex,
      bumpMap: creamFurTex,
      bumpScale: 0.014,
      roughness: 0.84,
    });
    const tailWhiteMat = new THREE.MeshStandardMaterial({
      map: whiteTailTex,
      bumpMap: whiteTailTex,
      bumpScale: 0.016,
      emissive: 0x223344,
      emissiveIntensity: 0.45,
      roughness: 0.72,
    });
    const pawPadMat = new THREE.MeshStandardMaterial({ color: 0x2b292c, roughness: 0.65 });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xd9a8a4, roughness: 0.78 });
    const noseMat = new THREE.MeshPhysicalMaterial({
      color: 0x3d2e30,
      roughness: 0.22,
      clearcoat: 0.85,
    });
    const eyeMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.getCatEyeTexture(),
      roughness: 0.06,
      clearcoat: 1.0,
      emissive: 0x6e4e18,
      emissiveIntensity: 0.45,
    });
    const whiskerMat = new THREE.MeshBasicMaterial({
      color: 0xf2f5f8,
      transparent: true,
      opacity: 0.82,
    });

    // 貼地柔化陰影盤
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 18),
      new THREE.MeshBasicMaterial({ color: 0x05090c, transparent: true, opacity: 0.42, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.scale.set(0.88, 1.45, 1);
    shadowDisc.position.y = 0.012;
    g.add(shadowDisc);

    // 主軀幹群組（肩部 → 拱背腰身 → 豐滿後臀 → 蓬鬆胸毛）
    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.265;
    g.add(bodyGroup);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 14), furMat);
    chest.scale.set(0.86, 0.88, 1.12);
    chest.position.set(0, 0.01, 0.13);
    chest.castShadow = true;

    const spineMid = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 14), furMat);
    spineMid.scale.set(0.82, 0.8, 1.42);
    spineMid.position.set(0, 0.018, -0.02);
    spineMid.castShadow = true;

    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 14), furMat);
    rump.scale.set(0.88, 0.86, 1.08);
    rump.position.set(0, 0.012, -0.175);
    rump.castShadow = true;

    // 乳白色軟肚與蓬鬆胸領（圍脖絨毛）
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), creamMat);
    belly.scale.set(0.76, 0.62, 1.9);
    belly.position.set(0, -0.045, -0.02);

    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), creamMat);
    ruff.scale.set(0.95, 0.85, 0.72);
    ruff.position.set(0, 0.02, 0.22);
    bodyGroup.add(chest, spineMid, rump, belly, ruff);

    // 脖頸
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.11, 14), furMat);
    neck.position.set(0, 0.095, 0.22);
    neck.rotation.x = 0.42;
    bodyGroup.add(neck);

    // 建立寫實四肢（大腿/肩肌 + 細小腿 + 白襪爪墊）
    const buildLeg = (x: number, z: number, isBack: boolean) => {
      const hip = new THREE.Group();
      hip.position.set(x, isBack ? -0.015 : -0.02, z);

      const upper = new THREE.Mesh(
        new THREE.SphereGeometry(isBack ? 0.068 : 0.052, 12, 10),
        furMat
      );
      upper.scale.set(0.74, 1.25, isBack ? 1.08 : 0.9);
      upper.position.set(0, -0.055, isBack ? -0.01 : 0);
      upper.castShadow = true;

      const lower = new THREE.Mesh(
        new THREE.CylinderGeometry(isBack ? 0.036 : 0.031, 0.026, 0.15, 10),
        furMat
      );
      lower.position.set(0, -0.155, isBack ? 0.008 : 0.004);
      lower.rotation.x = isBack ? 0.12 : -0.05;
      lower.castShadow = true;

      // 乳白毛襪爪部
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), creamMat);
      paw.scale.set(0.92, 0.56, 1.32);
      paw.position.set(0, -0.23, 0.026);

      // 細緻腳趾弧線
      for (const tx of [-0.016, 0, 0.016]) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), pawPadMat);
        toe.scale.set(0.85, 0.65, 1.1);
        toe.position.set(tx, -0.242, 0.058);
        hip.add(toe);
      }

      hip.add(upper, lower, paw);
      return hip;
    };

    const legFL = buildLeg(-0.088, 0.165, false);
    const legFR = buildLeg(0.088, 0.165, false);
    const legBL = buildLeg(-0.095, -0.165, true);
    const legBR = buildLeg(0.095, -0.165, true);
    bodyGroup.add(legFL, legFR, legBL, legBR);

    // 寫實貓狸頭部
    const head = new THREE.Group();
    head.position.set(0, 0.16, 0.285);
    bodyGroup.add(head);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.108, 20, 16), furMat);
    cranium.scale.set(1.06, 0.9, 1.05);
    cranium.castShadow = true;
    head.add(cranium);

    // 兩側頰毛（增加毛茸茸動物臉龐立體感）
    const cheekGeo = new THREE.ConeGeometry(0.052, 0.088, 10);
    const cheekL = new THREE.Mesh(cheekGeo, creamMat);
    cheekL.position.set(-0.092, -0.025, 0.018);
    cheekL.rotation.set(0.18, 0.2, 1.38);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.092;
    cheekR.rotation.set(0.18, -0.2, -1.38);
    head.add(cheekL, cheekR);

    // 額頭深色 M 字狸貓額紋
    for (const [fx, rot] of [
      [-0.022, 0.24],
      [0, 0],
      [0.022, -0.24],
    ] as const) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.05, 0.008), darkFurMat);
      stripe.position.set(fx, 0.068, 0.085);
      stripe.rotation.set(-0.52, 0, rot);
      head.add(stripe);
    }

    // 吻部 / 鼻樑 / 口套 / 濕潤鼻頭
    const bridge = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), furMat);
    bridge.scale.set(0.85, 0.68, 1.4);
    bridge.position.set(0, -0.004, 0.09);
    head.add(bridge);

    const muzzleL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), creamMat);
    muzzleL.scale.set(1.05, 0.82, 0.95);
    muzzleL.position.set(-0.021, -0.032, 0.116);
    const muzzleR = muzzleL.clone();
    muzzleR.position.x = 0.021;
    head.add(muzzleL, muzzleR);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), noseMat);
    nose.scale.set(1.18, 0.78, 0.72);
    nose.position.set(0, -0.018, 0.136);
    head.add(nose);

    // 可動小下顎（輕鳴或聞光時張開）
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.045, 0.095);
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), creamMat);
    chin.scale.set(1.05, 0.56, 1.0);
    chin.position.set(0, -0.006, 0.018);
    jaw.add(chin);
    head.add(jaw);

    // 6 根細長彎曲貓鬚（左右各 3 根）
    const whiskerGeo = new THREE.CylinderGeometry(0.0011, 0.0005, 0.11, 4);
    whiskerGeo.rotateZ(Math.PI / 2);
    [-1, 1].forEach((side) => {
      [-0.14, 0.0, 0.16].forEach((pitch, idx) => {
        const w = new THREE.Mesh(whiskerGeo, whiskerMat);
        w.position.set(side * 0.072, -0.028 - idx * 0.004, 0.112);
        w.rotation.y = side * -0.26;
        w.rotation.z = side * pitch;
        head.add(w);
      });
    });

    // 玻璃感琥珀金豎瞳貓眼 + 可眨眼皮（SphereGeometry u=0.5 位於 +X，故繞 Y 轉 -Math.PI/2 朝向 +Z）
    const eyeGeo = new THREE.SphereGeometry(0.025, 16, 14);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.048, 0.018, 0.088);
    eyeL.rotation.y = -Math.PI / 2 + 0.3;
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.048, 0.018, 0.088);
    eyeR.rotation.y = -Math.PI / 2 - 0.3;
    head.add(eyeL, eyeR);

    const lidMat = new THREE.MeshStandardMaterial({ color: 0x5d6872, roughness: 0.8 });
    const lidGeo = new THREE.BoxGeometry(0.036, 0.034, 0.02);
    const lidL = new THREE.Mesh(lidGeo, lidMat);
    lidL.position.set(-0.052, 0.021, 0.104);
    lidL.rotation.y = -0.36;
    lidL.scale.y = 0.01;
    const lidR = new THREE.Mesh(lidGeo, lidMat);
    lidR.position.set(0.052, 0.021, 0.104);
    lidR.rotation.y = 0.36;
    lidR.scale.y = 0.01;
    head.add(lidL, lidR);

    // 雙層尖耳（外灰絨 + 粉嫩耳窩 + 白絨 + 深色猞猁耳尖毛）
    const buildEar = (side: -1 | 1) => {
      const ear = new THREE.Group();
      ear.position.set(side * 0.068, 0.072, -0.005);
      ear.rotation.z = side * -0.22;

      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.115, 10), furMat);
      outer.scale.set(0.86, 1.0, 0.56);
      outer.position.y = 0.052;
      outer.castShadow = true;

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.086, 8), innerEarMat);
      inner.scale.set(0.8, 1.0, 0.35);
      inner.position.set(0, 0.044, 0.016);

      const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), creamMat);
      fluff.scale.set(0.9, 1.1, 0.5);
      fluff.position.set(0, 0.024, 0.021);

      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.042, 6), darkFurMat);
      tuft.position.set(0, 0.122, 0);

      ear.add(outer, inner, fluff, tuft);
      return ear;
    };

    const eL = buildEar(-1);
    const eR = buildEar(1);
    head.add(eL, eR);

    // 三節柔順連結蓬鬆白尾（由灰根漸變到微光雪白尾尖）
    const tailSeg1 = new THREE.Group();
    tailSeg1.position.set(0, 0.055, -0.255);
    const ts1Mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.19, 12), furMat);
    ts1Mesh.position.set(0, 0.08, -0.07);
    ts1Mesh.rotation.x = -0.68;
    ts1Mesh.castShadow = true;
    tailSeg1.add(ts1Mesh);

    const tailSeg2 = new THREE.Group();
    tailSeg2.position.set(0, 0.145, -0.13);
    const ts2Mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.21, 12), creamMat);
    ts2Mesh.position.set(0, 0.095, -0.03);
    ts2Mesh.rotation.x = -0.26;
    ts2Mesh.castShadow = true;
    tailSeg2.add(ts2Mesh);

    const tailSeg3 = new THREE.Group();
    tailSeg3.position.set(0, 0.19, -0.05);
    const ts3Mesh = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), tailWhiteMat);
    ts3Mesh.scale.set(0.86, 1.85, 0.9);
    ts3Mesh.position.set(0, 0.11, -0.01);
    ts3Mesh.rotation.x = 0.18;
    tailSeg3.add(ts3Mesh);

    tailSeg2.add(tailSeg3);
    tailSeg1.add(tailSeg2);
    bodyGroup.add(tailSeg1);

    const rig: CharacterAnimRig = {
      charType: 'feifei',
      body: bodyGroup,
      head,
      jaw,
      lidL,
      lidR,
      tail: tailSeg1,
      tailSeg2,
      tailSeg3,
      legFL,
      legFR,
      legBL,
      legBR,
      earL: eL,
      earR: eR,
      phase: Math.random() * Math.PI * 2,
      nextBlinkAt: 1.8 + Math.random() * 2.5,
      blinkEndAt: 0,
      smoothHeadYaw: 0,
      smoothHeadPitch: 0,
      smoothHeadRoll: 0,
      smoothBodyPitch: 0,
      smoothMouth: 0,
      smoothBrowY: 0,
      smoothBrowTilt: 0,
      smoothArmLX: 0,
      smoothArmLZ: 0,
      smoothArmRX: 0,
      smoothArmRZ: 0,
      smoothBodyY: 0,
      smoothBodyRoll: 0,
      lastUpdatedFrame: -1,
    };
    g.userData.animRig = rig;
    return g;
  }

  /**
   * 建構第 2～54 關寫實多樣化 3D 舞台
   */
  buildStageForEpisode(epData: EpisodeData, gs: GameState): StageRefs {
    this.clearDynamicScene();
    const themes: Record<string, { bg: number; fog: number; mtn: number }> = {
      唐代: { bg: 0x081513, fog: 0.022, mtn: 0x10211c },
      清代: { bg: 0x0a1622, fog: 0.021, mtn: 0x111f2d },
      現代: { bg: 0x160c24, fog: 0.019, mtn: 0x1f1230 },
      世界: { bg: 0x1d150c, fog: 0.02, mtn: 0x261b10 },
      結局: { bg: 0x1e110b, fog: 0.018, mtn: 0x27150d },
    };
    const theme = themes[epData.era] ?? themes['唐代'];
    this.setAtmosphere(theme.bg, theme.fog, epData.ep >= 53 ? 12 : 2.6);
    this.addDistantMountains(theme.mtn);

    const groundTex = this.textures.getGroundAlbedo(epData.era);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        bumpMap: groundTex,
        bumpScale: 0.06,
        roughness: epData.era === '現代' ? 0.62 : 0.9,
        metalness: epData.era === '現代' ? 0.14 : 0.02,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.dynamicGroup.add(ground);

    const isWaterStage =
      epData.propType === 'bridge' ||
      epData.propType === 'water' ||
      epData.propType === 'boat';
    this.scatterGroundDetails(epData.era, isWaterStage ? -5.6 : undefined);

    const propAnchor = new THREE.Group();
    propAnchor.position.set(0, 0, -4.5);
    this.dynamicGroup.add(propAnchor);

    const leakOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffc86b, transparent: true, opacity: 0.94 })
    );
    leakOrb.position.set(0, 1.38, 0);
    const orbHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({
        map: this.textures.getRadialGlow('#ffb84d'),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    leakOrb.add(orbHalo);
    leakOrb.add(new THREE.PointLight(0xffb84d, 2.6, 13));
    propAnchor.add(leakOrb);

    const p = epData.propType;
    let specialObj: StageRefs['specialObj'] = null;

    if (p === 'roof' || p === 'walls' || p === 'city') {
      const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.getWoodTexture(), roughness: 0.86 });
      const tileMat = new THREE.MeshStandardMaterial({ map: this.textures.getRoofTileTexture(), roughness: 0.78 });
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 3.2, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x3b352e, map: this.textures.getRockTexture(), roughness: 0.9 })
      );
      wall.position.set(0, 1.6, -1.2);
      wall.receiveShadow = true;
      // Foundation plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 1.0), new THREE.MeshStandardMaterial({ color: 0x454541, roughness: 0.92 }));
      plinth.position.set(0, 0.175, -1.2);
      // Timber pillars
      [-2.8, -0.9, 0.9, 2.8].forEach((x) => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 12), woodMat);
        pil.position.set(x, 1.6, -0.95);
        propAnchor.add(pil);
      });
      // Curved tiled eave roof
      const eave = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.6, 4), tileMat);
      eave.scale.set(1.22, 1.0, 0.56);
      eave.rotation.y = Math.PI / 4;
      eave.position.set(0, 3.9, -1.1);
      // Lit lattice window
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 1.5),
        new THREE.MeshBasicMaterial({ map: this.textures.getLatticeWindowTexture() })
      );
      win.position.set(1.85, 1.85, -1.0);
      propAnchor.add(wall, plinth, eave, win);
      specialObj = wall;
    } else if (p === 'tree' || p === 'split_tree') {
      const tree = this.createRealisticTree(p === 'split_tree');
      propAnchor.add(tree);
      specialObj = tree;
    } else if (p === 'salt' || p === 'snow') {
      const f = new THREE.Mesh(
        new THREE.CircleGeometry(7.8, 36),
        new THREE.MeshPhysicalMaterial({
          color: 0xe6eff5,
          roughness: 0.32,
          metalness: 0.08,
          clearcoat: 0.45,
        })
      );
      f.rotation.x = -Math.PI / 2;
      f.position.y = 0.02;
      propAnchor.add(f);
    } else if (p === 'bridge' || p === 'water' || p === 'boat') {
      const bump = this.textures.getWaterBumpTexture();
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0b2538,
        bumpMap: bump,
        bumpScale: 0.14,
        roughness: 0.16,
        metalness: 0.45,
      });
      this.waterBumpMat = waterMat;
      // 海面置於岸線後方（propAnchor.z = -4.5 → 世界座標 z = -6.0 ~ -32.0），確保人物全部站在陸地／岸邊上
      const w = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), waterMat);
      w.rotation.x = -Math.PI / 2;
      w.position.set(0, 0.04, -14.5);

      const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.getWoodTexture(), roughness: 0.8 });
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x4b4a44,
        map: this.textures.getRockTexture(),
        roughness: 0.9,
      });

      // 岸邊石砌駁岸與木質繫船樁（明確分隔陸地與水面）
      const bank = new THREE.Mesh(new THREE.BoxGeometry(58, 0.28, 0.85), stoneMat);
      bank.position.set(0, 0.11, -1.42);
      bank.receiveShadow = true;
      propAnchor.add(bank);

      [-2.8, 2.8].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 10), woodMat);
        post.position.set(px, 0.52, -1.52);
        propAnchor.add(post);
      });
      // 岸邊漁燈
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd280 })
      );
      lamp.position.set(2.8, 1.12, -1.52);
      propAnchor.add(lamp);

      // 小木屋剪影（供第 3 關「海邊小屋」等靠海小屋關卡，置於左側乾燥陸地）
      if (epData.location?.includes('小屋')) {
        const cottage = new THREE.Group();
        const tileMat = new THREE.MeshStandardMaterial({ map: this.textures.getRoofTileTexture(), roughness: 0.78 });
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(3.6, 2.5, 0.34),
          new THREE.MeshStandardMaterial({ color: 0x4a4035, map: this.textures.getRockTexture(), roughness: 0.9 })
        );
        wall.position.set(0, 1.25, 0);
        wall.receiveShadow = true;
        const eave = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.25, 4), tileMat);
        eave.scale.set(1.22, 1.0, 0.58);
        eave.rotation.y = Math.PI / 4;
        eave.position.set(0, 3.05, 0);
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 1.1),
          new THREE.MeshBasicMaterial({ map: this.textures.getLatticeWindowTexture() })
        );
        win.position.set(0.55, 1.45, 0.19);
        cottage.add(wall, eave, win);
        cottage.position.set(-5.4, 0, 0.2);
        propAnchor.add(cottage);
      }

      // Curved wooden sampan boat floating out on the moonlit sea (world z = -8.7)
      const boatGroup = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 3.2, 12, 1, false, 0, Math.PI), woodMat);
      hull.rotation.z = Math.PI / 2;
      hull.rotation.x = Math.PI;
      hull.scale.set(1.0, 1.0, 0.72);
      hull.position.set(0, 0.38, 0);
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.56, 1.4, 14, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.88 })
      );
      canopy.rotation.z = Math.PI / 2;
      canopy.position.set(0, 0.44, 0);
      const bowLamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd280 })
      );
      bowLamp.position.set(-1.4, 0.65, 0);
      const bowHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 1.5),
        new THREE.MeshBasicMaterial({
          map: this.textures.getRadialGlow('#ffd07b'),
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      bowHalo.position.copy(bowLamp.position);
      boatGroup.add(hull, canopy, bowLamp, bowHalo);
      boatGroup.position.set(0.3, 0, -4.2);
      propAnchor.add(w, boatGroup);
      specialObj = boatGroup;
    } else if (p === 'mirror' || p === 'window') {
      const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.getWoodTexture(), roughness: 0.68 });
      const fr = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.4, 0.2), woodMat);
      fr.position.set(0, 1.7, -0.8);
      const gl = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.8),
        new THREE.MeshPhysicalMaterial({
          color: 0xaad0ea,
          transparent: true,
          opacity: 0.52,
          roughness: 0.08,
          metalness: 0.55,
          clearcoat: 1.0,
        })
      );
      gl.position.set(0, 1.7, -0.68);
      propAnchor.add(fr, gl);
      specialObj = gl;
    } else if (p === 'city_lights' || p === 'tower' || p === 'neon') {
      const facadeTex = this.textures.getBuildingFacadeTexture();
      for (let i = -2; i <= 2; i++) {
        const h = 5.4 + Math.abs(i) * 1.65;
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, h, 1.85),
          new THREE.MeshStandardMaterial({
            map: facadeTex,
            emissive: 0x3b2248,
            emissiveMap: facadeTex,
            emissiveIntensity: 0.85,
            roughness: 0.55,
            metalness: 0.22,
          })
        );
        b.position.set(i * 2.85, h / 2, -2.8);
        propAnchor.add(b);
      }
      const lp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.08, 4.6, 10),
        new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.65, roughness: 0.35 })
      );
      lp.position.set(2.3, 2.3, 1.4);
      const bl = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe8a6 })
      );
      bl.position.set(2.3, 4.5, 1.4);
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 2.4),
        new THREE.MeshBasicMaterial({
          map: this.textures.getRadialGlow('#ffd888'),
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.position.copy(bl.position);
      propAnchor.add(lp, bl, halo);
      specialObj = bl;
    } else if (p === 'zhulong') {
      const ridge = new THREE.Mesh(
        new THREE.ConeGeometry(8.8, 5.4, 12),
        new THREE.MeshStandardMaterial({ color: 0x5c2718, map: this.textures.getRockTexture(), roughness: 0.9 })
      );
      ridge.position.set(0, 2.4, -7);
      const eyeL = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0xffd07b })
      );
      const eyeR = eyeL.clone();
      eyeL.position.set(-1.6, 3.6, -3.5);
      eyeR.position.set(1.6, 3.6, -3.5);
      propAnchor.add(ridge, eyeL, eyeR);
      specialObj = { eyeL, eyeR };
    } else if (p === 'globe_finale') {
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 42, 32),
        new THREE.MeshStandardMaterial({
          map: this.textures.getEarthTexture(),
          roughness: 0.58,
          metalness: 0.14,
        })
      );
      earth.position.set(0, 4.8, -6);
      const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(4.42, 32, 24),
        new THREE.MeshBasicMaterial({
          color: 0x7cb9e8,
          transparent: true,
          opacity: 0.16,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
        })
      );
      earth.add(atmosphere);
      propAnchor.add(earth);
      specialObj = earth;
    } else if (p === 'temple' || p === 'pyramid' || p === 'tablet') {
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x7e6b54,
        map: this.textures.getRockTexture(),
        roughness: 0.88,
      });
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 3.6), stoneMat);
      step1.position.set(0, 0.225, -1);
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.45, 2.7), stoneMat);
      step2.position.set(0, 0.675, -1);
      const st = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.25, 1.5), stoneMat);
      st.position.set(0, 2.025, -1);
      propAnchor.add(step1, step2, st);
      specialObj = st;
    }

    const player = this.createCharacter(epData.playerRole || 'aque', gs.shadows.aque);
    player.position.set(0, 0, 3.5);
    this.dynamicGroup.add(player);

    const companions: StageRefs['companions'] = {};
    if (epData.playerRole !== 'shengui') {
      companions.shengui = this.createCharacter('shengui', gs.shadows.shengui);
      companions.shengui.position.set(-2.5, 0, 2.2);
      this.dynamicGroup.add(companions.shengui);
    }
    companions.yanniang = this.createCharacter('yanniang', gs.shadows.yanniang);
    companions.yanniang.position.set(2.5, 0, 2.2);
    companions.mosheng = this.createCharacter('mosheng', gs.shadows.mosheng);
    companions.mosheng.position.set(3.2, 0, 0.2);
    this.dynamicGroup.add(companions.yanniang, companions.mosheng);

    let feifei: THREE.Group | null = null;
    if (epData.ep >= 5 && !epData.noHint) {
      feifei = this.createFeifei();
      feifei.position.set(-0.9, 0, 3.2);
      this.dynamicGroup.add(feifei);
    }

    const npc = this.createCharacter(epData.npcModel || 'npc', epData.npcModel === 'man' ? 0 : 4);
    npc.position.set(0, 0, -2.0);
    this.dynamicGroup.add(npc);

    return { ground, propAnchor, leakOrb, specialObj, player, companions, feifei, npc };
  }

  /**
   * 建立帶有月海紋理與柔和金色月暈的第二個月亮（供序章尾聲與第 1 關升起演出）
   */
  createSecondMoon(): THREE.Group {
    const group = new THREE.Group();
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 36, 32),
      new THREE.MeshBasicMaterial({
        map: this.textures.getMoonAlbedo(),
        color: 0xfff0cc,
        fog: false,
      })
    );
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(25, 25),
      new THREE.MeshBasicMaterial({
        map: this.textures.getRadialGlow('#ffdda0'),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    halo.position.z = -1.2;
    group.add(halo, moon);
    group.userData.halo = halo;
    return group;
  }

  applyCameraDelta(deltaYaw: number, deltaPitch: number, deltaZoom: number): void {
    if (this.camPosOverride && this.camTargetOverride) {
      this.overrideYawOffset += deltaYaw;
      this.overridePitchOffset = THREE.MathUtils.clamp(
        this.overridePitchOffset + deltaPitch,
        -0.55,
        0.95
      );
      if (deltaZoom !== 0) {
        this.overrideZoomScale = THREE.MathUtils.clamp(
          this.overrideZoomScale + deltaZoom * 0.085,
          0.38,
          2.8
        );
      }
    } else {
      this.camYaw += deltaYaw;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + deltaPitch, -0.32, 1.18);
      if (deltaZoom !== 0) {
        this.camDistance = THREE.MathUtils.clamp(this.camDistance + deltaZoom * 0.65, 2.1, 18.0);
      }
    }
  }

  resetCameraView(): void {
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.camDistance = 5.6;
    this.overrideYawOffset = 0;
    this.overridePitchOffset = 0;
    this.overrideZoomScale = 1.0;
  }

  updateCamera(playerPos: THREE.Vector3, dt: number): void {
    if (this.camPosOverride && this.camTargetOverride) {
      const baseOffset = _vecTarget.copy(this.camPosOverride).sub(this.camTargetOverride);
      const dist = Math.max(0.5, baseOffset.length() * this.overrideZoomScale);
      const baseYaw = Math.atan2(baseOffset.x, baseOffset.z) + this.overrideYawOffset;
      const basePitch = THREE.MathUtils.clamp(
        Math.asin(THREE.MathUtils.clamp(baseOffset.y / Math.max(0.001, baseOffset.length()), -1, 1)) +
          this.overridePitchOffset,
        -0.42,
        1.25
      );
      const cosP = Math.cos(basePitch);
      _vecTarget.set(
        this.camTargetOverride.x + Math.sin(baseYaw) * cosP * dist,
        Math.max(0.25, this.camTargetOverride.y + Math.sin(basePitch) * dist),
        this.camTargetOverride.z + Math.cos(baseYaw) * cosP * dist
      );
      const alpha = 1 - Math.exp(-5.0 * dt);
      this.camera.position.lerp(_vecTarget, alpha);
      this.camera.lookAt(this.camTargetOverride);
      return;
    }
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    _vecTarget.set(
      playerPos.x + Math.sin(this.camYaw) * cosP * this.camDistance,
      Math.max(0.28, playerPos.y + 1.15 + sinP * this.camDistance),
      playerPos.z + Math.cos(this.camYaw) * cosP * this.camDistance
    );
    const alpha = 1 - Math.exp(-7.5 * dt);
    this.camera.position.lerp(_vecTarget, alpha);
    _vecLook.set(playerPos.x, playerPos.y + 1.18, playerPos.z);
    this.camera.lookAt(_vecLook);
  }

  lerpAtmosphere(hexA: number, hexB: number, t: number, fogDensity = 0.022): void {
    const col = new THREE.Color(hexA).lerp(new THREE.Color(hexB), THREE.MathUtils.clamp(t, 0, 1));
    const top = col.clone().multiplyScalar(0.42);
    this.scene.background = col;
    this.scene.fog = new THREE.FogExp2(col.getHex(), fogDensity);
    this.skyMat.uniforms.horizonColor.value.copy(col);
    this.skyMat.uniforms.topColor.value.copy(top);
    (this.moonChipMask.material as THREE.MeshBasicMaterial).color.copy(
      col.clone().lerp(top, 0.52)
    );
  }

  /**
   * 建構「唐朝長安 → 清代舊巷 → 現代上海（東方明珠塔）」連續千年穿越大道
   */
  buildChanganToShanghaiRoad(): void {
    this.clearDynamicScene();
    this.setAtmosphere(0x0a1c17, 0.021, 2.5);
    this.addDistantMountains(0x0e241d, 16, 46);

    const tileMat = new THREE.MeshStandardMaterial({
      map: this.textures.getRoofTileTexture(),
      roughness: 0.78,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.getWoodTexture(),
      roughness: 0.82,
    });
    const redPillarMat = new THREE.MeshStandardMaterial({ color: 0x7c2a24, roughness: 0.7 });
    const winMat = new THREE.MeshBasicMaterial({ map: this.textures.getLatticeWindowTexture() });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0x3b444e,
      map: this.textures.getRockTexture(),
      roughness: 0.9,
    });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffc872 });
    const redLanternMat = new THREE.MeshBasicMaterial({ color: 0xf26444 });
    const facadeTex = this.textures.getBuildingFacadeTexture();

    // 1. 三段風格轉換地面
    const tangRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 42),
      new THREE.MeshStandardMaterial({
        map: this.textures.getGroundAlbedo('唐代'),
        roughness: 0.9,
      })
    );
    tangRoad.rotation.x = -Math.PI / 2;
    tangRoad.position.set(0, 0.01, -18);

    const qingRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 34),
      new THREE.MeshStandardMaterial({
        map: this.textures.getGroundAlbedo('清代'),
        roughness: 0.82,
      })
    );
    qingRoad.rotation.x = -Math.PI / 2;
    qingRoad.position.set(0, 0.012, -55);

    const shRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 62),
      new THREE.MeshStandardMaterial({
        map: this.textures.getGroundAlbedo('現代'),
        roughness: 0.45,
        metalness: 0.18,
      })
    );
    shRoad.rotation.x = -Math.PI / 2;
    shRoad.position.set(0, 0.015, -100);
    this.dynamicGroup.add(tangRoad, qingRoad, shRoad);

    // 廣闊兩側基底地面避免露空
    const basePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 220),
      new THREE.MeshStandardMaterial({ color: 0x0b1615, roughness: 0.95 })
    );
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.position.set(0, -0.02, -70);
    this.dynamicGroup.add(basePlane);

    // 2. 唐代・長安坊市（z = -3 到 -36）
    for (let i = 0; i < 6; i++) {
      const z = -4 - i * 5.8;
      for (const side of [-1, 1] as const) {
        const shop = new THREE.Group();
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 3.2, 4.4),
          new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.88 })
        );
        wall.position.y = 1.6;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.5, 4), tileMat);
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1.0, 1.0, 1.25);
        roof.position.y = 3.85;
        const pil1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.1, 8), redPillarMat);
        pil1.position.set(-side * 1.65, 1.55, 1.4);
        const pil2 = pil1.clone();
        pil2.position.z = -1.4;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.3), winMat);
        win.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
        win.position.set(-side * 1.62, 1.8, 0);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), redLanternMat);
        lantern.position.set(-side * 2.0, 2.75, 0);
        shop.add(wall, roof, pil1, pil2, win, lantern);
        shop.position.set(side * 6.0, 0, z);
        this.dynamicGroup.add(shop);
      }
      if (i === 1) {
        // 長安木牌樓橫跨街道
        const arch = new THREE.Group();
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.4, 10), redPillarMat);
        pL.position.set(-4.0, 2.7, z);
        const pR = pL.clone();
        pR.position.x = 4.0;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.52, 0.55), woodMat);
        beam.position.set(0, 4.95, z);
        const topEave = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.35, 1.25), tileMat);
        topEave.position.set(0, 5.45, z);
        const plaque = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.72, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x22201d, emissive: 0x423018 })
        );
        plaque.position.set(0, 4.42, z + 0.15);
        arch.add(pL, pR, beam, topEave, plaque);
        this.dynamicGroup.add(arch);
      }
      if (i % 2 === 0) {
        const tree = this.createRealisticTree(false);
        tree.scale.setScalar(0.85);
        tree.position.set((i % 4 === 0 ? -1 : 1) * 9.5, 0, z - 1.5);
        this.dynamicGroup.add(tree);
      }
    }

    // 3. 清代・石庫門／古鎮舊巷（z = -40 到 -68）
    for (let i = 0; i < 5; i++) {
      const z = -42 - i * 5.6;
      for (const side of [-1, 1] as const) {
        const lane = new THREE.Group();
        const mainWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 4.6), brickMat);
        mainWall.position.y = 1.9;
        // 馬頭牆階梯山牆
        const gable = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.85, 1.2), brickMat);
        gable.position.set(0, 4.1, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.18, 4.8), tileMat);
        cap.position.y = 3.86;
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8), lanternMat);
        lamp.position.set(-side * 1.68, 2.55, 0.8);
        lane.add(mainWall, gable, cap, lamp);
        lane.position.set(side * 5.6, 0, z);
        this.dynamicGroup.add(lane);
      }
    }

    // 4. 現代・上海大道與高樓天際線（z = -72 到 -126）
    for (let i = 0; i < 12; i++) {
      const z = -74 - i * 4.5;
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 1.9),
        new THREE.MeshBasicMaterial({ color: 0xe8d08a, transparent: true, opacity: 0.72 })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.03, z);
      this.dynamicGroup.add(dash);
    }

    for (let i = 0; i < 7; i++) {
      const z = -74 - i * 7.2;
      for (const side of [-1, 1] as const) {
        const h = 11 + ((i * 3 + (side > 0 ? 2 : 0)) % 5) * 4.2;
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(4.6, h, 4.2),
          new THREE.MeshStandardMaterial({
            map: facadeTex,
            emissive: side > 0 ? 0x2a1840 : 0x16243d,
            emissiveMap: facadeTex,
            emissiveIntensity: 0.92,
            roughness: 0.35,
            metalness: 0.38,
          })
        );
        tower.position.set(side * 8.2, h / 2, z);
        this.dynamicGroup.add(tower);

        // 現代路燈
        if (i % 2 === 0) {
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.08, 4.4, 8),
            new THREE.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.65, roughness: 0.35 })
          );
          pole.position.set(side * 3.85, 2.2, z);
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 10, 8),
            new THREE.MeshBasicMaterial({ color: side > 0 ? 0xffe4a6 : 0xbde4ff })
          );
          bulb.position.set(side * 3.55, 4.35, z);
          this.dynamicGroup.add(pole, bulb);
        }
      }
    }

    // 5. 遠方標誌性「東方明珠塔」（z = -126）
    const pearl = new THREE.Group();
    const pearlMetal = new THREE.MeshStandardMaterial({
      color: 0xbac4d4,
      metalness: 0.72,
      roughness: 0.25,
    });
    const pearlPink = new THREE.MeshStandardMaterial({
      color: 0xe66aa8,
      emissive: 0xb83878,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.45,
    });

    // 三柱斜撐底座與核心三柱
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 11, 10), pearlMetal);
      leg.position.set(Math.cos(a) * 2.8, 4.6, Math.sin(a) * 2.8);
      leg.rotation.z = Math.cos(a) * 0.35;
      leg.rotation.x = -Math.sin(a) * 0.35;
      pearl.add(leg);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 16, 10), pearlMetal);
      col.position.set(Math.cos(a) * 1.15, 16, Math.sin(a) * 1.15);
      pearl.add(col);
    }

    const lowerSphere = new THREE.Mesh(new THREE.SphereGeometry(3.1, 24, 20), pearlPink);
    lowerSphere.position.y = 9.5;
    const midSphere = new THREE.Mesh(new THREE.SphereGeometry(2.15, 22, 18), pearlPink);
    midSphere.position.y = 22.8;
    const topSphere = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 14), pearlPink);
    topSphere.position.y = 29.2;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.32, 11, 10), pearlMetal);
    spire.position.y = 35.0;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd2ee })
    );
    beacon.position.y = 40.6;
    const towerGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: this.textures.getRadialGlow('#d870c8'),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    towerGlow.position.set(0, 18, 3.2);
    pearl.add(lowerSphere, midSphere, topSphere, spire, beacon, towerGlow);
    pearl.position.set(0, 0, -124);
    this.dynamicGroup.add(pearl);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.clearDynamicScene();
    this.textures.dispose();
    this.pmremEnv?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
