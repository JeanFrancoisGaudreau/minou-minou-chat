import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChaosAudio } from './audio';
import { createCatVisualRig } from './catModel';
import { buildHouseEnvironment, HOUSE_HALF_D, HOUSE_HALF_W } from './houseBuilder';
import { buildPhysicsProps, type PhysicsPropInstance } from './propsBuilder';
import {
  applyChaosEvent,
  createInitialRulesState,
  evaluatePropImpact,
  loadBestScore,
  saveBestScore,
  tickRulesState,
  type ChaosRulesState,
  type GameMode,
} from './rules';
import { createProceduralTextures } from './textures';

export interface ActionCooldownState {
  dashReady: boolean;
  ragdollActive: boolean;
  swipeActive: boolean;
  meowReady: boolean;
}

export interface HudStateSnapshot {
  rules: ChaosRulesState;
  muted: boolean;
  actions: ActionCooldownState;
}

export type CatActionVerb = 'jump' | 'swipe' | 'dash' | 'ragdoll' | 'meow';

export interface CatChaosEngine {
  startGame: (mode: GameMode) => void;
  setMode: (mode: GameMode) => void;
  pauseGame: () => void;
  resumeGame: () => void;
  restartGame: () => void;
  returnToTitle: () => void;
  toggleMute: () => void;
  triggerVerb: (verb: CatActionVerb) => void;
  dispose: () => void;
}

const CAT_SPAWN = { x: -3.25, y: 0.34, z: 3.85, yaw: Math.PI - 0.12 }; // Faces North-East toward coffee table, dining & kitchen!
const CAT_RADIUS = 0.24;

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _upVec = new THREE.Vector3(0, 1, 0);
const _raycaster = new THREE.Raycaster();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function mountCatChaosEngine(
  container: HTMLElement,
  onHudUpdate: (snapshot: HudStateSnapshot) => void,
  initialAutostart: boolean,
): CatChaosEngine {
  const isSoftwareGl = detectSoftwareGl();

  // === THREE.JS RENDERER & SCENE ===
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const initW = Math.max(container.clientWidth, window.innerWidth, 320);
  const initH = Math.max(container.clientHeight, window.innerHeight, 240);
  renderer.setSize(initW, initH);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-testid', 'game-canvas');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xefe2cf);
  scene.fog = new THREE.Fog(0xefe2cf, 20, 44);

  const camera = new THREE.PerspectiveCamera(54, initW / initH, 0.1, 70);

  // Studio environment map via RoomEnvironment on all devices
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  // === WARM/COOL LIGHTING RIG (1 shadow caster + hemisphere + subtle warm indoor bounce) ===
  const hemiLight = new THREE.HemisphereLight(0xd9ecff, 0x9b744d, 0.85);
  hemiLight.position.set(0, 12, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d4, 1.45);
  sunLight.position.set(-10, 14, -7);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 36;
  sunLight.shadow.camera.left = -11;
  sunLight.shadow.camera.right = 11;
  sunLight.shadow.camera.top = 11;
  sunLight.shadow.camera.bottom = -11;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const kitchenFill = new THREE.PointLight(0xffe6bd, 0.75, 16, 1.4);
  kitchenFill.position.set(4.5, 3.2, -2.5);
  scene.add(kitchenFill);

  const livingFill = new THREE.PointLight(0xffe9c8, 0.65, 16, 1.4);
  livingFill.position.set(-3.2, 3.2, 2.8);
  scene.add(livingFill);

  // === CANNON-ES PHYSICS WORLD ===
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -16.5, 0),
    allowSleep: true,
  });
  world.broadphase = new CANNON.SAPBroadphase(world);
  (world.solver as CANNON.GSSolver).iterations = 8;

  const staticPhysMat = new CANNON.Material('static');
  const propPhysMat = new CANNON.Material('prop');
  const catPhysMat = new CANNON.Material('cat');

  world.addContactMaterial(
    new CANNON.ContactMaterial(propPhysMat, staticPhysMat, {
      friction: 0.42,
      restitution: 0.25,
    }),
  );
  world.addContactMaterial(
    new CANNON.ContactMaterial(propPhysMat, propPhysMat, {
      friction: 0.38,
      restitution: 0.28,
    }),
  );
  world.addContactMaterial(
    new CANNON.ContactMaterial(catPhysMat, staticPhysMat, {
      friction: 0.12,
      restitution: 0.05,
    }),
  );
  world.addContactMaterial(
    new CANNON.ContactMaterial(catPhysMat, propPhysMat, {
      friction: 0.22,
      restitution: 0.45,
    }),
  );

  // === PROCEDURAL TEXTURES, HOUSE, PROPS & CAT ===
  const textures = createProceduralTextures(renderer);
  const house = buildHouseEnvironment(scene, world, textures, staticPhysMat);
  const propSystem = buildPhysicsProps(scene, world, textures, propPhysMat);
  const catVisual = createCatVisualRig(textures.contactShadowMap);
  scene.add(catVisual.root);
  scene.add(catVisual.shadowMesh);

  // Cat physics rigid body
  const catBody = new CANNON.Body({
    mass: 3.4,
    material: catPhysMat,
    shape: new CANNON.Sphere(CAT_RADIUS),
    position: new CANNON.Vec3(CAT_SPAWN.x, CAT_SPAWN.y, CAT_SPAWN.z),
    linearDamping: 0.06,
    angularDamping: 0.35,
    fixedRotation: true,
    allowSleep: false,
  });
  world.addBody(catBody);

  const audio = new ChaosAudio();

  // === GAME STATE & INPUT HUB ===
  let rulesState: ChaosRulesState = createInitialRulesState(
    propSystem.roomTotals,
    'timed',
    loadBestScore(),
  );
  let catYaw = CAT_SPAWN.yaw;
  let cameraYaw = -0.22; // Behind cat (South-West) looking North-East across coffee table, dining & kitchen!
  let cameraPitch = 0.42;
  let cameraPos = new THREE.Vector3(-4.2, 2.3, 6.2);
  let cameraLookAt = new THREE.Vector3(-3.0, 0.7, 2.2);

  // Controls & timers
  const heldKeys = new Set<string>();
  let jumpBufferTimer = 0;
  let coyoteTimer = 0;
  let wasGrounded = true;
  let swipeTimer = 0;
  let dashTimer = 0;
  let dashCooldown = 0;
  let meowCooldown = 0;
  let ragdollActive = false;
  let ragdollTimer = 0;
  let hitstopTimer = 0;
  let trauma = 0;
  let squashX = 1;
  let squashY = 1;
  let elapsedVisualTime = 0;
  let isDraggingLook = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  // Map prop body ID -> Prop instance for fast collision lookup
  const propByBodyId = new Map<number, PhysicsPropInstance>();
  propSystem.props.forEach((p) => {
    propByBodyId.set(p.body.id, p);
  });

  // Track recent impact speed per prop from physics contact events
  const pendingImpactSpeed = new Map<number, number>();
  propSystem.props.forEach((p) => {
    p.body.addEventListener('collide', (ev: { contact: CANNON.ContactEquation }) => {
      if (rulesState.phase !== 'playing') return;
      const impact = Math.abs(ev.contact.getImpactVelocityAlongNormal());
      const prev = pendingImpactSpeed.get(p.body.id) ?? 0;
      if (impact > prev) {
        pendingImpactSpeed.set(p.body.id, impact);
      }
      if (impact > 1.8) {
        audio.playThud(Math.min(1, impact / 6));
      }
    });
  });

  // Throttled HUD emitter (tracks integer/discrete changes so React never re-renders at 60Hz)
  let lastHudSignature = '';
  const syncBodyState = () => {
    document.body.dataset.state = rulesState.phase;
  };
  const emitHud = (force = false) => {
    const actions: ActionCooldownState = {
      dashReady: dashCooldown <= 0.05,
      ragdollActive,
      swipeActive: swipeTimer > 0,
      meowReady: meowCooldown <= 0.05,
    };
    const sig = [
      rulesState.phase,
      rulesState.mode,
      rulesState.score,
      rulesState.bestScore,
      Math.ceil(rulesState.timeRemaining),
      rulesState.brokenCount,
      rulesState.spilledCount,
      rulesState.comboMultiplier,
      Math.ceil(rulesState.comboTimer * 4),
      rulesState.nextStuntId,
      audio.isMuted() ? 1 : 0,
      actions.dashReady ? 1 : 0,
      actions.ragdollActive ? 1 : 0,
      actions.swipeActive ? 1 : 0,
      actions.meowReady ? 1 : 0,
    ].join('|');

    if (!force && sig === lastHudSignature) return;
    lastHudSignature = sig;
    syncBodyState();
    onHudUpdate({
      rules: rulesState,
      muted: audio.isMuted(),
      actions,
    });
  };

  // === HELPER: SURFACE FLOOR HEIGHT BENEATH (x, y, z) ===
  const findSurfaceBelow = (x: number, y: number, z: number): number => {
    let bestY = 0;
    for (let i = 0; i < house.surfaceHeights.length; i++) {
      const s = house.surfaceHeights[i];
      if (x >= s.minX - 0.14 && x <= s.maxX + 0.14 && z >= s.minZ - 0.14 && z <= s.maxZ + 0.14) {
        if (s.y <= y + 0.16 && s.y > bestY) {
          bestY = s.y;
        }
      }
    }
    return bestY;
  };

  // === CAT ACTIONS ===
  const resetCatTransform = () => {
    ragdollActive = false;
    ragdollTimer = 0;
    dashTimer = 0;
    dashCooldown = 0;
    swipeTimer = 0;
    meowCooldown = 0;
    jumpBufferTimer = 0;
    coyoteTimer = 0.12;
    catBody.fixedRotation = true;
    catBody.updateMassProperties();
    catBody.position.set(CAT_SPAWN.x, CAT_SPAWN.y, CAT_SPAWN.z);
    catBody.velocity.set(0, 0, 0);
    catBody.angularVelocity.set(0, 0, 0);
    catBody.quaternion.set(0, 0, 0, 1);
    catYaw = CAT_SPAWN.yaw;
    cameraYaw = -0.22;
    cameraPitch = 0.42;
    squashX = 1;
    squashY = 1;
  };

  const exitRagdoll = () => {
    if (!ragdollActive) return;
    ragdollActive = false;
    ragdollTimer = 0;
    catBody.fixedRotation = true;
    catBody.quaternion.set(0, 0, 0, 1);
    catBody.angularVelocity.set(0, 0, 0);
    catBody.updateMassProperties();
    catBody.velocity.y = Math.max(catBody.velocity.y, 3.2);
    squashX = 0.85;
    squashY = 1.2;
    audio.playRagdoll(false);
  };

  const doPawSwipe = () => {
    if (rulesState.phase !== 'playing') return;
    audio.unlock();
    if (ragdollActive) exitRagdoll();
    swipeTimer = 0.24;
    squashX = 1.12;
    squashY = 0.92;
    audio.playPawSwipe();

    const forwardX = Math.sin(catYaw);
    const forwardZ = Math.cos(catYaw);
    let hitCount = 0;

    for (const p of propSystem.props) {
      if (p.status.broken) continue;
      const dx = p.body.position.x - catBody.position.x;
      const dy = p.body.position.y - catBody.position.y;
      const dz = p.body.position.z - catBody.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 1.55) continue;

      // Favor objects in front/beside the cat
      const dot = (dx * forwardX + dz * forwardZ) / Math.max(0.01, Math.hypot(dx, dz));
      if (dist > 0.72 && dot < -0.25) continue;

      p.body.wakeUp();
      const sideX = forwardZ * 0.55 + forwardX * 0.85;
      const sideZ = -forwardX * 0.55 + forwardZ * 0.85;
      const power = 5.4 + Math.min(2.4, p.body.mass * 1.4);
      p.body.applyImpulse(
        new CANNON.Vec3(sideX * power, 2.8 + p.body.mass * 0.8, sideZ * power),
        new CANNON.Vec3(0, 0.08, 0),
      );
      p.body.angularVelocity.set(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
      );
      p.flashTimer = 0.08;
      // Guarantee immediate playful chaos feedback on direct swipe
      const existing = pendingImpactSpeed.get(p.body.id) ?? 0;
      pendingImpactSpeed.set(p.body.id, Math.max(existing, 2.75));
      hitCount++;
    }

    if (hitCount > 0) {
      trauma = Math.min(1, trauma + 0.24);
      audio.playThud(0.8);
    }
  };

  const doZoomieDash = () => {
    if (rulesState.phase !== 'playing' || dashCooldown > 0) return;
    audio.unlock();
    if (ragdollActive) exitRagdoll();
    dashTimer = 0.28;
    dashCooldown = 1.05;
    squashX = 0.82;
    squashY = 1.18;
    const fx = Math.sin(catYaw);
    const fz = Math.cos(catYaw);
    catBody.velocity.x = fx * 9.8;
    catBody.velocity.z = fz * 9.8;
    catBody.velocity.y = Math.max(catBody.velocity.y, 2.4);
    trauma = Math.min(1, trauma + 0.22);
    audio.playDash();
  };

  const doToggleRagdoll = () => {
    if (rulesState.phase !== 'playing') return;
    audio.unlock();
    if (ragdollActive) {
      exitRagdoll();
      return;
    }
    ragdollActive = true;
    ragdollTimer = 2.6;
    catBody.fixedRotation = false;
    catBody.updateMassProperties();
    const fx = Math.sin(catYaw);
    const fz = Math.cos(catYaw);
    catBody.velocity.x += fx * 5.2;
    catBody.velocity.z += fz * 5.2;
    catBody.velocity.y = Math.max(catBody.velocity.y, 4.2);
    catBody.angularVelocity.set(
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 12,
    );
    trauma = Math.min(1, trauma + 0.18);
    audio.playRagdoll(true);
  };

  const doMeowShockwave = () => {
    if (rulesState.phase !== 'playing' || meowCooldown > 0) return;
    audio.unlock();
    meowCooldown = 0.9;
    squashX = 1.14;
    squashY = 0.88;
    audio.playMeow();

    // Playful acoustic wobble to nearby fragile props
    for (const p of propSystem.props) {
      if (p.status.broken) continue;
      const dx = p.body.position.x - catBody.position.x;
      const dy = p.body.position.y - catBody.position.y;
      const dz = p.body.position.z - catBody.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 2.8 && dist > 0.01) {
        p.body.wakeUp();
        const factor = (1 - dist / 2.8) * 2.8;
        p.body.applyImpulse(new CANNON.Vec3((dx / dist) * factor, factor * 0.7, (dz / dist) * factor));
        p.body.angularVelocity.x += (Math.random() - 0.5) * 4;
        p.body.angularVelocity.z += (Math.random() - 0.5) * 4;
      }
    }
  };

  const triggerVerb = (verb: CatActionVerb) => {
    if (rulesState.phase !== 'playing') return;
    audio.unlock();
    if (verb === 'jump') {
      jumpBufferTimer = 0.14;
    } else if (verb === 'swipe') {
      doPawSwipe();
    } else if (verb === 'dash') {
      doZoomieDash();
    } else if (verb === 'ragdoll') {
      doToggleRagdoll();
    } else if (verb === 'meow') {
      doMeowShockwave();
    }
    emitHud();
  };

  // === STATE MACHINE TRANSITIONS ===
  const startGame = (mode: GameMode) => {
    audio.unlock();
    heldKeys.clear();
    propSystem.resetAllProps();
    resetCatTransform();
    pendingImpactSpeed.clear();
    rulesState = {
      ...createInitialRulesState(propSystem.roomTotals, mode, loadBestScore()),
      phase: 'playing',
    };
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    emitHud(true);
  };

  const setMode = (mode: GameMode) => {
    rulesState = { ...rulesState, mode };
    emitHud(true);
  };

  const pauseGame = () => {
    if (rulesState.phase !== 'playing') return;
    heldKeys.clear();
    rulesState = { ...rulesState, phase: 'paused' };
    emitHud(true);
  };

  const resumeGame = () => {
    if (rulesState.phase !== 'paused') return;
    heldKeys.clear();
    rulesState = { ...rulesState, phase: 'playing' };
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    emitHud(true);
  };

  const restartGame = () => {
    startGame(rulesState.mode);
  };

  const returnToTitle = () => {
    heldKeys.clear();
    propSystem.resetAllProps();
    resetCatTransform();
    pendingImpactSpeed.clear();
    rulesState = createInitialRulesState(propSystem.roomTotals, rulesState.mode, loadBestScore());
    emitHud(true);
  };

  const toggleMute = () => {
    audio.setMuted(!audio.isMuted());
    emitHud(true);
  };

  // === INPUT LISTENERS ===
  const onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;

    if (rulesState.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        startGame(rulesState.mode);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (rulesState.phase === 'playing') pauseGame();
      else if (rulesState.phase === 'paused') resumeGame();
      return;
    }

    if (code === 'KeyN') {
      e.preventDefault();
      toggleMute();
      return;
    }

    if (rulesState.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        restartGame();
      }
      return;
    }

    if (rulesState.phase !== 'playing') return;

    if (code === 'KeyR') {
      e.preventDefault();
      restartGame();
      return;
    }

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const isFreshPress = !heldKeys.has(code);
    heldKeys.add(code);

    if (!isFreshPress) return;

    if (code === 'Space') {
      jumpBufferTimer = 0.14;
    } else if (code === 'KeyF') {
      doPawSwipe();
    } else if (code === 'KeyE') {
      doZoomieDash();
    } else if (code === 'KeyG') {
      doToggleRagdoll();
    } else if (code === 'KeyM') {
      doMeowShockwave();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    heldKeys.delete(code);
    // Variable jump height cut on early Space release
    if (code === 'Space' && rulesState.phase === 'playing' && catBody.velocity.y > 2.2 && !ragdollActive) {
      catBody.velocity.y *= 0.55;
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (rulesState.phase !== 'playing') return;
    audio.unlock();
    if (e.button === 0) {
      isDraggingLook = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    } else if (e.button === 2) {
      doZoomieDash();
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDraggingLook || rulesState.phase !== 'playing') return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    cameraYaw -= dx * 0.0055;
    cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.004, 0.16, 0.92);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (e.button === 0 && isDraggingLook) {
      isDraggingLook = false;
    }
  };

  const onCanvasClick = (e: MouseEvent) => {
    if (rulesState.phase !== 'playing') return;
    // Short tap without big drag triggers paw swipe!
    if (Math.hypot(e.movementX, e.movementY) < 4) {
      doPawSwipe();
    }
  };

  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  const clearInputsOnBlur = () => {
    heldKeys.clear();
    isDraggingLook = false;
  };

  const onVisibilityChange = () => {
    if (document.hidden) clearInputsOnBlur();
  };

  const resizeObserver = new ResizeObserver(() => {
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInputsOnBlur);
  document.addEventListener('visibilitychange', onVisibilityChange);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('click', onCanvasClick);
  renderer.domElement.addEventListener('contextmenu', onContextMenu);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  // Pre-warm shaders once on GPU devices
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Initial autostart support (?autostart=1)
  if (initialAutostart) {
    startGame('timed');
  } else {
    emitHud(true);
  }

  // === MAIN SIMULATION & RENDER LOOP ===
  let disposed = false;
  let frameHandle = 0;
  let lastTimestamp = performance.now();

  const processPropPhysicsAndScoring = (dt: number) => {
    const isCatDashing = dashTimer > 0;
    for (let i = 0; i < propSystem.props.length; i++) {
      const p = propSystem.props[i];

      // Sync visual mesh to physics body
      if (p.mesh.visible) {
        p.mesh.position.set(p.body.position.x, p.body.position.y, p.body.position.z);
        p.mesh.quaternion.set(
          p.body.quaternion.x,
          p.body.quaternion.y,
          p.body.quaternion.z,
          p.body.quaternion.w,
        );
      }

      // Hit flash decay
      if (p.flashTimer > 0) {
        p.flashTimer = Math.max(0, p.flashTimer - dt);
        const em = p.flashTimer > 0 ? 0x553318 : 0x000000;
        for (let m = 0; m < p.materials.length; m++) {
          p.materials[m].emissive.setHex(em);
        }
      }

      if (rulesState.phase !== 'playing') continue;
      if (p.status.broken) continue;

      // Compute tilt angle relative to world up
      _quat.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
      _vA.set(0, 1, 0).applyQuaternion(_quat);
      const tiltAngleRad = Math.acos(THREE.MathUtils.clamp(_vA.dot(_upVec), -1, 1));
      const impactSpeed = pendingImpactSpeed.get(p.body.id) ?? 0;

      // Also check dash body proximity so zoomie headbutt cleanly smashes objects
      if (isCatDashing) {
        const ddx = p.body.position.x - catBody.position.x;
        const ddy = p.body.position.y - catBody.position.y;
        const ddz = p.body.position.z - catBody.position.z;
        if (Math.hypot(ddx, ddy, ddz) < 0.88) {
          p.body.wakeUp();
          const fx = Math.sin(catYaw);
          const fz = Math.cos(catYaw);
          p.body.applyImpulse(new CANNON.Vec3(fx * 7.5, 3.2, fz * 7.5));
          pendingImpactSpeed.set(p.body.id, Math.max(impactSpeed, p.meta.breakSpeed + 1.2));
        }
      }

      const finalImpact = pendingImpactSpeed.get(p.body.id) ?? 0;
      const outcome = evaluatePropImpact({
        meta: p.meta,
        status: p.status,
        impactSpeed: finalImpact,
        tiltAngleRad,
        currentY: p.body.position.y,
        isCatRagdoll: ragdollActive,
        isCatDashing,
      });

      if (outcome) {
        const prevPhase = rulesState.phase;
        rulesState = applyChaosEvent(rulesState, p.meta.room, outcome);
        if (rulesState.score > loadBestScore()) {
          saveBestScore(rulesState.score);
        }

        if (outcome.didSpill) {
          p.status.spilled = true;
          const spillFloorY = findSurfaceBelow(p.body.position.x, p.body.position.y, p.body.position.z);
          propSystem.spawnSpillPuddle(
            p.body.position.x,
            spillFloorY,
            p.body.position.z,
            p.meta.spillColor ?? 0x4c2b17,
            p.meta.category === 'decor' ? 0.65 : 0.78,
          );
          _vB.set(p.body.position.x, p.body.position.y, p.body.position.z);
          propSystem.spawnShatterBurst(_vB, p.meta.spillColor ?? 0x4c2b17, 7);
          audio.playSpill();
        }

        if (outcome.didKnock) {
          p.status.knocked = true;
          p.flashTimer = 0.06;
        }

        if (outcome.didBreak) {
          p.status.broken = true;
          _vB.set(p.body.position.x, p.body.position.y, p.body.position.z);
          _vC.set(p.body.velocity.x, p.body.velocity.y, p.body.velocity.z);

          if (p.meta.canShatter) {
            // Shatter completely into 3D flying shards!
            p.mesh.visible = false;
            p.body.collisionResponse = false;
            p.body.type = CANNON.Body.KINEMATIC;
            p.body.velocity.set(0, 0, 0);
            p.body.position.set(0, -15, 0);
            propSystem.spawnShatterBurst(_vB, p.shardColor, 16, _vC);
            audio.playShatter(p.meta.category === 'glass' || p.meta.category === 'electronics');
          } else {
            // Non-shattering objects (books, cereal, milk, paint, toaster) stay tumbled on floor with a burst!
            p.flashTimer = 0.1;
            propSystem.spawnShatterBurst(_vB, p.shardColor, 10, _vC);
            audio.playThud(1.0);
          }

          hitstopTimer = 0.032;
          trauma = Math.min(1, trauma + 0.32);
        }

        if (prevPhase === 'playing' && rulesState.phase === 'gameover') {
          audio.playFanfare();
        }
      }
    }
    pendingImpactSpeed.clear();
  };

  const stepPlayingSimulation = (dt: number) => {
    // Advance cooldowns
    dashCooldown = Math.max(0, dashCooldown - dt);
    meowCooldown = Math.max(0, meowCooldown - dt);
    swipeTimer = Math.max(0, swipeTimer - dt);
    jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);

    // Camera keyboard turning (Q/E or Left/Right arrow backup when desired)
    const turnSpeed = 2.2;
    if (heldKeys.has('KeyQ')) cameraYaw += turnSpeed * dt;
    if (heldKeys.has('KeyC')) cameraYaw -= turnSpeed * dt;

    // Grounded check via surface height + velocity tolerance
    const floorY = findSurfaceBelow(catBody.position.x, catBody.position.y, catBody.position.z);
    const heightAboveFloor = catBody.position.y - CAT_RADIUS - floorY;
    const grounded = heightAboveFloor <= 0.11 && catBody.velocity.y <= 1.2;

    if (grounded) {
      if (!wasGrounded && catBody.velocity.y < -2.4) {
        squashX = 1.22;
        squashY = 0.78;
        audio.playLand(Math.min(1, Math.abs(catBody.velocity.y) / 8));
      }
      coyoteTimer = 0.12;
    } else {
      coyoteTimer = Math.max(0, coyoteTimer - dt);
    }
    wasGrounded = grounded;

    // Ragdoll auto-recovery timer
    if (ragdollActive) {
      ragdollTimer -= dt;
      if (ragdollTimer <= 0) {
        exitRagdoll();
      }
    }

    // Movement input relative to camera yaw
    let inputForward = 0;
    let inputRight = 0;
    if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) inputForward += 1;
    if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) inputForward -= 1;
    if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) inputRight += 1;
    if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) inputRight -= 1;

    // Camera looks from behind cat along (-sin(cameraYaw), -cos(cameraYaw))
    const camFwdX = -Math.sin(cameraYaw);
    const camFwdZ = -Math.cos(cameraYaw);
    const camRightX = Math.cos(cameraYaw);
    const camRightZ = -Math.sin(cameraYaw);

    let moveX = camFwdX * inputForward + camRightX * inputRight;
    let moveZ = camFwdZ * inputForward + camRightZ * inputRight;
    const moveLen = Math.hypot(moveX, moveZ);

    if (!ragdollActive) {
      if (dashTimer > 0) {
        dashTimer = Math.max(0, dashTimer - dt);
      } else {
        const sprinting = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');
        const maxSpeed = sprinting ? 6.8 : 5.0;
        const accel = grounded ? 14 : 6.5;
        if (moveLen > 0.01) {
          moveX /= moveLen;
          moveZ /= moveLen;
          const targetVx = moveX * maxSpeed;
          const targetVz = moveZ * maxSpeed;
          const blend = 1 - Math.exp(-accel * dt);
          catBody.velocity.x = THREE.MathUtils.lerp(catBody.velocity.x, targetVx, blend);
          catBody.velocity.z = THREE.MathUtils.lerp(catBody.velocity.z, targetVz, blend);

          // Smoothly rotate cat toward movement direction
          const desiredYaw = Math.atan2(moveX, moveZ);
          let diff = desiredYaw - catYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          catYaw += diff * (1 - Math.exp(-13 * dt));

          // Gentle auto-align camera behind turning cat when not dragging
          if (!isDraggingLook && Math.abs(inputRight) > 0.1 && Math.abs(inputForward) > 0.1) {
            cameraYaw -= inputRight * 0.65 * dt;
          }
        } else if (grounded) {
          const brake = 1 - Math.exp(-11 * dt);
          catBody.velocity.x *= 1 - brake;
          catBody.velocity.z *= 1 - brake;
        }
      }

      // Jump execution (buffered + coyote time!)
      if (jumpBufferTimer > 0 && coyoteTimer > 0) {
        jumpBufferTimer = 0;
        coyoteTimer = 0;
        catBody.velocity.y = 7.1; // High agile housecat leap onto counters & tables!
        squashX = 0.84;
        squashY = 1.22;
        audio.playJump();
      }
    } else if (jumpBufferTimer > 0) {
      // Pressing Space recovers out of Ragdoll immediately!
      jumpBufferTimer = 0;
      exitRagdoll();
    }

    // Keep cat safely clamped inside house perimeter bounds
    const maxX = HOUSE_HALF_W - 0.5;
    const maxZ = HOUSE_HALF_D - 0.5;
    catBody.position.x = THREE.MathUtils.clamp(catBody.position.x, -maxX, maxX);
    catBody.position.z = THREE.MathUtils.clamp(catBody.position.z, -maxZ, maxZ);
    if (catBody.position.y < CAT_RADIUS) {
      catBody.position.y = CAT_RADIUS;
      if (catBody.velocity.y < 0) catBody.velocity.y = 0;
    }

    // Step Cannon-es rigid body world
    world.step(1 / 60, dt, 3);

    // Tick pure game timer & check timed end
    const prevPhase = rulesState.phase;
    rulesState = tickRulesState(rulesState, dt);
    if (prevPhase === 'playing' && rulesState.phase === 'gameover') {
      saveBestScore(rulesState.bestScore);
      audio.playFanfare();
    }
  };

  const updateCatVisualAndCamera = (dt: number) => {
    // Exponentially damp squash-and-stretch back to 1
    squashX = THREE.MathUtils.damp(squashX, 1, 10, dt);
    squashY = THREE.MathUtils.damp(squashY, 1, 10, dt);

    // Sync cat visual root to physics body (centered vertically during ragdoll so cat never clips floor)
    const floorY = findSurfaceBelow(catBody.position.x, catBody.position.y, catBody.position.z);
    if (ragdollActive) {
      catVisual.root.position.set(
        catBody.position.x,
        Math.max(floorY + 0.24, catBody.position.y),
        catBody.position.z,
      );
      catVisual.root.quaternion.set(
        catBody.quaternion.x,
        catBody.quaternion.y,
        catBody.quaternion.z,
        catBody.quaternion.w,
      );
    } else {
      catVisual.root.position.set(
        catBody.position.x,
        catBody.position.y - CAT_RADIUS,
        catBody.position.z,
      );
      catVisual.root.rotation.set(0, catYaw, 0);
    }

    const horizSpeed = Math.hypot(catBody.velocity.x, catBody.velocity.z);
    const grounded = catBody.position.y - CAT_RADIUS - floorY <= 0.14;
    catVisual.updateAnimation({
      dt,
      time: elapsedVisualTime,
      speed: rulesState.phase === 'playing' ? horizSpeed : 0,
      grounded,
      verticalVel: catBody.velocity.y,
      swipeProgress: swipeTimer > 0 ? 1 - swipeTimer / 0.24 : 0,
      dashActive: dashTimer > 0,
      ragdoll: ragdollActive,
      squashX,
      squashY,
      floorY,
    });

    // Camera choreography
    if (rulesState.phase === 'title') {
      // Live World Camera Tour orbiting the sunlit living room & open-plan house
      const tourAngle = elapsedVisualTime * 0.22;
      _vA.set(
        -2.2 + Math.cos(tourAngle) * 4.4,
        2.45 + Math.sin(tourAngle * 0.7) * 0.25,
        2.4 + Math.sin(tourAngle) * 3.5,
      );
      _vB.set(-2.5, 0.65, 2.35);
      const dampA = 1 - Math.exp(-3.5 * dt);
      cameraPos.lerp(_vA, dampA);
      cameraLookAt.lerp(_vB, dampA);
      camera.position.copy(cameraPos);
      camera.lookAt(cameraLookAt);
      camera.fov = THREE.MathUtils.damp(camera.fov, 52, 5, dt);
      camera.updateProjectionMatrix();
    } else {
      // Third-person agile chase camera with wall pull-in raycast & impact shake
      const targetDist = 3.9;
      _vB.set(catBody.position.x, catBody.position.y + 0.45, catBody.position.z);
      const horizDist = Math.cos(cameraPitch) * targetDist;
      const vertDist = Math.sin(cameraPitch) * targetDist + 0.55;
      _vA.set(
        _vB.x + Math.sin(cameraYaw) * horizDist,
        _vB.y + vertDist,
        _vB.z + Math.cos(cameraYaw) * horizDist,
      );

      // Wall pull-in raycast so camera never clips outside perimeter walls
      _vC.copy(_vA).sub(_vB);
      const desiredLen = _vC.length();
      if (desiredLen > 0.05) {
        _vD.copy(_vC).divideScalar(desiredLen);
        _raycaster.set(_vB, _vD);
        _raycaster.near = 0.2;
        _raycaster.far = desiredLen;
        const hits = _raycaster.intersectObjects(house.wallMeshes, false);
        if (hits.length > 0) {
          const pullDist = Math.max(1.25, hits[0].distance - 0.35);
          _vA.copy(_vB).addScaledVector(_vD, pullDist);
        }
      }

      // Keep camera safely inside house bounds
      _vA.x = THREE.MathUtils.clamp(_vA.x, -HOUSE_HALF_W + 0.45, HOUSE_HALF_W - 0.45);
      _vA.z = THREE.MathUtils.clamp(_vA.z, -HOUSE_HALF_D + 0.45, HOUSE_HALF_D - 0.45);
      _vA.y = THREE.MathUtils.clamp(_vA.y, 0.85, 4.4);

      const camSmooth = 1 - Math.exp(-9.5 * dt);
      cameraPos.lerp(_vA, camSmooth);
      cameraLookAt.lerp(_vB, 1 - Math.exp(-13 * dt));

      // Decaying trauma^2 camera shake
      trauma = Math.max(0, trauma - dt * 1.9);
      const shake = trauma * trauma * 0.14;
      camera.position.set(
        cameraPos.x + (Math.random() - 0.5) * shake,
        cameraPos.y + (Math.random() - 0.5) * shake,
        cameraPos.z + (Math.random() - 0.5) * shake,
      );
      camera.lookAt(cameraLookAt);

      // Subtle FOV kick during zoomie dash
      const targetFov = dashTimer > 0 ? 61 : 54;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, dt);
        camera.updateProjectionMatrix();
      }
    }
  };

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameHandle = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameHandle = window.setTimeout(cb, 80);
        }
      };
      frameHandle = window.setTimeout(poll, 5);
    } else {
      frameHandle = window.setTimeout(cb, 80);
    }
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const rawDt = (now - lastTimestamp) / 1000;
    lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (rulesState.phase !== 'paused') {
      elapsedVisualTime += dt;
    }

    if (rulesState.phase === 'playing') {
      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
      } else {
        stepPlayingSimulation(dt);
      }
      processPropPhysicsAndScoring(dt);
      propSystem.updateEffects(dt);
      updateCatVisualAndCamera(dt);
      emitHud();
    } else if (rulesState.phase === 'title' || rulesState.phase === 'gameover') {
      propSystem.updateEffects(dt);
      updateCatVisualAndCamera(dt);
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameHandle = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    startGame,
    setMode,
    pauseGame,
    resumeGame,
    restartGame,
    returnToTitle,
    toggleMute,
    triggerVerb,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameHandle);
      clearTimeout(frameHandle);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputsOnBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      audio.dispose();
      catVisual.dispose();
      propSystem.dispose();
      house.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
