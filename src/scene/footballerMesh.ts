// Composite articulated multi-part 3D footballer model (THREE.Group).
// Driven strictly by PlayerState from the pure 60 Hz MatchWorld.
import * as THREE from 'three';
import { KitDef, PlayerActionState, PlayerIdentity } from '../sim/contracts';
import { createJerseyTexture, createNumberTexture } from './textures';

export interface FootballerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  selectRing: THREE.Mesh;
  staminaArc: THREE.Mesh;
  updatePose: (
    x: number,
    y: number,
    z: number,
    yaw: number,
    speed: number,
    stridePhase: number,
    action: PlayerActionState,
    actionProgress: number,
    isSelected: boolean,
    stamina: number,
    diveDir: number
  ) => void;
  dispose: () => void;
}

// Shared static geometries for all 22 footballers (keeps GPU memory & draw setup minimal)
let sharedGeos: {
  torso: THREE.BoxGeometry;
  shorts: THREE.BoxGeometry;
  head: THREE.SphereGeometry;
  hair: THREE.SphereGeometry;
  arm: THREE.CylinderGeometry;
  leg: THREE.CylinderGeometry;
  sock: THREE.CylinderGeometry;
  boot: THREE.BoxGeometry;
  numPlane: THREE.PlaneGeometry;
  shadow: THREE.PlaneGeometry;
  ring: THREE.RingGeometry;
  staminaArc: THREE.RingGeometry;
} | null = null;

function getSharedGeos() {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    torso: new THREE.BoxGeometry(0.46, 0.56, 0.26),
    shorts: new THREE.BoxGeometry(0.44, 0.28, 0.27),
    head: new THREE.SphereGeometry(0.145, 14, 12),
    hair: new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    arm: new THREE.CylinderGeometry(0.055, 0.048, 0.52, 8),
    leg: new THREE.CylinderGeometry(0.075, 0.06, 0.42, 8),
    sock: new THREE.CylinderGeometry(0.058, 0.05, 0.36, 8),
    boot: new THREE.BoxGeometry(0.11, 0.08, 0.24),
    numPlane: new THREE.PlaneGeometry(0.28, 0.28),
    shadow: new THREE.PlaneGeometry(1.1, 1.1),
    ring: new THREE.RingGeometry(0.62, 0.78, 28),
    staminaArc: new THREE.RingGeometry(0.84, 0.91, 28, 1, 0, Math.PI * 2),
  };
  return sharedGeos;
}

export function buildFootballerRig(
  identity: PlayerIdentity,
  kit: KitDef,
  shadowTex: THREE.CanvasTexture,
  maxAniso: number
): FootballerRig {
  const g = getSharedGeos();
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isGk = identity.slot === 0;
  const jerseyTex = createJerseyTexture(kit, isGk, maxAniso);
  const numTex = createNumberTexture(identity.kitNumber, isGk ? '#ffffff' : kit.numberColor);

  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: isGk ? kit.gkSecondary : kit.shorts,
    roughness: 0.78,
    metalness: 0.02,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: isGk ? kit.gkPrimary : kit.socks,
    roughness: 0.82,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: identity.skinTone,
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: identity.hairColor,
    roughness: 0.9,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: identity.team === 0 ? 0x111827 : 0xf8fafc,
    roughness: 0.35,
    metalness: 0.18,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.48,
    metalness: 0.05,
  });
  const numMat = new THREE.MeshBasicMaterial({
    map: numTex,
    transparent: true,
    depthWrite: false,
  });

  // Scale height smoothly around 1.82m baseline
  const hScale = identity.height / 1.82;
  bodyGroup.scale.set(1, hScale, 1);

  // Pelvis / Shorts
  const shorts = new THREE.Mesh(g.shorts, shortsMat);
  shorts.position.y = 0.88;
  shorts.castShadow = true;
  bodyGroup.add(shorts);

  // Torso Jersey
  const torso = new THREE.Mesh(g.torso, jerseyMat);
  torso.position.y = 1.26;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Back kit number quad
  const numBack = new THREE.Mesh(g.numPlane, numMat);
  numBack.position.set(0, 1.3, -0.135);
  numBack.rotation.y = Math.PI;
  bodyGroup.add(numBack);

  // Head + hair cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0.01);
  const head = new THREE.Mesh(g.head, skinMat);
  head.castShadow = true;
  headGroup.add(head);
  const hair = new THREE.Mesh(g.hair, hairMat);
  hair.position.y = 0.015;
  headGroup.add(hair);
  bodyGroup.add(headGroup);

  // Left & Right Arms (pivoted at shoulder)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.48, 0);
  const lArmMesh = new THREE.Mesh(g.arm, skinMat);
  lArmMesh.position.y = -0.24;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  if (isGk) {
    const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.11), gloveMat);
    lGlove.position.y = -0.49;
    leftArm.add(lGlove);
  }
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.48, 0);
  const rArmMesh = new THREE.Mesh(g.arm, skinMat);
  rArmMesh.position.y = -0.24;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  if (isGk) {
    const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.11), gloveMat);
    rGlove.position.y = -0.49;
    rightArm.add(rGlove);
  }
  bodyGroup.add(rightArm);

  // Left & Right Legs (pivoted at hip)
  const makeLeg = (xOff: number) => {
    const lg = new THREE.Group();
    lg.position.set(xOff, 0.82, 0);
    const thigh = new THREE.Mesh(g.leg, skinMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    lg.add(thigh);
    const sock = new THREE.Mesh(g.sock, sockMat);
    sock.position.y = -0.54;
    sock.castShadow = true;
    lg.add(sock);
    const boot = new THREE.Mesh(g.boot, bootMat);
    boot.position.set(0, -0.74, 0.055);
    boot.castShadow = true;
    lg.add(boot);
    return lg;
  };
  const leftLeg = makeLeg(-0.125);
  const rightLeg = makeLeg(0.125);
  bodyGroup.add(leftLeg);
  bodyGroup.add(rightLeg);

  // Ground contact shadow plane
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.6,
  });
  const shadowMesh = new THREE.Mesh(g.shadow, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  // Controlled player crisp pitch ring indicator
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const selectRing = new THREE.Mesh(g.ring, ringMat);
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.04;
  selectRing.visible = false;
  root.add(selectRing);

  const staminaMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const staminaArc = new THREE.Mesh(g.staminaArc, staminaMat);
  staminaArc.rotation.x = -Math.PI / 2;
  staminaArc.position.y = 0.038;
  staminaArc.visible = false;
  root.add(staminaArc);

  function updatePose(
    x: number,
    y: number,
    z: number,
    yaw: number,
    speed: number,
    stridePhase: number,
    action: PlayerActionState,
    actionProgress: number,
    isSelected: boolean,
    stamina: number,
    diveDir: number
  ): void {
    root.position.set(x, y, z);
    root.rotation.y = yaw;

    selectRing.visible = isSelected;
    staminaArc.visible = isSelected && stamina < 0.85;
    if (staminaArc.visible) {
      staminaArc.scale.setScalar(0.92 + stamina * 0.08);
      staminaMat.color.setHex(stamina < 0.3 ? 0xef4444 : 0xf59e0b);
    }

    // Reset body transform before applying pose
    bodyGroup.position.set(0, 0, 0);
    bodyGroup.rotation.set(0, 0, 0);

    const runAmt = Math.min(1, speed / 7.5);
    const swing = Math.sin(stridePhase) * 0.92 * runAmt;

    // Slight forward lean when sprinting
    bodyGroup.rotation.x = runAmt * 0.14;
    // Stride bounce
    bodyGroup.position.y = Math.abs(Math.sin(stridePhase)) * 0.055 * runAmt;

    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    leftArm.rotation.x = -swing * 0.85;
    rightArm.rotation.x = swing * 0.85;
    leftArm.rotation.z = -0.14;
    rightArm.rotation.z = 0.14;

    if (action === PlayerActionState.PrepareShot || action === PlayerActionState.PreparePass) {
      rightLeg.rotation.x = -0.95 * actionProgress;
      leftArm.rotation.x = -0.45;
      rightArm.rotation.x = 0.55;
      bodyGroup.rotation.x = -0.1 * actionProgress;
    } else if (action === PlayerActionState.ShotFollowThrough || action === PlayerActionState.PassFollowThrough) {
      const k = 1 - actionProgress;
      rightLeg.rotation.x = 1.05 * k;
      bodyGroup.rotation.x = 0.18 * k;
    } else if (action === PlayerActionState.SlidingTackle) {
      bodyGroup.position.y = -0.45;
      bodyGroup.rotation.x = -1.18;
      rightLeg.rotation.x = -0.25;
      leftLeg.rotation.x = 0.4;
      leftArm.rotation.z = -0.6;
      rightArm.rotation.z = 0.6;
    } else if (action === PlayerActionState.SlideRecover || action === PlayerActionState.GettingUp) {
      bodyGroup.position.y = -0.35 * (1 - actionProgress);
      bodyGroup.rotation.x = -0.6 * (1 - actionProgress);
    } else if (action === PlayerActionState.Fallen || action === PlayerActionState.Tackled) {
      bodyGroup.position.y = -0.58;
      bodyGroup.rotation.x = -1.35;
    } else if (action === PlayerActionState.GoalkeeperDive) {
      const d = diveDir || 1;
      bodyGroup.position.y = 0.25 + Math.sin(actionProgress * Math.PI) * 0.35;
      bodyGroup.rotation.z = -d * 1.32;
      leftArm.rotation.z = -2.4;
      rightArm.rotation.z = 2.4;
    } else if (action === PlayerActionState.Celebrate) {
      bodyGroup.position.y = Math.abs(Math.sin(stridePhase * 2.2)) * 0.18;
      leftArm.rotation.z = -2.6;
      rightArm.rotation.z = 2.6;
    } else if (action === PlayerActionState.GoalkeeperHold) {
      leftArm.rotation.x = -1.1;
      rightArm.rotation.x = -1.1;
    }
  }

  function dispose(): void {
    jerseyTex.dispose();
    numTex.dispose();
    jerseyMat.dispose();
    shortsMat.dispose();
    sockMat.dispose();
    skinMat.dispose();
    hairMat.dispose();
    bootMat.dispose();
    gloveMat.dispose();
    numMat.dispose();
    shadowMat.dispose();
    ringMat.dispose();
    staminaMat.dispose();
  }

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    selectRing,
    staminaArc,
    updatePose,
    dispose,
  };
}
