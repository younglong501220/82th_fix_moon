import * as THREE from 'three';
import { EPISODES_DATA } from './episodesData';
import { GameState } from './GameState';
import { InputManager } from './InputManager';
import { MoonCrafts } from './MoonCrafts';
import { SceneManager, type CharacterMood } from './SceneManager';
import { SoundSynth } from './SoundSynth';
import type {
  ActiveChoiceState,
  CampfireState,
  CharacterCardState,
  CraftType,
  EpisodeData,
  HudSnapshot,
  SettlementState,
  SpeechBubbleState,
  SubtitleState,
} from './types';

interface InteractableItem {
  pos: THREE.Vector3;
  radius: number;
  prompt: string;
  action: () => void;
}

type ObstacleCollider =
  | { kind: 'circle'; x: number; z: number; r: number; ref?: THREE.Object3D }
  | { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number };

const _feifeiTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();

export class GameEngine {
  private sm: SceneManager;
  private sound: SoundSynth;
  private input: InputManager;
  private crafts: MoonCrafts;
  private gs: GameState;
  private onSnapshot: (snap: HudSnapshot) => void;

  private started = false;
  private banner = '序章・空椅子';
  private showLedgerBtn = false;
  private showFeifeiBtn = false;
  private showHelpBtn = false;
  private subtitle: SubtitleState = { visible: false, speaker: '', text: '' };
  private speechBubble: SpeechBubbleState = { visible: false, speaker: '', text: '' };
  private bubbleEl: HTMLElement | null = null;
  private speakerRegistry = new Map<string, THREE.Object3D>();
  private currentMood: CharacterMood = 'neutral';
  private activeAnimatedSet = new Set<THREE.Object3D>();
  private obstacles: ObstacleCollider[] = [];
  private charCard: CharacterCardState = { visible: false, name: '', desc: '' };
  private interactPrompt = '';
  private choice: ActiveChoiceState | null = null;
  private settlement: SettlementState = { open: false, epData: null, isSelfSign: false };
  private campfire: CampfireState = { open: false, epData: null, onNext: null };
  private webglError: string | null = null;

  private chapter: string | null = null;
  private stage = '';
  private playerObj: THREE.Group | null = null;
  private playerPos = new THREE.Vector3();
  private playerSpeed = 4.4;
  private canMove = true;
  private interactables: InteractableItem[] = [];
  private activeInteract: InteractableItem | null = null;
  private lastRunEra = '';

  // Dynamic scene references for Prologue / Ep1 / Generic stages
  private dropOrb: THREE.Mesh | null = null;
  private amberOrb: THREE.Mesh | null = null;
  private longingShadow: THREE.Mesh | null = null;
  private saltCrystal: THREE.Mesh | null = null;
  private blackBox: THREE.Group | null = null;
  private boxLid: THREE.Mesh | null = null;
  private teapot: THREE.Mesh | null = null;
  private bowDone = false;
  private runDistance = 0;
  private readyToStop = false;

  private ep1Aque: THREE.Group | null = null;
  private ep1MoonRoad: THREE.Mesh | null = null;
  private ep1TrailGroup: THREE.Group | null = null;
  private ep1GapBridges: THREE.Mesh[] = [];
  private ep1Shengui: THREE.Group | null = null;
  private ep1GiantShadow: THREE.Group | null = null;
  private shakeCount = 0;
  private secretsSpoken = 0;
  private bridgeStep = 0;

  // Second moon rising cinematic state
  private secondMoonObj: THREE.Group | null = null;
  private secondMoonRiseActive = false;
  private secondMoonRiseProgress = 0;
  private secondMoonTargetY = 27.5;
  private secondMoonStartY = 2.0;

  private activeEpData: EpisodeData | null = null;
  private stepIdx = 0;
  private waitTargetSec = 0;
  private waitElapsed = 0;
  private leakOrb: THREE.Mesh | null = null;
  private propAnchorPos = new THREE.Vector3(0, 0, -4.5);
  private feifei: THREE.Group | null = null;
  private feifeiMoving = false;
  private globeObj: THREE.Object3D | null = null;
  private snowParticles: THREE.Points | null = null;

  private subTimer: number | null = null;
  private charCardTimer: number | null = null;
  private pendingTimers: number[] = [];
  private stageTimer = 0;

  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private lastTime = 0;

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.onSnapshot = onSnapshot;
    this.gs = new GameState();
    this.sound = new SoundSynth();
    try {
      const savedMuted = window.localStorage.getItem('moon82k_muted') === '1';
      this.sound.setMuted(savedMuted);
    } catch {
      // Ignore storage errors
    }
    this.crafts = new MoonCrafts(this.sound);
    this.sm = new SceneManager(container, {
      onContextLost: (msg) => {
        this.webglError = msg;
        this.emit();
      },
      onContextRestored: () => {
        this.webglError = null;
        this.emit();
      },
    });
    this.input = new InputManager(this.sm.renderer.domElement);

    this.input.onInteract = () => this.handleInteract();
    this.input.onCraftStart = () => this.crafts.beginFocus();
    this.input.onCraftCancel = () => this.crafts.cancelFocus();
    this.input.onCraftRelease = (dur) => this.crafts.releaseFocus(dur);
    this.input.onTapCraftTooFast = () => {
      if (this.stage === 'p_03_藏') this.onStartleAmberLight();
    };

    this.crafts.onCraftExecuted = (craft) => this.handleCraftExecuted(craft);
    this.crafts.onFocusInterrupted = (msg) => this.showSubtitle('提示', msg, 2.4);
    this.crafts.onStateChange = () => this.emit();

    // Render an evocative initial moonlit backdrop behind the unlock overlay
    this.buildIdleTitleBackdrop();
    this.lastTime = performance.now();
    this.emit();
    this.scheduleNextFrame();
  }

  private scheduleTimer(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      if (!this.disposed) fn();
    }, ms);
    this.pendingTimers.push(id);
  }

  private clearPendingTimers(): void {
    this.pendingTimers.forEach((id) => window.clearTimeout(id));
    this.pendingTimers = [];
  }

  private emit(): void {
    if (this.disposed) return;
    this.onSnapshot({
      started: this.started,
      banner: this.banner,
      activeCraft: this.crafts.activeCraft,
      craftVisible: this.crafts.craftVisible,
      showLedgerBtn: this.showLedgerBtn,
      showFeifeiBtn: this.showFeifeiBtn,
      showHelpBtn: this.showHelpBtn,
      subtitle: { ...this.subtitle },
      speechBubble: { ...this.speechBubble },
      charCard: { ...this.charCard },
      interactPrompt: this.interactPrompt,
      focus: this.crafts.getFocusState(),
      choice: this.choice ? { ...this.choice } : null,
      settlement: { ...this.settlement },
      campfire: { ...this.campfire },
      completed: [...this.gs.completed],
      shadows: { ...this.gs.shadows },
      palmNote: this.gs.palmNote,
      placedTea10: this.gs.placedTea10,
      rankAnswers: { ...this.gs.rankAnswers },
      ledgerClosedForever: this.gs.ledgerClosedForever,
      muted: this.sound.isMuted(),
      webglError: this.webglError,
    });
  }

  private buildIdleTitleBackdrop(): void {
    this.sm.clearDynamicScene();
    this.sm.setAtmosphere(0x081513, 0.02, 2.6);
    this.sm.addDistantMountains(0x10211c, 16, 32);

    const gTex = this.sm.textures.getGroundAlbedo('prologue');
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({ map: gTex, bumpMap: gTex, bumpScale: 0.06, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.sm.dynamicGroup.add(ground);

    const aque = this.sm.createCharacter('aque', 9);
    aque.position.set(-0.2, 0, -1.2);
    aque.rotation.y = 0.25;
    this.sm.dynamicGroup.add(aque);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffc86b })
    );
    orb.position.set(1.85, 2.2, -3.5);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({
        map: this.sm.textures.getRadialGlow('#ffb84d'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    orb.add(glow);
    orb.add(new THREE.PointLight(0xffb84d, 2.6, 13));
    this.sm.dynamicGroup.add(orb);

    this.sm.camPosOverride = new THREE.Vector3(2.1, 2.0, 4.1);
    this.sm.camTargetOverride = new THREE.Vector3(0.2, 1.4, -2.5);
  }

  startGame(): void {
    this.sound.init();
    this.started = true;
    this.launch('prologue');
  }

  setOnTogglePalm(cb: () => void): void {
    this.input.onTogglePalm = cb;
  }

  setBubbleElement(el: HTMLElement | null): void {
    this.bubbleEl = el;
  }

  updatePalmNote(value: string): void {
    this.gs.palmNote = value;
    this.gs.save();
    this.emit();
  }

  toggleMute(): void {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    try {
      window.localStorage.setItem('moon82k_muted', next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    if (!next) {
      this.sound.playBell(880);
    }
    this.emit();
  }

  exportSaveJSON(): string {
    return JSON.stringify(this.gs.toJSON(), null, 2);
  }

  importSaveJSON(jsonText: string): { ok: boolean; message: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, message: '無法解析 JSON，請確認檔案內容完整。' };
    }
    const res = this.gs.importFromJSON(parsed);
    if (!res.ok) {
      return { ok: false, message: res.error };
    }
    if (this.playerObj?.userData.shadowStack) {
      const roleKey = this.activeEpData?.playerRole;
      const layerCount =
        roleKey === 'shengui' || roleKey === 'yanniang' || roleKey === 'mosheng'
          ? this.gs.shadows[roleKey]
          : this.gs.shadows.aque;
      this.sm.setShadowLayerCount(this.playerObj.userData.shadowStack as THREE.Group, layerCount);
    }
    this.syncTopButtons(this.activeEpData?.ep ?? 0);
    this.sound.playBell(880);
    this.emit();
    return {
      ok: true,
      message: `已匯入存檔：目前完成 ${this.gs.completed.length} / 54 關。`,
    };
  }

  setJoystick(x: number, z: number): void {
    this.input.setJoystick(x, z);
  }

  zoomCamera(delta: number): void {
    this.sm.applyCameraDelta(0, 0, delta);
  }

  resetCamera(): void {
    this.sm.resetCameraView();
  }

  triggerCraftDown(): void {
    this.input.triggerCraftDown();
  }

  triggerCraftUp(): void {
    this.input.triggerCraftUp();
  }

  triggerInteract(): void {
    this.input.triggerInteract();
  }

  setHelpHold(holding: boolean): void {
    this.input.setHelpHold(holding);
  }

  useFeifeiSniff(): void {
    if (!this.activeEpData) {
      this.showSubtitle('朏朏', '朏朏聞著微弱的漏光，朝那邊搖了搖白尾巴。', 3.0);
      return;
    }
    if (this.activeEpData.noHint) return;
    const step = this.activeEpData.steps?.[this.stepIdx];
    if (!step) return;
    this.sound.playBell(1318);
    const prompt = 'prompt' in step && step.prompt ? step.prompt : '朏朏把鼻子貼在發光處等你過去看。';
    this.showSubtitle('朏朏聞光', prompt, 3.4);
  }

  triggerHelpMe(): void {
    this.sound.playBell(987);
    if (this.activeEpData?.ep === 53 && this.activeEpData.steps?.[this.stepIdx]?.type === 'help_call') {
      this.advanceGenericStep();
    } else {
      this.showSubtitle('夥伴', '沈規、鹽娘與墨生站在你身旁點了點頭，我們都在。', 2.8);
    }
  }

  closeSettlement(): void {
    this.settlement = { open: false, epData: null, isSelfSign: false };
    this.emit();
  }

  openCampfireFromSettlement(onOpenBox: () => void): void {
    const epData = this.settlement.epData;
    this.settlement = { open: false, epData: null, isSelfSign: false };
    if (!epData) {
      this.emit();
      return;
    }
    this.campfire = {
      open: true,
      epData,
      onNext: () => {
        this.campfire = { open: false, epData: null, onNext: null };
        if (epData.ep + 1 <= 54) {
          this.launch(epData.ep + 1);
        } else {
          onOpenBox();
        }
      },
    };
    this.emit();
  }

  answerRankQuestion(rank: string, answer: string): void {
    this.gs.rankAnswers[rank] = answer;
    this.gs.save();
    this.emit();
  }

  campfireSleep(): void {
    (['aque', 'shengui', 'yanniang', 'mosheng'] as const).forEach((k) => {
      this.gs.shadows[k] = Math.min(9, this.gs.shadows[k] + 1);
    });
    this.gs.save();
    const next = this.campfire.onNext;
    this.campfire = { open: false, epData: null, onNext: null };
    this.emit();
    next?.();
  }

  campfireErrandContinue(): void {
    const next = this.campfire.onNext;
    this.campfire = { open: false, epData: null, onNext: null };
    this.emit();
    next?.();
  }

  private syncTopButtons(epNum: number): void {
    this.showLedgerBtn = epNum >= 25 && !this.gs.ledgerClosedForever;
    this.showHelpBtn = epNum >= 24;
    const epObj = EPISODES_DATA.find((e) => e.ep === epNum);
    this.showFeifeiBtn = epNum >= 5 && (!epObj || !epObj.noHint);
  }

  private resolvePlayerCollisions(pos: THREE.Vector3, playerRadius = 0.42): void {
    for (const obs of this.obstacles) {
      if (obs.kind === 'circle') {
        if (obs.ref === this.playerObj) continue;
        if (obs.ref && !obs.ref.visible) continue;
        const ox = obs.ref ? obs.ref.position.x : obs.x;
        const oz = obs.ref ? obs.ref.position.z : obs.z;
        const dx = pos.x - ox;
        const dz = pos.z - oz;
        const minDist = playerRadius + obs.r;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.0001;
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      } else {
        const closestX = THREE.MathUtils.clamp(pos.x, obs.minX, obs.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, obs.minZ, obs.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < playerRadius * playerRadius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = playerRadius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Inside box center: push out along nearest edge
            const dLeft = Math.abs(pos.x - obs.minX);
            const dRight = Math.abs(obs.maxX - pos.x);
            const dFront = Math.abs(pos.z - obs.minZ);
            const dBack = Math.abs(obs.maxZ - pos.z);
            const minEdge = Math.min(dLeft, dRight, dFront, dBack);
            if (minEdge === dLeft) pos.x = obs.minX - playerRadius;
            else if (minEdge === dRight) pos.x = obs.maxX + playerRadius;
            else if (minEdge === dFront) pos.z = obs.minZ - playerRadius;
            else pos.z = obs.maxZ + playerRadius;
          }
        }
      }
    }
  }

  private updateBubblePosition(): void {
    if (!this.bubbleEl) return;
    if (!this.speechBubble.visible || !this.speechBubble.speaker) {
      this.bubbleEl.style.opacity = '0';
      return;
    }
    const target =
      this.speakerRegistry.get(this.speechBubble.speaker) ??
      this.speakerRegistry.get('__npc__') ??
      this.playerObj;
    if (!target || !target.visible) {
      this.bubbleEl.style.opacity = '0';
      return;
    }
    _projVec.copy(target.position);
    _projVec.y += target.rotation.x < -0.5 ? 0.95 : 2.08;
    _projVec.project(this.sm.camera);

    if (_projVec.z > 1 || _projVec.z < -1) {
      this.bubbleEl.style.opacity = '0';
      return;
    }

    const w = this.sm.container.clientWidth || window.innerWidth;
    const h = this.sm.container.clientHeight || window.innerHeight;
    const sx = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * w, 130, w - 130);
    const sy = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * h, 90, h - 125);
    this.bubbleEl.style.opacity = '1';
    this.bubbleEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  showSubtitle(speaker: string, text: string, duration = 4.2): void {
    if (this.subTimer !== null) {
      window.clearTimeout(this.subTimer);
      this.subTimer = null;
    }
    const isNarrator =
      !speaker || ['字幕', '提示', '新規矩', '夥伴'].includes(speaker);
    const cleanSpeaker = isNarrator ? '' : speaker;

    this.subtitle = {
      visible: isNarrator || !this.speakerRegistry.has(cleanSpeaker),
      speaker: cleanSpeaker,
      text,
    };
    this.speechBubble = {
      visible: !isNarrator,
      speaker: cleanSpeaker,
      text,
    };

    if (!isNarrator) {
      this.sound.playSpeechVoice(cleanSpeaker, text);
      this.currentMood = this.inferMood(text);
    } else {
      this.currentMood = 'neutral';
    }

    this.emit();
    this.updateBubblePosition();

    if (duration > 0) {
      this.subTimer = window.setTimeout(() => {
        if (!this.disposed) {
          this.subtitle = { ...this.subtitle, visible: false };
          this.speechBubble = { ...this.speechBubble, visible: false };
          this.emit();
          this.updateBubblePosition();
        }
      }, duration * 1000);
    }
  }

  private hideSubtitle(): void {
    if (this.subTimer !== null) {
      window.clearTimeout(this.subTimer);
      this.subTimer = null;
    }
    this.subtitle = { ...this.subtitle, visible: false };
    this.speechBubble = { ...this.speechBubble, visible: false };
    this.emit();
    this.updateBubblePosition();
  }

  showCharCard(name: string, desc: string): void {
    if (this.charCardTimer !== null) window.clearTimeout(this.charCardTimer);
    this.charCard = { visible: true, name, desc };
    this.emit();
    this.charCardTimer = window.setTimeout(() => {
      if (!this.disposed) {
        this.charCard = { ...this.charCard, visible: false };
        this.emit();
      }
    }, 3600);
  }

  launch(target: 'prologue' | number | string): void {
    this.clearPendingTimers();
    this.choice = null;
    this.interactables = [];
    this.obstacles = [];
    this.speakerRegistry.clear();
    this.activeInteract = null;
    this.interactPrompt = '';
    this.speechBubble = { visible: false, speaker: '', text: '' };
    this.snowParticles = null;
    this.globeObj = null;
    this.feifei = null;
    this.leakOrb = null;
    this.secondMoonObj = null;
    this.secondMoonRiseActive = false;
    this.secondMoonRiseProgress = 0;
    this.sm.resetCameraView();
    this.settlement = { open: false, epData: null, isSelfSign: false };
    this.campfire = { open: false, epData: null, onNext: null };
    this.started = true;

    if (target === 'prologue') {
      this.syncTopButtons(0);
      this.banner = '序章・空椅子';
      this.startPrologue();
    } else if (target === 1 || target === 'ep1') {
      this.syncTopButtons(1);
      this.banner = '第 1 關 ♥A 修月';
      this.startEp1();
    } else {
      const epNum =
        typeof target === 'number' ? target : parseInt(String(target).replace('ep', ''), 10);
      const epData = EPISODES_DATA.find((e) => e.ep === epNum);
      if (epData) this.startGenericEpisode(epData);
    }
    this.emit();
  }

  /* =========================================================================
     【序章：空椅子】 (0-1 ~ 0-5)
     ========================================================================= */
  private startPrologue(): void {
    this.chapter = 'prologue';
    this.activeEpData = null;
    this.sm.clearDynamicScene();
    this.crafts.canFocus = false;
    this.crafts.setActiveCraft('借', false);
    this.sm.setAtmosphere(0x071311, 0.028, 2.6);
    this.sm.addDistantMountains(0x0a1815, 12, 28);
    this.sound.setWindVolume(0.05);

    const groundTex = this.sm.textures.getGroundAlbedo('prologue');
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        bumpMap: groundTex,
        bumpScale: 0.06,
        roughness: 0.92,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.sm.dynamicGroup.add(ground);

    const house = new THREE.Group();
    const wm = new THREE.MeshStandardMaterial({
      color: 0x3b332b,
      map: this.sm.textures.getRockTexture(),
      roughness: 0.9,
    });
    const wdm = new THREE.MeshStandardMaterial({
      map: this.sm.textures.getWoodTexture(),
      roughness: 0.82,
    });
    const tileMat = new THREE.MeshStandardMaterial({
      map: this.sm.textures.getRoofTileTexture(),
      roughness: 0.78,
    });

    const bw = new THREE.Mesh(new THREE.BoxGeometry(8, 3.6, 0.25), wm);
    bw.position.set(0, 1.8, -3.5);
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.6, 6), wm);
    lw.position.set(-4, 1.8, -0.5);
    const rw = lw.clone();
    rw.position.x = 4;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.3, 2.1, 4), tileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 4.65, -0.5);

    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.4),
      new THREE.MeshBasicMaterial({
        map: this.sm.textures.getLatticeWindowTexture(),
        side: THREE.DoubleSide,
      })
    );
    win.position.set(2.2, 2.0, -3.35);

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 1.15), wdm);
    table.position.set(0, 0.85, -1.2);
    // Four table legs
    const legGeo = new THREE.BoxGeometry(0.1, 0.85, 0.1);
    [[-0.75, 0.425, -1.62], [0.75, 0.425, -1.62], [-0.75, 0.425, -0.78], [0.75, 0.425, -0.78]].forEach(
      ([x, y, z]) => {
        const leg = new THREE.Mesh(legGeo, wdm);
        leg.position.set(x, y, z);
        house.add(leg);
      }
    );

    const bm = new THREE.MeshStandardMaterial({ color: 0xd8dfd8, roughness: 0.35 });
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.08, 0.11, 12), bm);
    b1.position.set(-0.45, 0.96, -1.2);
    const b2 = b1.clone();
    b2.position.x = 0.45;
    const teapot = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b4534, roughness: 0.6 })
    );
    teapot.position.set(0, 1.0, -1.0);
    this.teapot = teapot;

    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), wdm);
    cSeat.position.set(1.1, 0.5, -1.2);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.55), wdm);
    cBack.position.set(1.35, 0.86, -1.2);

    const oldLady = this.sm.createCharacter('oldlady', 4);
    oldLady.position.set(-1.1, 0, -1.2);
    oldLady.rotation.y = Math.PI / 2;

    const longingShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.75),
      new THREE.MeshBasicMaterial({ color: 0x040708, transparent: true, opacity: 0.82 })
    );
    longingShadow.position.set(1.1, 1.1, -3.32);
    this.longingShadow = longingShadow;

    const amberOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.92 })
    );
    amberOrb.position.set(1.1, 1.05, -1.2);
    amberOrb.add(new THREE.PointLight(0xffb84d, 2.4, 9));
    this.amberOrb = amberOrb;

    const saltCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.19, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf6ff,
        emissive: 0x557788,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.92,
      })
    );
    saltCrystal.visible = false;
    saltCrystal.position.set(1.1, 1.15, -1.2);
    this.saltCrystal = saltCrystal;

    const blackBox = new THREE.Group();
    const bBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.7 })
    );
    const boxLid = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.08, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.7 })
    );
    boxLid.position.set(0, 0.24, -0.22);
    boxLid.rotation.x = -0.8;
    blackBox.add(bBase, boxLid);
    blackBox.position.set(1.1, 0.95, -1.2);
    blackBox.visible = false;
    this.blackBox = blackBox;
    this.boxLid = boxLid;

    house.add(
      bw,
      lw,
      rw,
      roof,
      win,
      table,
      b1,
      b2,
      teapot,
      cSeat,
      cBack,
      oldLady,
      longingShadow,
      amberOrb,
      saltCrystal,
      blackBox
    );
    this.sm.dynamicGroup.add(house);

    const aque = this.sm.createCharacter('aque', 9);
    aque.position.set(0, 0, 4.2);
    this.sm.dynamicGroup.add(aque);
    this.playerObj = aque;
    this.playerPos.copy(aque.position);

    const shengui = this.sm.createCharacter('shengui', 5);
    shengui.position.set(-2.2, 0, 2.8);
    const yanniang = this.sm.createCharacter('yanniang', 7);
    yanniang.position.set(2.2, 0, 2.8);
    const mosheng = this.sm.createCharacter('mosheng', 7);
    mosheng.position.set(2.6, 0, 0.5);
    this.sm.dynamicGroup.add(shengui, yanniang, mosheng);

    // 註冊序章講話者頭上氣泡位置
    this.speakerRegistry.set('阿缺', aque);
    this.speakerRegistry.set('老太太', oldLady);
    this.speakerRegistry.set('沈規', shengui);
    this.speakerRegistry.set('鹽娘', yanniang);
    this.speakerRegistry.set('墨生', mosheng);

    // 註冊房屋牆壁、餐桌、空椅子與人物碰撞體，避免穿牆穿人
    this.obstacles = [
      { kind: 'box', minX: -4.2, maxX: 4.2, minZ: -3.75, maxZ: -3.25 }, // 後牆
      { kind: 'box', minX: -4.25, maxX: -3.75, minZ: -3.6, maxZ: 2.6 }, // 左牆
      { kind: 'box', minX: 3.75, maxX: 4.25, minZ: -3.6, maxZ: 2.6 }, // 右牆
      { kind: 'box', minX: -0.95, maxX: 0.95, minZ: -1.8, maxZ: -0.6 }, // 餐桌
      { kind: 'box', minX: 0.85, maxX: 1.42, minZ: -1.5, maxZ: -0.9 }, // 空椅子
      { kind: 'circle', x: -1.1, z: -1.2, r: 0.45, ref: oldLady },
      { kind: 'circle', x: -2.2, z: 2.8, r: 0.42, ref: shengui },
      { kind: 'circle', x: 2.2, z: 2.8, r: 0.42, ref: yanniang },
      { kind: 'circle', x: 2.6, z: 0.5, r: 0.42, ref: mosheng },
    ];

    const dropOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffb84d })
    );
    dropOrb.position.set(0, 12.5, -3.3);
    dropOrb.add(new THREE.PointLight(0xffb84d, 3.2, 14));
    this.sm.dynamicGroup.add(dropOrb);
    this.dropOrb = dropOrb;

    this.stage = 'p_01';
    this.canMove = false;
    this.stageTimer = 0;
    this.showSubtitle('字幕', '月亮，是有人在修的。（按 A / D 輕推光滴落進窗內）', 5.5);
  }

  private enterPrologue02(): void {
    this.stage = 'p_02';
    if (this.dropOrb) this.dropOrb.visible = false;
    this.sm.camPosOverride = null;
    this.sm.camTargetOverride = null;
    this.canMove = true;
    this.showSubtitle('字幕', '光照到人放不下的事，就變成怪。走近桌子，按 E 扶老太太倒茶。', 5.5);
    this.interactables = [
      {
        pos: new THREE.Vector3(0, 0, -0.5),
        radius: 3.0,
        prompt: '按 E 扶著茶壺',
        action: () => {
          this.interactables = [];
          this.interactPrompt = '';
          if (this.teapot) this.teapot.rotation.z = -0.55;
          this.sound.playBell(880);
          this.showSubtitle('字幕', '茶倒進對面的空碗裡。四位同伴準備出手了。', 4.0);
          this.scheduleTimer(() => this.enterPrologue03('照'), 1900);
        },
      },
    ];
    this.emit();
  }

  private enterPrologue03(step: '照' | '凝' | '藏' | '送'): void {
    this.canMove = false;
    this.crafts.canFocus = true;
    this.stage = `p_03_${step}`;

    if (step === '照') {
      this.crafts.setActiveCraft('照', true);
      this.sm.camPosOverride = new THREE.Vector3(-1.4, 2.2, 2.4);
      this.sm.camTargetOverride = new THREE.Vector3(0.8, 1.1, -2.5);
      this.showSubtitle('沈規', '先用「照」看清楚。按住左鍵存思，光圈合攏後放開。', 0);
    } else if (step === '凝') {
      this.crafts.setActiveCraft('凝', true);
      this.showSubtitle('鹽娘', '換「凝」把光接住。按住左鍵存思後放開，凝成一粒透明的鹽。', 0);
    } else if (step === '藏') {
      this.crafts.setActiveCraft('藏', true);
      if (this.blackBox) this.blackBox.visible = true;
      this.showSubtitle('墨生', '蓋太快光會嚇一跳。長按左鍵慢慢存思再放開，輕輕蓋上黑盒子。', 0);
    } else if (step === '送') {
      this.crafts.setActiveCraft('借', true);
      this.bowDone = false;
      this.showSubtitle('阿缺', '按 E 對老太太鞠躬，再存思放開，把盒子送回月亮。', 0);
      this.interactables = [
        {
          pos: this.playerPos.clone(),
          radius: 12,
          prompt: '按 E 對老太太鞠躬',
          action: () => {
            this.bowDone = true;
            this.interactables = [];
            this.interactPrompt = '';
            const body = this.playerObj?.userData.bodyGroup as THREE.Group | undefined;
            if (body) {
              body.rotation.x = 0.35;
              this.scheduleTimer(() => {
                body.rotation.x = 0;
              }, 700);
            }
            this.showSubtitle('阿缺', '我送它回月亮。（長按左鍵存思，放開送出）', 0);
          },
        },
      ];
    }
    this.emit();
  }

  private onStartleAmberLight(): void {
    this.sound.playBell(1480);
    if (this.amberOrb) {
      this.amberOrb.position.y = 1.85;
      this.scheduleTimer(() => {
        if (this.amberOrb) this.amberOrb.position.y = 1.05;
      }, 450);
    }
    this.showSubtitle('墨生', '太急了，光嚇了一跳。按住不放，慢慢存思再鬆手。', 3.2);
  }

  private enterPrologue04(): void {
    this.stage = 'p_04';
    this.crafts.canFocus = false;
    this.crafts.setActiveCraft('借', false);
    this.sm.buildChanganToShanghaiRoad();
    this.canMove = true;
    this.playerSpeed = 7.4;
    this.lastRunEra = 'tang';

    const aque = this.sm.createCharacter('aque', 9);
    this.sm.dynamicGroup.add(aque);
    this.playerObj = aque;
    this.playerPos.set(0, 0, 0);
    this.playerObj.rotation.y = Math.PI;

    const carryBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x1a1e22, emissive: 0x442d10 })
    );
    carryBox.position.set(0, 0.95, 0.38);
    (aque.userData.bodyGroup as THREE.Group).add(carryBox);

    this.speakerRegistry.clear();
    this.speakerRegistry.set('阿缺', aque);
    this.obstacles = [
      { kind: 'box', minX: -6, maxX: -3.45, minZ: -130, maxZ: 6 },
      { kind: 'box', minX: 3.45, maxX: 6, minZ: -130, maxZ: 6 },
    ];

    this.runDistance = 0;
    this.readyToStop = false;
    this.sm.camPosOverride = null;
    this.sm.camTargetOverride = null;
    this.sm.camYaw = 0;
    this.sm.camPitch = 0.2;
    this.sm.camDistance = 5.8;
    this.showSubtitle('字幕', '唐朝・長安｜按住 W 抱著盒子往前跑，穿越千年抵達現代上海。', 5.0);
  }

  private enterPrologue05(): void {
    this.stage = 'p_05';
    this.canMove = false;
    this.sm.clearDynamicScene();
    this.sm.setAtmosphere(0x0b151e, 0.02, 12);
    this.sound.setWindVolume(0.02);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x142029, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.sm.dynamicGroup.add(ground);

    const aque = this.sm.createCharacter('aque', 9);
    aque.position.set(0, 0, 2.5);
    aque.rotation.y = Math.PI;
    this.playerObj = aque;
    this.playerPos.copy(aque.position);

    // 滿先生腳邊沒有影子
    const man = this.sm.createCharacter('man', 0);
    man.position.set(0, 0, -2.5);
    man.rotation.y = Math.PI;
    this.sm.dynamicGroup.add(aque, man);
    this.speakerRegistry.clear();
    this.speakerRegistry.set('阿缺', aque);
    this.speakerRegistry.set('滿先生', man);

    const fakeMoon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff8e6 })
    );
    fakeMoon.position.set(0, 1.35, -3.1);
    fakeMoon.add(new THREE.PointLight(0xfff4d6, 2.5, 10));
    this.sm.dynamicGroup.add(fakeMoon);

    this.sm.camPosOverride = new THREE.Vector3(3.6, 2.1, 3.8);
    this.sm.camTargetOverride = new THREE.Vector3(0, 1.0, -0.5);
    this.showSubtitle('滿先生', '我也這樣想過。讓它永遠圓，好不好？', 0);

    this.scheduleTimer(() => {
      if (this.stage !== 'p_05') return;
      let tries = 0;
      this.choice = {
        id: 'prologue_moon',
        kind: 'prologue_moon_choice',
        prompt: '讓月亮永遠圓，好不好？',
        options: [
          { label: '好', unclickable: true },
          { label: '不好', unclickable: true },
        ],
        onAction: () => {
          this.sound.playCraftNote('藏');
          tries++;
          if (tries === 1) {
            this.showSubtitle('字幕', '兩個按鈕都按不下去。阿缺答不出來。', 3.5);
          } else if (tries >= 2) {
            this.finishPrologue(aque);
          }
        },
      };
      this.emit();
      this.scheduleTimer(() => {
        if (this.stage === 'p_05') this.finishPrologue(aque);
      }, 9000);
    }, 1200);
  }

  private finishPrologue(aque: THREE.Group): void {
    if (this.stage !== 'p_05') return;
    this.stage = 'p_done';
    this.choice = null;

    // 明確建立並升起第二個月亮，鏡頭仰望雙月同懸
    const sm2 = this.sm.createSecondMoon();
    sm2.position.set(-10, this.secondMoonStartY, -54);
    this.sm.dynamicGroup.add(sm2);
    this.secondMoonObj = sm2;
    this.secondMoonRiseActive = true;
    this.secondMoonRiseProgress = 0;
    this.secondMoonTargetY = 27.5;
    this.sm.overrideYawOffset = 0;
    this.sm.overridePitchOffset = 0;
    this.sm.overrideZoomScale = 1.0;
    this.sm.camPosOverride = new THREE.Vector3(1.5, 2.2, 7.6);
    this.sm.camTargetOverride = new THREE.Vector3(-2, 14, -46);

    this.sm.setShadowLayerCount(aque.userData.shadowStack as THREE.Group, 4);
    this.sound.playChorusFinale();
    this.showSubtitle('字幕', '第二個月亮從山後緩緩升起，腳下的影子慢慢變淡。故事，從他偷睡的那一晚開始。', 5.4);
    this.emit();
    this.scheduleTimer(() => {
      this.hideSubtitle();
      this.launch(1);
    }, 5600);
  }

  /* =========================================================================
     【第 1 關：♥A 修月】 (1-1 ~ 1-5)
     ========================================================================= */
  private startEp1(): void {
    this.chapter = 'ep1';
    this.activeEpData = null;
    this.sm.clearDynamicScene();
    this.crafts.canFocus = false;
    this.crafts.setActiveCraft('借', false);
    this.sm.setAtmosphere(0x091614, 0.03, 2.5);
    this.sm.addDistantMountains(0x0c1b17, 14, 30);
    this.sound.setWindVolume(0.06);
    this.playerSpeed = 4.2;

    const mtn = new THREE.Mesh(
      new THREE.BoxGeometry(36, 4, 42),
      new THREE.MeshStandardMaterial({ color: 0x16241f, roughness: 0.95 })
    );
    mtn.position.set(0, -2, 0);
    mtn.receiveShadow = true;
    this.sm.dynamicGroup.add(mtn);

    const cliff = new THREE.Mesh(
      new THREE.BoxGeometry(9, 7, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x202b28, roughness: 0.95, flatShading: true })
    );
    cliff.position.set(-6.5, 3.2, -3.5);
    this.sm.dynamicGroup.add(cliff);

    const grass = new THREE.Group();
    const gm = new THREE.MeshStandardMaterial({ color: 0x214030, roughness: 0.9 });
    for (let i = 0; i < 24; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 4), gm);
      b.position.set((Math.random() - 0.5) * 3.5, 0.5, (Math.random() - 0.5) * 3.5);
      b.rotation.z = (Math.random() - 0.5) * 0.4;
      grass.add(b);
    }
    grass.position.set(-1.5, 0, -5.5);
    this.sm.dynamicGroup.add(grass);

    const aque = this.sm.createCharacter('aque', 9);
    aque.position.set(-1.5, 0.19, -5.5);
    aque.rotation.x = -Math.PI / 2;
    this.ep1Aque = aque;

    const traveler = this.sm.createCharacter('traveler', 5);
    traveler.position.set(2.5, 0, 7.5);
    this.sm.dynamicGroup.add(aque, traveler);

    const moonRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 26),
      new THREE.MeshBasicMaterial({ color: 0xdbeeff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    moonRoad.rotation.x = -Math.PI / 2 + 0.35;
    moonRoad.position.set(-1.5, 4.2, -16.5);
    this.sm.dynamicGroup.add(moonRoad);
    this.ep1MoonRoad = moonRoad;

    const trailGroup = new THREE.Group();
    const gapBridges: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const gm2 = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.8),
        new THREE.MeshBasicMaterial({ color: 0x1a120a, transparent: true, opacity: 0.85 })
      );
      gm2.rotation.x = -Math.PI / 2;
      gm2.position.set(1.5, 0.02, -1.5 + i * 4.0);
      const lb = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 2.8),
        new THREE.MeshBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0 })
      );
      lb.rotation.x = -Math.PI / 2;
      lb.position.set(1.5, 0.04, -1.5 + i * 4.0);
      trailGroup.add(gm2, lb);
      gapBridges.push(lb);
    }
    trailGroup.visible = false;
    this.sm.dynamicGroup.add(trailGroup);
    this.ep1TrailGroup = trailGroup;
    this.ep1GapBridges = gapBridges;

    const shengui = this.sm.createCharacter('shengui', 5);
    shengui.visible = false;
    this.sm.dynamicGroup.add(shengui);
    this.ep1Shengui = shengui;

    this.speakerRegistry.set('阿缺', aque);
    this.speakerRegistry.set('迷路的人', traveler);
    this.speakerRegistry.set('沈規', shengui);

    this.obstacles = [
      { kind: 'box', minX: -11.0, maxX: -2.0, minZ: -4.4, maxZ: -2.6 }, // 嵩山岩壁
      { kind: 'circle', x: -1.5, z: -5.5, r: 0.55, ref: aque },
      { kind: 'circle', x: 2.5, z: 7.5, r: 0.42, ref: traveler },
      { kind: 'circle', x: -4.5, z: -2.5, r: 0.45, ref: shengui },
    ];

    const giantShadow = new THREE.Group();
    const sb = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 2.8),
      new THREE.MeshBasicMaterial({ color: 0x030607, transparent: true, opacity: 0.88 })
    );
    const smn = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 24),
      new THREE.MeshBasicMaterial({ color: 0x030607, transparent: true, opacity: 0.88 })
    );
    smn.position.y = 2.05;
    giantShadow.add(sb, smn);
    giantShadow.position.set(-5.2, 2.2, -2.55);
    giantShadow.rotation.y = Math.PI / 4;
    giantShadow.visible = false;
    this.sm.dynamicGroup.add(giantShadow);
    this.ep1GiantShadow = giantShadow;

    this.shakeCount = 0;
    this.secretsSpoken = 0;
    this.bridgeStep = 0;

    this.stage = 'e1_1';
    this.playerObj = traveler;
    this.playerPos.copy(traveler.position);
    this.canMove = true;
    this.sm.camPosOverride = null;
    this.sm.camTargetOverride = null;

    this.showSubtitle('迷路的人', '天快黑了……聽，草叢裡好像有打呼聲？（循聲走近草叢）', 5.5);
    this.interactables = [
      {
        pos: new THREE.Vector3(-1.5, 0, -5.5),
        radius: 3.0,
        prompt: '按 E 搖醒睡著的白衣少年',
        action: () => this.handleShakeAque(),
      },
    ];
  }

  private handleShakeAque(): void {
    if (!this.ep1Aque) return;
    this.shakeCount++;
    this.sound.playBell(520 + this.shakeCount * 110);
    if (this.shakeCount === 1) {
      this.ep1Aque.rotation.z = 0.35;
      this.showSubtitle('迷路的人', '他只是翻了個身，還在睡……再搖一下。', 3.0);
    } else if (this.shakeCount === 2) {
      this.ep1Aque.rotation.z = -0.35;
      this.showSubtitle('迷路的人', '他拉了拉左邊短兩寸的袖子，又繼續睡。再搖一次！', 3.0);
    } else {
      this.interactables = [];
      this.interactPrompt = '';
      this.ep1Aque.rotation.set(0, 0, 0);
      this.ep1Aque.position.y = 0;
      this.playerObj = this.ep1Aque;
      this.playerPos.copy(this.ep1Aque.position);
      this.canMove = false;
      this.showCharCard('阿缺', '白衣，左袖短兩寸的年輕修月人');
      this.showSubtitle('迷路的人', '你從哪裡來？（阿缺指了指天上的月亮）', 3.4);
      this.scheduleTimer(() => this.enterEp1_2(), 2100);
    }
    this.emit();
  }

  private enterEp1_2(): void {
    this.stage = 'e1_2';
    const secrets = [
      { line: '月亮是七種寶做的。', spoken: false },
      { line: '有八萬二千戶在修。', spoken: false },
      { line: '我就是其中一戶！', spoken: false },
    ];
    this.choice = {
      id: 'ep1_secrets',
      kind: 'ep1_secrets',
      prompt: '阿缺一時高興，話一句句浮了上來……',
      secrets,
      onAction: (payload) => {
        if (payload === 'hold') {
          this.showSubtitle('字幕', '迷路的人睜大眼睛等著，阿缺還是忍不住想說……', 3.0);
          return;
        }
        const idx = Number(payload);
        if (Number.isNaN(idx) || secrets[idx].spoken) return;
        secrets[idx].spoken = true;
        this.secretsSpoken++;
        this.sound.playSlipString(this.secretsSpoken);
        this.showSubtitle('阿缺', secrets[idx].line, 2.8);
        if (this.ep1MoonRoad) {
          this.ep1MoonRoad.scale.x = Math.max(0.08, 1 - this.secretsSpoken * 0.31);
        }
        if (this.secretsSpoken >= 3) {
          this.choice = null;
          this.emit();
          this.scheduleTimer(() => this.enterEp1_3(), 1900);
        } else {
          this.choice = { ...this.choice!, secrets: [...secrets] };
          this.emit();
        }
      },
    };
    this.emit();
  }

  private enterEp1_3(): void {
    this.stage = 'e1_3';
    this.showSubtitle('字幕', '月亮上的事不能說出去，回家的路只剩最後一線！', 4.0);
    this.choice = {
      id: 'ep1_cliff',
      kind: 'ep1_cliff',
      prompt: '石塊滾下懸崖！同伴在下方驚叫！',
      options: [
        { label: '抓緊最後一線' },
        { label: '放開手' },
      ],
      onAction: (payload) => {
        if (payload === 'grab') {
          if (this.ep1Aque) this.ep1Aque.position.y = 1.1;
          this.sound.playRockCrash();
          this.showSubtitle('字幕', '阿缺的腳離地了！石頭滾下懸崖，驚叫聲再度響起……', 3.2);
        } else if (payload === 'letgo') {
          this.choice = null;
          if (this.ep1Aque) this.ep1Aque.position.y = 0;
          this.showSubtitle('阿缺', '先送你們回去吧。', 3.0);
          this.emit();
          this.scheduleTimer(() => this.enterEp1_4(), 1800);
        }
      },
    };
    this.emit();
  }

  private enterEp1_4(): void {
    this.stage = 'e1_4';
    if (this.ep1MoonRoad) this.ep1MoonRoad.visible = false;
    if (this.ep1TrailGroup) this.ep1TrailGroup.visible = true;
    this.crafts.canFocus = true;
    this.crafts.setActiveCraft('借', true);
    this.canMove = true;
    this.showSubtitle('字幕', '長按左鍵存思後放開，用「♣ 借」把光鋪過三個斷掉的山路缺口。', 0);
  }

  private enterEp1_5(): void {
    this.stage = 'e1_5';
    this.crafts.canFocus = true;
    this.crafts.setActiveCraft('照', true);
    this.canMove = false;
    if (this.ep1Shengui) {
      this.ep1Shengui.visible = true;
      this.ep1Shengui.position.set(-4.5, 0, -2.5);
    }
    if (this.ep1Aque) {
      this.ep1Aque.position.set(-2.6, 0, -2.8);
      this.playerPos.copy(this.ep1Aque.position);
    }
    this.sm.camPosOverride = new THREE.Vector3(-0.6, 2.2, 1.8);
    this.sm.camTargetOverride = new THREE.Vector3(-4.5, 1.6, -2.8);
    this.showCharCard('沈規', '管阿缺的前輩，灰衣高瘦，夾著帳本');
    this.showSubtitle('字幕', '借用沈規的燈「♥ 照」向阿缺（長按左鍵存思後放開）。', 0);
  }

  private showEp1QuestionBox(): void {
    this.crafts.canFocus = false;
    let answered = 0;
    this.choice = {
      id: 'ep1_q',
      kind: 'ep1_question',
      prompt: '沈規：月亮為什麼要缺？',
      options: [{ label: '壞了' }, { label: '有人偷吃' }, { label: '不知道' }],
      cornerSleepShake: 0,
      onAction: (payload) => {
        if (payload === 'sleep') {
          this.showSubtitle('字幕', '角落的「睡」還是灰的，現在睡不著。', 2.4);
          return;
        }
        answered++;
        this.sound.playCraftNote('照');
        if (answered === 1) {
          this.showSubtitle('字幕', '沈規看著你，什麼也沒說。', 2.6);
        } else {
          this.choice = null;
          this.finishEp1();
        }
      },
    };
    this.emit();
  }

  private finishEp1(): void {
    this.stage = 'e1_done';
    if (this.ep1Aque) {
      this.ep1Aque.rotation.x = -Math.PI / 2;
      this.ep1Aque.position.y = 0.19;
    }
    if (this.ep1Shengui) {
      this.ep1Shengui.position.set(-5.2, 0, -1.2);
      this.ep1Shengui.rotation.y = Math.PI;
    }
    this.sm.moonChipMask.position.x = 17.6;

    // 第 1 關尾聲：嵩山後升起第二個月亮，鏡頭緩緩仰望雙月
    const sm2 = this.sm.createSecondMoon();
    sm2.position.set(-11, this.secondMoonStartY, -54);
    this.sm.dynamicGroup.add(sm2);
    this.secondMoonObj = sm2;
    this.secondMoonRiseActive = true;
    this.secondMoonRiseProgress = 0;
    this.secondMoonTargetY = 28.5;
    this.sm.overrideYawOffset = 0;
    this.sm.overridePitchOffset = 0;
    this.sm.overrideZoomScale = 1.0;
    this.sm.camPosOverride = new THREE.Vector3(-1.2, 2.3, 6.2);
    this.sm.camTargetOverride = new THREE.Vector3(-3.5, 13.5, -44);

    this.sound.playChorusFinale();
    this.showSubtitle('沈規', '想通了，再回去。（山後升起第二個月亮，沈規在幾步外坐下守夜）', 5.2);
    this.gs.markDone(1);
    const ep1Data = EPISODES_DATA[0];
    this.emit();

    this.scheduleTimer(() => {
      this.hideSubtitle();
      this.settlement = { open: true, epData: ep1Data, isSelfSign: false };
      this.emit();
    }, 5500);
  }

  /* =========================================================================
     【第 2～54 關】資料驅動引擎
     ========================================================================= */
  private startGenericEpisode(epData: EpisodeData): void {
    this.chapter = `ep${epData.ep}`;
    this.stage = 'generic';
    this.activeEpData = epData;
    this.stepIdx = 0;
    this.playerSpeed = 4.5;
    this.canMove = true;
    this.syncTopButtons(epData.ep);
    this.banner = `第 ${epData.ep} 關 ${epData.suit}${epData.rank} ${epData.title}`;

    const refs = this.sm.buildStageForEpisode(epData, this.gs);
    this.playerObj = refs.player;
    this.playerPos.copy(refs.player.position);
    this.leakOrb = refs.leakOrb;
    this.propAnchorPos.copy(refs.propAnchor.position);
    this.feifei = refs.feifei;
    this.globeObj = epData.ep === 54 && refs.specialObj instanceof THREE.Object3D ? refs.specialObj : null;

    if (epData.charCard) {
      this.showCharCard(epData.charCard[0], epData.charCard[1]);
    }

    // 註冊各關講話者與障礙碰撞體（房屋、大樹、船、廟臺、夥伴與 NPC）
    this.speakerRegistry.set('阿缺', refs.player);
    this.speakerRegistry.set('__npc__', refs.npc);
    if (epData.charCard?.[0]) {
      this.speakerRegistry.set(epData.charCard[0], refs.npc);
    }
    if (refs.companions.shengui) this.speakerRegistry.set('沈規', refs.companions.shengui);
    if (refs.companions.yanniang) this.speakerRegistry.set('鹽娘', refs.companions.yanniang);
    if (refs.companions.mosheng) this.speakerRegistry.set('墨生', refs.companions.mosheng);
    if (refs.feifei) {
      this.speakerRegistry.set('朏朏', refs.feifei);
      this.speakerRegistry.set('朏朏聞光', refs.feifei);
    }

    const pt = epData.propType;
    const obsList: ObstacleCollider[] = [
      { kind: 'circle', x: refs.npc.position.x, z: refs.npc.position.z, r: 0.45, ref: refs.npc },
    ];
    if (refs.companions.shengui) {
      obsList.push({ kind: 'circle', x: 0, z: 0, r: 0.44, ref: refs.companions.shengui });
    }
    if (refs.companions.yanniang) {
      obsList.push({ kind: 'circle', x: 0, z: 0, r: 0.44, ref: refs.companions.yanniang });
    }
    if (refs.companions.mosheng) {
      obsList.push({ kind: 'circle', x: 0, z: 0, r: 0.44, ref: refs.companions.mosheng });
    }
    if (pt === 'roof' || pt === 'walls' || pt === 'city') {
      obsList.push({ kind: 'box', minX: -3.2, maxX: 3.2, minZ: -6.1, maxZ: -5.3 });
    } else if (pt === 'tree' || pt === 'split_tree') {
      obsList.push({ kind: 'circle', x: 0, z: -4.5, r: 0.65 });
    } else if (pt === 'temple' || pt === 'pyramid' || pt === 'tablet') {
      obsList.push({ kind: 'box', minX: -2.6, maxX: 2.6, minZ: -7.2, maxZ: -3.8 });
    } else if (pt === 'mirror' || pt === 'window') {
      obsList.push({ kind: 'box', minX: -1.5, maxX: 1.5, minZ: -5.6, maxZ: -5.0 });
    } else if (pt === 'bridge' || pt === 'water' || pt === 'boat') {
      // 岸線阻擋：防止玩家走進後方水域踩在水面上
      obsList.push({ kind: 'box', minX: -30, maxX: 30, minZ: -35, maxZ: -5.45 });
      if (epData.location?.includes('小屋')) {
        obsList.push({ kind: 'box', minX: -7.2, maxX: -3.6, minZ: -4.8, maxZ: -3.8 });
      }
    }
    this.obstacles = obsList;

    if (epData.ep === 54) {
      const sg = new THREE.BufferGeometry();
      const pos: number[] = [];
      for (let i = 0; i < 240; i++) {
        pos.push((Math.random() - 0.5) * 16, Math.random() * 8, (Math.random() - 0.5) * 16 - 3);
      }
      sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const pts = new THREE.Points(
        sg,
        new THREE.PointsMaterial({
          map: this.sm.textures.getSoftParticleTexture('#0b0e12'),
          size: 0.24,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        })
      );
      pts.visible = false;
      this.sm.dynamicGroup.add(pts);
      this.snowParticles = pts;
    }

    this.runGenericStep();
  }

  private runGenericStep(): void {
    const ep = this.activeEpData;
    if (!ep?.steps) return;
    if (this.stepIdx >= ep.steps.length) {
      this.completeGenericEpisode();
      return;
    }

    this.choice = null;
    this.interactables = [];
    this.interactPrompt = '';
    this.crafts.canFocus = false;
    const step = ep.steps[this.stepIdx];

    if ('speaker' in step && step.speaker && 'text' in step && step.text) {
      this.showSubtitle(step.speaker, step.text, 0);
    } else if ('prompt' in step && step.prompt) {
      this.showSubtitle('字幕', step.prompt, 0);
    }

    switch (step.type) {
      case 'talk':
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'continue',
          prompt: '',
          actionLabel: step.actionLabel || '繼續',
          onAction: () => {
            this.sound.playBell(740);
            this.advanceGenericStep();
          },
        };
        break;
      case 'interact':
        this.interactables = [
          {
            pos: this.propAnchorPos.clone(),
            radius: 5.5,
            prompt: step.prompt || '按 E 互動',
            action: () => {
              this.sound.playBell(880);
              this.advanceGenericStep();
            },
          },
        ];
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'continue',
          prompt: '',
          actionLabel: step.actionLabel || step.prompt || '向前互動 (E)',
          onAction: () => {
            this.sound.playBell(880);
            this.advanceGenericStep();
          },
        };
        break;
      case 'craft':
        this.crafts.canFocus = true;
        this.crafts.setActiveCraft(step.craft, true);
        this.showSubtitle(step.speaker || '提示', step.prompt, 0);
        break;
      case 'wait':
        this.waitTargetSec = step.seconds || 2.5;
        this.waitElapsed = 0;
        this.showSubtitle(step.speaker || '字幕', step.prompt, 0);
        break;
      case 'choice': {
        let unclick = 0;
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'choice',
          prompt: step.prompt,
          options: step.options,
          onAction: (payload) => {
            const opt = step.options[Number(payload)];
            if (!opt) return;
            if (opt.unclickable) {
              this.sound.playCraftNote('藏');
              unclick++;
              this.showSubtitle('字幕', '兩個按鈕都按不下去，正如那天在沙地上一樣。', 3.0);
              if (unclick >= 2) this.scheduleTimer(() => this.advanceGenericStep(), 1100);
              return;
            }
            if (opt.retry) {
              this.sound.playCraftNote('藏');
              this.showSubtitle('字幕', opt.retryText || '再想一下。', 3.2);
              return;
            }
            if (opt.flag) this.gs[opt.flag] = true;
            this.gs.save();
            this.sound.playBell(880);
            if (opt.forcedText) {
              this.showSubtitle('秀才', opt.forcedText, 2.8);
              this.scheduleTimer(() => this.advanceGenericStep(), 1500);
            } else if (opt.nextText) {
              this.showSubtitle('字幕', opt.nextText, 3.2);
              this.scheduleTimer(() => this.advanceGenericStep(), 1650);
            } else {
              this.advanceGenericStep();
            }
          },
        };
        break;
      }
      case 'compose_melody': {
        const composed: number[] = [];
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'compose_melody',
          prompt: step.prompt,
          composedCount: 0,
          onAction: (payload) => {
            const freq = Number(payload);
            this.sound.playBell(freq);
            composed.push(freq);
            if (composed.length >= 4) {
              this.gs.ep6Melody = composed;
              this.gs.save();
              this.advanceGenericStep();
            } else if (this.choice) {
              this.choice = { ...this.choice, composedCount: composed.length };
              this.emit();
            }
          },
        };
        break;
      }
      case 'write_palm':
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'write_palm',
          prompt: step.prompt,
          defaultNote: step.defaultNote,
          onAction: (payload) => {
            const v = (payload ?? '').trim();
            if (v) {
              this.gs.palmNote = this.gs.palmNote ? `${this.gs.palmNote}\n${v}` : v;
              this.gs.save();
            }
            this.sound.playBell(880);
            this.advanceGenericStep();
          },
        };
        break;
      case 'toggle_lights': {
        let left = step.count || 2;
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'toggle_lights',
          prompt: step.prompt,
          lightsLeft: left,
          onAction: () => {
            left--;
            this.sound.playCraftNote('藏');
            if (this.leakOrb) this.leakOrb.scale.multiplyScalar(0.65);
            if (left <= 0) {
              this.advanceGenericStep();
            } else if (this.choice) {
              this.choice = { ...this.choice, lightsLeft: left };
              this.emit();
            }
          },
        };
        break;
      }
      case 'wish_input':
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'wish_input',
          prompt: step.prompt,
          onAction: (payload) => {
            const v = (payload ?? '').trim();
            if (v) {
              this.gs.ep38Wish = v;
              this.gs.save();
            }
            this.advanceGenericStep();
          },
        };
        break;
      case 'help_call':
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'help_call',
          prompt: step.prompt,
          onAction: () => {
            this.sound.playBell(659.25);
            this.showSubtitle('阿缺', '有沒有人啊！幫幫我們！……（三秒安靜後）遠處：聽到啦！！', 3.4);
            this.scheduleTimer(() => this.advanceGenericStep(), 2200);
          },
        };
        break;
      case 'globe_snow':
        if (this.snowParticles) this.snowParticles.visible = true;
        this.sound.playChorusFinale();
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'continue',
          prompt: `${step.prompt}\n空地上浮現馬蹄印、橘色花瓣與你曾經許下的願望：「${this.gs.ep38Wish}」`,
          actionLabel: '踩著黑色的雪登上月亮洞口',
          onAction: () => this.advanceGenericStep(),
        };
        break;
      case 'ending_sleep': {
        this.gs.ledgerClosedForever = true;
        this.gs.save();
        this.showLedgerBtn = false;
        this.sm.setAtmosphere(0x071311, 0.028, 2.6);
        const picked = Object.values(this.gs.rankAnswers);
        this.choice = {
          id: `${ep.ep}_${this.stepIdx}`,
          kind: 'ending_sleep',
          prompt: '隔天晚上，嵩山草叢。帳本被第 49 關的石頭壓住。\n沈規：月亮為什麼要缺？',
          extraSummary: picked.length
            ? `（一路留下的答案：「${picked.slice(0, 3).join('」「')}」全慢慢淡掉了）`
            : '',
          onAction: () => {
            this.choice = null;
            if (this.playerObj) {
              this.playerObj.rotation.x = -Math.PI / 2;
              this.playerObj.position.y = 0.19;
              const sh = this.playerObj.userData.shadowStack as THREE.Object3D | undefined;
              if (sh) sh.visible = false;
            }
            this.showSubtitle(
              '字幕',
              '（呼……呼……阿缺枕著布包安心睡著了。遠處兩個迷路人提燈問：請問，往山下怎麼走？）',
              4.6
            );
            this.emit();
            this.scheduleTimer(() => {
              this.sound.playMelody(this.gs.ep6Melody, 0.45);
              this.completeGenericEpisode();
            }, 4600);
          },
        };
        break;
      }
    }
    this.emit();
  }

  private advanceGenericStep(): void {
    const ep = this.activeEpData;
    if (!ep?.steps) return;
    const prev = ep.steps[this.stepIdx];
    if (prev?.type === 'craft') {
      if (prev.craft === '凝') this.gs.shadows.yanniang = Math.max(1, this.gs.shadows.yanniang - 1);
      if (prev.craft === '藏') {
        this.gs.shadows.mosheng = Math.max(1, this.gs.shadows.mosheng - 1);
        this.scheduleTimer(() => {
          this.gs.shadows.mosheng = Math.min(9, this.gs.shadows.mosheng + 1);
          this.gs.save();
          this.emit();
        }, 1800);
      }
      if (ep.treasure && this.stepIdx === ep.steps.length - 1) {
        this.gs.shadows.aque = Math.max(1, this.gs.shadows.aque - 1);
        this.sm.setShadowLayerCount(
          this.playerObj?.userData.shadowStack as THREE.Group | undefined,
          this.gs.shadows.aque
        );
      }
      this.gs.save();
    }
    this.stepIdx++;
    this.runGenericStep();
  }

  private completeGenericEpisode(): void {
    const ep = this.activeEpData;
    if (!ep) return;
    this.crafts.canFocus = false;
    this.choice = null;
    this.gs.markDone(ep.ep);
    if (ep.rule) this.showSubtitle('新規矩', ep.rule, 3.6);
    this.settlement = { open: true, epData: ep, isSelfSign: ep.ep >= 25 };
    this.emit();
  }

  private handleCraftExecuted(craft: CraftType): void {
    if (this.stage === 'generic' && this.activeEpData?.steps) {
      const step = this.activeEpData.steps[this.stepIdx];
      if (step && step.type === 'craft' && step.craft === craft) {
        if (this.leakOrb) {
          (this.leakOrb.material as THREE.MeshBasicMaterial).color.setHex(0xe2f0ff);
        }
        this.advanceGenericStep();
      }
      return;
    }

    if (this.stage === 'p_03_照' && craft === '照') {
      if (this.longingShadow) this.longingShadow.rotation.x = 0.35;
      this.showSubtitle('沈規', '她只是在想念一個人。', 3.0);
      this.scheduleTimer(() => this.enterPrologue03('凝'), 2000);
    } else if (this.stage === 'p_03_凝' && craft === '凝') {
      if (this.amberOrb) this.amberOrb.visible = false;
      if (this.saltCrystal) this.saltCrystal.visible = true;
      this.showSubtitle('鹽娘', '先把光接住，凝成一粒透明的鹽。', 3.0);
      this.scheduleTimer(() => this.enterPrologue03('藏'), 2000);
    } else if (this.stage === 'p_03_藏' && craft === '藏') {
      if (this.boxLid) {
        this.boxLid.position.set(0, 0.16, 0);
        this.boxLid.rotation.x = 0;
      }
      if (this.saltCrystal) this.saltCrystal.visible = false;
      this.showSubtitle('墨生', '我來藏好。', 2.8);
      this.scheduleTimer(() => this.enterPrologue03('送'), 1900);
    } else if (this.stage === 'p_03_送' && craft === '借') {
      if (!this.bowDone) {
        this.showSubtitle('阿缺', '先按 E 對老太太鞠個躬吧。', 2.5);
        return;
      }
      if (this.blackBox) this.blackBox.position.y += 4;
      if (this.longingShadow) this.longingShadow.visible = false;
      this.showSubtitle('阿缺', '我送它回月亮。', 3.0);
      this.scheduleTimer(() => this.enterPrologue04(), 2100);
    } else if (this.stage === 'e1_4' && craft === '借') {
      if (this.bridgeStep < 3) {
        const mat = this.ep1GapBridges[this.bridgeStep].material as THREE.MeshBasicMaterial;
        mat.opacity = 0.85;
        this.bridgeStep++;
        if (this.bridgeStep < 3) {
          this.showSubtitle('阿缺', `已鋪好第 ${this.bridgeStep} 段光路，繼續借光鋪過去！`, 2.5);
        } else {
          this.canMove = false;
          this.crafts.canFocus = false;
          this.showSubtitle('字幕', '迷路人踩著光跑下山去。光在他們身後一段段熄掉，最後只剩蟲聲。', 4.0);
          this.scheduleTimer(() => {
            this.ep1GapBridges.forEach((b) => {
              (b.material as THREE.MeshBasicMaterial).opacity = 0;
            });
            this.enterEp1_5();
          }, 3400);
        }
      }
    } else if (this.stage === 'e1_5' && craft === '照') {
      if (this.ep1GiantShadow) this.ep1GiantShadow.visible = true;
      this.showSubtitle('阿缺', '我想讓月亮永遠圓……（他想用短了兩寸的左袖去遮，卻遮不住）', 4.0);
      this.scheduleTimer(() => this.showEp1QuestionBox(), 3300);
    }
  }

  private handleInteract(): void {
    if (this.activeInteract) {
      const act = this.activeInteract.action;
      this.activeInteract = null;
      this.interactPrompt = '';
      this.emit();
      act();
    }
  }

  private inferMood(text: string): CharacterMood {
    if (/[！!]|啊|怎麼|竟|嚇|咚/.test(text)) return 'surprised';
    if (/[？?]|為什麼|哪|誰|嗎|呢/.test(text)) return 'curious';
    if (/怕|哭|暗|壞|小心|對不起|苦|忘了|缺|斷/.test(text)) return 'concerned';
    if (/慢|笑|回家|好|謝謝|甜|暖|記得|陪/.test(text)) return 'warm';
    return 'neutral';
  }

  private animateCast(dt: number, playerMoving: boolean, runSpeed = 1): void {
    this.activeAnimatedSet.clear();
    const isSpeakingActive = this.speechBubble.visible && !!this.speechBubble.speaker;
    const speakerObj = isSpeakingActive
      ? (this.speakerRegistry.get(this.speechBubble.speaker) ??
          this.speakerRegistry.get('__npc__') ??
          null)
      : null;

    // 決定「對話對象」位置：若別人講話，對方看向玩家；若玩家自己講話，看向最近的 NPC
    const speakerPos = speakerObj ? speakerObj.position : null;
    const fallbackListenerPos =
      this.speakerRegistry.get('__npc__')?.position ??
      this.playerObj?.position ??
      null;

    // 去重所有註冊的講話者與同伴，防止同一個 Object3D 被重複更新
    const uniqueChars = new Set<THREE.Object3D>();
    this.speakerRegistry.forEach((obj) => uniqueChars.add(obj));
    if (this.playerObj) uniqueChars.add(this.playerObj);
    if (this.feifei) uniqueChars.add(this.feifei);

    uniqueChars.forEach((obj) => {
      const group = obj as THREE.Group;
      if (!group.visible) return;
      this.activeAnimatedSet.add(group);
      const isPlayer = group === this.playerObj;
      const isSpeaker = speakerObj === group;
      const isListener = isSpeakingActive && !isSpeaker && !!speakerPos;

      const lookAtPos = isSpeaker
        ? isPlayer
          ? fallbackListenerPos ?? undefined
          : this.playerObj?.position ?? undefined
        : isListener
          ? speakerPos ?? undefined
          : undefined;

      this.sm.animateCharacter(
        group,
        {
          isMoving: isPlayer ? playerMoving : group === this.feifei ? this.feifeiMoving : false,
          speed: runSpeed,
          isSpeaking: isSpeaker,
          isListening: isListener,
          lookAtPos,
          mood: this.currentMood,
        },
        runSpeed,
        dt
      );
    });
  }

  private update(dt: number): void {
    this.input.update(dt);

    // 隨時套用 360 度旋轉與縮放輸入
    const dyaw = this.input.consumeCamYaw();
    const dpitch = this.input.consumeCamPitch();
    const dzoom = this.input.consumeCamZoom();
    if (dyaw !== 0 || dpitch !== 0 || dzoom !== 0) {
      this.sm.applyCameraDelta(dyaw, dpitch, dzoom);
    }

    // 第二個月亮從山後平緩升起
    if (this.secondMoonRiseActive && this.secondMoonObj) {
      this.secondMoonRiseProgress = Math.min(1, this.secondMoonRiseProgress + dt / 4.2);
      const eased = 1 - Math.pow(1 - this.secondMoonRiseProgress, 3);
      this.secondMoonObj.position.y =
        this.secondMoonStartY + (this.secondMoonTargetY - this.secondMoonStartY) * eased;
      const halo = this.secondMoonObj.userData.halo as THREE.Mesh | undefined;
      if (halo) {
        halo.lookAt(this.sm.camera.position);
      }
      if (this.sm.camTargetOverride) {
        this.sm.camTargetOverride.y = 4.0 + eased * 18.0;
      }
      if (this.secondMoonRiseProgress >= 1) {
        this.secondMoonRiseActive = false;
      }
    }

    if (!this.chapter) {
      // Gentle moonlit drift on the title backdrop
      this.stageTimer += dt;
      this.sm.updateAmbient(dt);
      if (this.sm.camPosOverride) {
        this.sm.camPosOverride.x = 2.0 + Math.sin(this.stageTimer * 0.25) * 0.45;
        this.sm.updateCamera(this.playerPos, dt);
      }
      return;
    }

    this.stageTimer += dt;

    // 0-1: Steer falling amber orb into the lit window
    if (this.stage === 'p_01' && this.dropOrb) {
      this.dropOrb.position.y -= dt * 1.5;
      this.dropOrb.position.x = THREE.MathUtils.clamp(
        this.dropOrb.position.x + this.input.moveX * dt * 3.8,
        -4,
        4
      );
      this.sm.camPosOverride = new THREE.Vector3(0, 7.2, 9.5);
      this.sm.camTargetOverride = this.dropOrb.position.clone();
      if (this.stageTimer > 2.6 && this.stageTimer < 2.8) {
        this.showSubtitle('字幕', '修的時候，光會漏下來。', 3.6);
      }
      if (this.dropOrb.position.y <= 2.0) {
        this.sound.playBell(987.77);
        this.enterPrologue02();
      }
      this.sm.updateAmbient(dt);
      this.sm.updateCamera(this.playerPos, dt);
      return;
    }

    // 0-4: Millennium run (Tang Chang'an -> Qing Lane -> Modern Shanghai), release keys to stop
    if (this.stage === 'p_04') {
      const moving = this.input.moveZ < -0.1 || Math.abs(this.input.moveX) > 0.1;
      if (moving && this.playerObj) {
        const vx = this.input.moveX * 3.0;
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + vx * dt, -3.0, 3.0);
        this.playerPos.z = Math.max(-108, this.playerPos.z - dt * this.playerSpeed);
        this.runDistance = -this.playerPos.z;
        this.playerObj.position.copy(this.playerPos);
        this.playerObj.rotation.y = Math.atan2(vx * 0.25, -1);
        this.sound.playFootstep(true);

        const d = this.runDistance;
        if (d < 36) {
          this.sm.lerpAtmosphere(0x0a1c17, 0x0d1f30, d / 36, 0.02);
        } else if (d < 70) {
          this.sm.lerpAtmosphere(0x0d1f30, 0x140d28, (d - 36) / 34, 0.017);
          if (this.lastRunEra !== 'qing') {
            this.lastRunEra = 'qing';
            this.showSubtitle('字幕', '清代・舊巷｜青瓦馬頭牆退到身後，遠處亮起了不同的燈火。', 3.4);
          }
        } else {
          this.sm.lerpAtmosphere(0x140d28, 0x181030, Math.min(1, (d - 70) / 30), 0.013);
          if (this.lastRunEra !== 'shanghai') {
            this.lastRunEra = 'shanghai';
            this.showSubtitle('字幕', '現代・上海｜高樓與東方明珠塔在眼前升起。', 3.6);
          }
          if (d >= 86 && !this.readyToStop) {
            this.readyToStop = true;
            this.showSubtitle('字幕', '放開所有按鍵，在現代上海的燈海前停下來喘口氣。', 0);
          }
        }
      } else if (this.readyToStop && this.input.idleTime > 1.0) {
        this.stage = 'p_04_rest';
        this.sound.setWindVolume(0.01);
        this.showSubtitle('阿缺', '從唐朝長安，送到現代上海。月亮剛補好，又缺了……要是永遠圓，該多好。', 4.6);
        this.scheduleTimer(() => this.enterPrologue05(), 4700);
      }
      this.animateCast(dt, moving, 1.38);
      this.sm.updateAmbient(dt, this.activeAnimatedSet);
      this.sm.updateCamera(this.playerPos, dt);
      this.updateBubblePosition();
      return;
    }

    // Generic stillness ("do nothing") step + black snow + globe rotation + Fei Fei follow
    if (this.stage === 'generic' && this.activeEpData?.steps) {
      const step = this.activeEpData.steps[this.stepIdx];
      if (step && step.type === 'wait') {
        if (this.input.idleTime >= 0.35) {
          this.waitElapsed += dt;
          if (this.waitElapsed >= this.waitTargetSec) {
            this.sound.playBell(987);
            this.advanceGenericStep();
            return;
          }
        } else {
          this.waitElapsed = 0;
        }
      }
      if (this.snowParticles && this.snowParticles.visible) {
        const attr = this.snowParticles.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 1; i < arr.length; i += 3) {
          arr[i] += dt * 1.4;
          if (arr[i] > 9) arr[i] = 0;
        }
        attr.needsUpdate = true;
      }
      if (this.globeObj) {
        this.globeObj.rotation.y += dt * 0.22;
      }
      if (this.feifei && this.playerObj) {
        _feifeiTarget.set(this.playerPos.x - 1.05, 0, this.playerPos.z + 0.65);
        const dx = _feifeiTarget.x - this.feifei.position.x;
        const dz = _feifeiTarget.z - this.feifei.position.z;
        const dist = Math.hypot(dx, dz);
        this.feifeiMoving = dist > 0.14;
        if (this.feifeiMoving) {
          this.feifei.position.lerp(_feifeiTarget, Math.min(1, dt * 3.4));
          const targetYaw = Math.atan2(dx, dz);
          let rel = targetYaw - this.feifei.rotation.y;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          this.feifei.rotation.y += rel * Math.min(1, dt * 6.5);
        }
      } else {
        this.feifeiMoving = false;
      }
    }

    // Standard third-person movement & camera
    const isMoving =
      this.canMove && (Math.abs(this.input.moveX) > 0.05 || Math.abs(this.input.moveZ) > 0.05);
    this.crafts.update(dt, isMoving);

    if (isMoving && this.playerObj) {
      const sinY = Math.sin(this.sm.camYaw);
      const cosY = Math.cos(this.sm.camYaw);
      const vx = this.input.moveX * cosY + this.input.moveZ * sinY;
      const vz = -this.input.moveX * sinY + this.input.moveZ * cosY;
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + vx * this.playerSpeed * dt, -11, 11);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + vz * this.playerSpeed * dt, -11, 11);
      this.resolvePlayerCollisions(this.playerPos, 0.44);
      this.playerObj.position.x = this.playerPos.x;
      this.playerObj.position.z = this.playerPos.z;
      this.playerObj.rotation.y = Math.atan2(vx, vz);
      this.sound.playFootstep(false);
    }

    // 每幀統一驅動講話嘴型、聽話反應、轉頭眼神交流與全體人物待機動作
    this.animateCast(dt, isMoving, 1.0);
    this.sm.updateAmbient(dt, this.activeAnimatedSet);

    if (this.stage === 'e1_1' && this.ep1Aque) {
      this.sound.playSnore(this.playerPos.distanceTo(this.ep1Aque.position));
    }

    let found: InteractableItem | null = null;
    for (const item of this.interactables) {
      if (this.playerPos.distanceTo(item.pos) <= item.radius) {
        found = item;
        break;
      }
    }
    this.activeInteract = found;
    const nextPrompt = found ? found.prompt : '';
    if (nextPrompt !== this.interactPrompt) {
      this.interactPrompt = nextPrompt;
      this.emit();
    }

    if (this.playerObj) {
      this.sm.updateCamera(this.playerPos, dt);
    }
    this.updateBubblePosition();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.sm.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.timerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timerId = window.setTimeout(cb, 80);
      }
    };
    this.timerId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.update(dt);
    this.sm.render();
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.sm.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    this.clearPendingTimers();
    if (this.subTimer !== null) window.clearTimeout(this.subTimer);
    if (this.charCardTimer !== null) window.clearTimeout(this.charCardTimer);
    this.input.dispose();
    this.sound.dispose();
    this.sm.dispose();
  }
}
