// Isolated Three.js + Fixed-60Hz Simulation engine.
// Keeps React state completely decoupled from the WebGL render loop.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { StadiumAudioEngine } from '../audio/audioEngine';
import { InputController } from '../controls/inputController';
import {
  CameraMode,
  HudSnapshot,
  MatchConfig,
  MatchEventId,
  MatchPhase,
  SimConstants,
  TacticalInstructions,
  TimeOfDay,
  WeatherCondition,
} from '../sim/contracts';
import { MatchWorld } from '../sim/matchWorld';
import { FootballerRig, buildFootballerRig } from './footballerMesh';
import { StadiumRig, buildStadium } from './stadium';
import { createBallTexture, createContactShadowTexture } from './textures';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPauseRequest: () => void;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export class MatchSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private stadium: StadiumRig;
  private world: MatchWorld;
  private playerRigs: FootballerRig[] = [];
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private shadowTex: THREE.CanvasTexture;
  private ballTex: THREE.CanvasTexture;
  private audio = new StadiumAudioEngine();
  readonly input = new InputController();
  private callbacks: EngineCallbacks;

  private frameId = 0;
  private disposed = false;
  private paused = false;
  private cameraMode: CameraMode;
  private timeOfDay: TimeOfDay;
  private weather: WeatherCondition;
  private lastTime = 0;
  private simAccumulator = 0;
  private hudTimer = 0;
  private elapsed = 0;
  private crowdExcitement = 0.25;

  // Replay state
  private isReplaying = false;
  private replayOffset = 0;

  // Reusable math vectors (zero GC in render loop)
  private camPosTarget = new THREE.Vector3();
  private camLookCurrent = new THREE.Vector3(0, 0, 0);
  private camLookTarget = new THREE.Vector3(0, 0, 0);
  private tmpForward = new THREE.Vector3();

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  constructor(container: HTMLElement, config: MatchConfig, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.cameraMode = config.cameraMode;
    this.timeOfDay = config.timeOfDay;
    this.weather = config.weather;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio environment map via PMREMGenerator for crisp PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.5, 450);
    this.camera.position.set(34, 21, 0);
    this.camera.lookAt(0, 0, 0);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stadium = buildStadium(maxAniso, this.timeOfDay, this.weather);
    this.stadium.applyEnvironment(this.scene, this.timeOfDay, this.weather, maxAniso);
    this.scene.add(this.stadium.group);

    this.shadowTex = createContactShadowTexture();
    this.ballTex = createBallTexture(maxAniso);

    // Match ball
    const ballGeo = new THREE.SphereGeometry(SimConstants.BallRadius * 1.45, 22, 18); // slight visibility boost at broadcast distance
    const ballMat = new THREE.MeshStandardMaterial({
      map: this.ballTex,
      roughness: 0.28,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    const bShadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const bShadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.ballShadow = new THREE.Mesh(bShadowGeo, bShadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.03;
    this.scene.add(this.ballShadow);

    // Initialize simulation world
    this.world = new MatchWorld(config);
    this.wireWorldEvents();
    this.rebuildPlayerRigs();

    // Wire inputs
    this.input.onPauseToggle = () => this.callbacks.onPauseRequest();
    this.input.onCameraCycle = () => this.cycleCamera();
    this.input.attach();

    window.addEventListener('resize', this.handleResize);

    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.callbacks.onHudUpdate(this.world.getHudSnapshot(0, false));
    this.scheduleNextFrame();
  }

  private wireWorldEvents(): void {
    this.world.onEvent = (ev) => {
      if (ev.id === MatchEventId.GoalScored) {
        this.audio.playGoalRoar();
        this.audio.playWhistle('short');
        this.crowdExcitement = 1.0;
      } else if (ev.id === MatchEventId.BallHitPost) {
        this.audio.playPostClang();
        this.crowdExcitement = Math.max(this.crowdExcitement, 0.85);
      } else if (
        ev.id === MatchEventId.KickOffTaken ||
        ev.id === MatchEventId.RestartTaken ||
        ev.id === MatchEventId.ShotTaken
      ) {
        this.audio.playKick(ev.id === MatchEventId.ShotTaken ? 0.9 : 0.55);
      } else if (ev.id === MatchEventId.FoulCommitted || ev.id === MatchEventId.YellowCard || ev.id === MatchEventId.RedCard) {
        this.audio.playWhistle('short');
      } else if (ev.id === MatchEventId.HalfTime) {
        this.audio.playWhistle('double');
      } else if (ev.id === MatchEventId.FullTime) {
        this.audio.playWhistle('fulltime');
      }
    };
  }

  private rebuildPlayerRigs(): void {
    for (const rig of this.playerRigs) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.playerRigs = [];
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    for (let i = 0; i < 22; i++) {
      const id = this.world.identities[i];
      const kit = id.team === 0 ? this.world.homeTeam.kit : this.world.awayTeam.kit;
      const rig = buildFootballerRig(id, kit, this.shadowTex, maxAniso);
      this.scene.add(rig.root);
      this.playerRigs.push(rig);
    }
  }

  unlockAudio(): void {
    this.audio.unlock();
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastTime = performance.now();
    }
  }

  startMatch(config: MatchConfig): void {
    this.audio.unlock();
    this.cameraMode = config.cameraMode;
    this.timeOfDay = config.timeOfDay;
    this.weather = config.weather;
    this.stadium.applyEnvironment(this.scene, this.timeOfDay, this.weather, this.renderer.capabilities.getMaxAnisotropy());
    this.world = new MatchWorld(config);
    this.wireWorldEvents();
    this.rebuildPlayerRigs();
    this.isReplaying = false;
    this.paused = false;
    this.crowdExcitement = 0.35;
    this.callbacks.onHudUpdate(this.world.getHudSnapshot(0, false));
  }

  startSecondHalf(): void {
    this.world.startSecondHalf();
    this.audio.playWhistle('short');
    this.paused = false;
    this.callbacks.onHudUpdate(this.world.getHudSnapshot(0, false));
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  cycleCamera(): CameraMode {
    const modes: CameraMode[] = [CameraMode.Broadcast, CameraMode.Dynamic, CameraMode.Tele, CameraMode.EndToEnd];
    const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
    this.cameraMode = next;
    return next;
  }

  setEnvironment(timeOfDay: TimeOfDay, weather: WeatherCondition): void {
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    this.world.setWeather(weather);
    this.stadium.applyEnvironment(this.scene, timeOfDay, weather, this.renderer.capabilities.getMaxAnisotropy());
  }

  setHomeTactics(tactics: TacticalInstructions): void {
    this.world.setTactics(0, tactics);
  }

  triggerReplay(): void {
    if (this.world.replayCount < 30) return;
    this.isReplaying = true;
    this.replayOffset = Math.max(0, this.world.replayCount - 60 * 6); // replay last 6 seconds
  }

  stopReplay(): void {
    this.isReplaying = false;
  }

  private getCameraYaw(): number {
    this.camera.getWorldDirection(this.tmpForward);
    return Math.atan2(this.tmpForward.x, this.tmpForward.z);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.loop(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.loop());
    }
  }

  private loop(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += rawDt;

    if (!this.paused) {
      if (this.isReplaying) {
        this.replayOffset += rawDt * 60 * 0.55; // smooth 0.55x slow-motion replay
        if (this.replayOffset >= this.world.replayCount - 1) {
          this.isReplaying = false;
        } else {
          const rf = this.world.getReplayFrameAt(this.replayOffset);
          if (rf) {
            this.applyReplayFrame(rf, rawDt);
          }
        }
      } else {
        // Fixed 60 Hz simulation accumulator with spiral-of-death guard
        this.simAccumulator += rawDt;
        const fixedDt = SimConstants.TickInterval;
        let steps = 0;
        const camYaw = this.getCameraYaw();
        while (this.simAccumulator >= fixedDt && steps < SimConstants.MaxCatchUpTicksPerFrame) {
          const inp = this.input.sample(camYaw);
          this.world.tick(inp);
          this.simAccumulator -= fixedDt;
          steps++;
        }
        if (this.simAccumulator > fixedDt * 4) this.simAccumulator = 0;
        this.syncWorldToScene(rawDt);
      }
    }

    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);

    this.hudTimer += rawDt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.callbacks.onHudUpdate(this.world.getHudSnapshot(this.input.getLiveCharge(), this.isReplaying));
    }

    this.scheduleNextFrame();
  }

  private syncWorldToScene(dt: number): void {
    for (let i = 0; i < 22; i++) {
      const p = this.world.players[i];
      const rig = this.playerRigs[i];
      rig.root.visible = !p.isSentOff;
      if (p.isSentOff) continue;
      rig.updatePose(
        p.position.x,
        p.position.y,
        p.position.z,
        p.facingYaw,
        p.speed,
        p.stridePhase,
        p.action,
        p.actionProgress,
        this.world.config.mode === 'singleplayer' && p.isSelected,
        p.stamina,
        p.diveDir
      );
    }

    const b = this.world.ball;
    this.ballMesh.position.set(b.position.x, Math.max(SimConstants.BallRadius * 1.45, b.position.y), b.position.z);
    this.ballMesh.rotation.x += b.spin.x * dt;
    this.ballMesh.rotation.y += b.spin.y * dt;
    this.ballMesh.rotation.z += b.spin.z * dt;
    this.ballShadow.position.set(b.position.x, 0.03, b.position.z);
    const heightScale = Math.max(0.4, 1 - b.position.y * 0.08);
    this.ballShadow.scale.setScalar(heightScale);

    // Crowd excitement rises when ball enters final third
    const danger = Math.max(0, (Math.abs(b.position.z) - 24) / 28);
    const targetExc = this.world.match.phase === MatchPhase.GoalCelebration ? 1.0 : 0.16 + danger * 0.52;
    this.crowdExcitement += (targetExc - this.crowdExcitement) * Math.min(1, dt * 1.8);
    this.audio.setCrowdExcitement(this.crowdExcitement);

    this.stadium.update(dt, this.elapsed, this.crowdExcitement, b.netHitSide, b.netHitStrength);
  }

  private applyReplayFrame(rf: NonNullable<ReturnType<MatchWorld['getReplayFrameAt']>>, dt: number): void {
    for (let i = 0; i < 22; i++) {
      this.playerRigs[i].updatePose(
        rf.playersX[i],
        rf.playersY[i],
        rf.playersZ[i],
        rf.playersYaw[i],
        rf.playersSpeed[i],
        rf.playersStride[i],
        rf.playersAction[i],
        rf.playersActionProg[i],
        false,
        1,
        1
      );
    }
    this.ballMesh.position.set(rf.ballX, Math.max(SimConstants.BallRadius * 1.45, rf.ballY), rf.ballZ);
    this.ballMesh.rotation.x += rf.ballSpinX * dt;
    this.ballMesh.rotation.y += rf.ballSpinY * dt;
    this.ballMesh.rotation.z += rf.ballSpinZ * dt;
    this.ballShadow.position.set(rf.ballX, 0.03, rf.ballZ);
    this.stadium.update(dt, this.elapsed, 0.9, rf.netHitSide, rf.netHitStrength);
  }

  private updateCamera(dt: number): void {
    const bx = this.ballMesh.position.x;
    const bz = this.ballMesh.position.z;
    const damp = 1 - Math.exp(-3.8 * dt);

    if (this.isReplaying) {
      // Dramatic low-angle slow-mo replay orbit
      const ang = this.elapsed * 0.45;
      this.camPosTarget.set(bx + Math.cos(ang) * 18, 6.2, bz + Math.sin(ang) * 16);
      this.camLookTarget.set(bx, 1.0, bz);
    } else if (this.world.config.mode === 'demo' && this.world.match.phase === MatchPhase.KickOffSetup) {
      this.camPosTarget.set(36, 19, Math.sin(this.elapsed * 0.16) * 18);
      this.camLookTarget.set(0, 0.8, 0);
    } else if (this.cameraMode === CameraMode.Broadcast) {
      this.camPosTarget.set(bx * 0.25 + 38, 22, bz * 0.72);
      this.camLookTarget.set(bx * 0.35, 0.6, bz * 0.85);
    } else if (this.cameraMode === CameraMode.Dynamic) {
      this.camPosTarget.set(bx * 0.32 + 27, 13.5, bz * 0.82);
      this.camLookTarget.set(bx * 0.5, 0.9, bz * 0.9);
    } else if (this.cameraMode === CameraMode.Tele) {
      this.camPosTarget.set(bx * 0.2 + 48, 29, bz * 0.65);
      this.camLookTarget.set(bx * 0.25, 0.5, bz * 0.78);
    } else {
      // End-to-End behind home team's attacking perspective
      const dir = this.world.teams[0].attackDirection;
      this.camPosTarget.set(bx * 0.58, 14.5, bz - dir * 24);
      this.camLookTarget.set(bx * 0.65, 1.0, bz + dir * 12);
    }

    this.camera.position.lerp(this.camPosTarget, damp);
    this.camLookCurrent.lerp(this.camLookTarget, damp * 1.25);
    this.camera.lookAt(this.camLookCurrent);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.input.detach();
    this.audio.dispose();
    this.playerRigs.forEach((r) => r.dispose());
    this.stadium.dispose();
    this.ballTex.dispose();
    this.shadowTex.dispose();
    this.ballMesh.geometry.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.ballShadow.geometry.dispose();
    (this.ballShadow.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
