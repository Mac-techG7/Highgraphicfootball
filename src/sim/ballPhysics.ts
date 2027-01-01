// Ported from Documentation/FOOTBALL_SIMULATION.md §5 (Layer 5: HighGraphicFootball.BallPhysics)
// Pure TypeScript, zero DOM / Three.js dependencies. 240 Hz sub-stepped semi-implicit Euler.

import {
  BallEnvironment,
  BallPossessionState,
  BallState,
  GoalGeometry,
  KickType,
  PlayerState,
  SimConstants,
} from './contracts';

export interface BallStepResult {
  hitPost: boolean;
  hitGoalNet: number; // 0, -1, or +1
  scoredGoalTeam: number; // -1 if no goal, 0 if home (+Z) or 1 if away (-Z) depending on attackDir
  scoredGoalZSign: number; // +1 if crossed +Z goal line, -1 if crossed -Z goal line
  bouncedHard: boolean;
  bounceSpeed: number;
  hitPlayerId: number;
}

const BALL_CROSS_AREA = Math.PI * SimConstants.BallRadius * SimConstants.BallRadius;
const SPIN_DECAY_TAU = 1.5;

export const GOALS: GoalGeometry[] = [
  {
    goalLineZ: -SimConstants.HalfPitchLength,
    opensToward: 1,
    halfWidth: SimConstants.GoalWidth * 0.5,
    crossbarHeight: SimConstants.GoalHeight,
    postRadius: SimConstants.GoalPostRadius,
    netDepth: SimConstants.GoalNetDepth,
  },
  {
    goalLineZ: SimConstants.HalfPitchLength,
    opensToward: -1,
    halfWidth: SimConstants.GoalWidth * 0.5,
    crossbarHeight: SimConstants.GoalHeight,
    postRadius: SimConstants.GoalPostRadius,
    netDepth: SimConstants.GoalNetDepth,
  },
];

export function stepBallPhysics(
  ball: BallState,
  players: PlayerState[],
  env: BallEnvironment,
  dt: number
): BallStepResult {
  const result: BallStepResult = {
    hitPost: false,
    hitGoalNet: 0,
    scoredGoalTeam: -1,
    scoredGoalZSign: 0,
    bouncedHard: false,
    bounceSpeed: 0,
    hitPlayerId: -1,
  };

  if (ball.possession === BallPossessionState.Dead) {
    ball.velocity.x = 0;
    ball.velocity.y = 0;
    ball.velocity.z = 0;
    ball.spin.x = 0;
    ball.spin.y = 0;
    ball.spin.z = 0;
    return result;
  }

  // If held by goalkeeper, attach gently to GK hands
  if (ball.possession === BallPossessionState.GoalkeeperHeld && ball.owner >= 0) {
    const gk = players[ball.owner];
    if (gk) {
      ball.position.x = gk.position.x + Math.sin(gk.facingYaw) * 0.42;
      ball.position.y = 1.15;
      ball.position.z = gk.position.z + Math.cos(gk.facingYaw) * 0.42;
      ball.velocity.x = gk.velocity.x;
      ball.velocity.y = 0;
      ball.velocity.z = gk.velocity.z;
    }
    return result;
  }

  const substeps = SimConstants.BallSubstepsPerTick;
  const h = dt / substeps;
  const r = SimConstants.BallRadius;
  const m = SimConstants.BallMass;
  const invM = 1 / m;
  const dragConst = 0.5 * env.airDensity * env.dragCoeff * BALL_CROSS_AREA;
  const magnusConst = 0.5 * env.airDensity * env.magnusCoeff * BALL_CROSS_AREA * r;
  const spinDecay = Math.exp(-h / SPIN_DECAY_TAU);

  for (let s = 0; s < substeps; s++) {
    const prevZ = ball.position.z;

    // Relative air velocity
    const rx = ball.velocity.x - env.windX;
    const ry = ball.velocity.y;
    const rz = ball.velocity.z - env.windZ;
    const speed = Math.sqrt(rx * rx + ry * ry + rz * rz);

    let ax = 0;
    let ay = -env.gravity;
    let az = 0;

    if (speed > 0.05) {
      // Quadratic aerodynamic drag
      const fd = -dragConst * speed * invM;
      ax += fd * rx;
      ay += fd * ry;
      az += fd * rz;

      // Magnus effect: omega x v
      const wx = ball.spin.x;
      const wy = ball.spin.y;
      const wz = ball.spin.z;
      const mx = wy * rz - wz * ry;
      const my = wz * rx - wx * rz;
      const mz = wx * ry - wy * rx;
      ax += mx * magnusConst * invM * 2.2;
      ay += my * magnusConst * invM * 2.2;
      az += mz * magnusConst * invM * 2.2;
    }

    // Semi-implicit Euler integration
    ball.velocity.x += ax * h;
    ball.velocity.y += ay * h;
    ball.velocity.z += az * h;

    // Clamp peak speed to avoid runaway numerical spikes
    const vLenSq = ball.velocity.x * ball.velocity.x + ball.velocity.y * ball.velocity.y + ball.velocity.z * ball.velocity.z;
    if (vLenSq > 44 * 44) {
      const scale = 44 / Math.sqrt(vLenSq);
      ball.velocity.x *= scale;
      ball.velocity.y *= scale;
      ball.velocity.z *= scale;
    }

    ball.position.x += ball.velocity.x * h;
    ball.position.y += ball.velocity.y * h;
    ball.position.z += ball.velocity.z * h;

    ball.spin.x *= spinDecay;
    ball.spin.y *= spinDecay;
    ball.spin.z *= spinDecay;

    // Ground collision & rolling resistance
    if (ball.position.y <= r) {
      ball.position.y = r;
      if (ball.velocity.y < -0.35) {
        const impactSpeed = -ball.velocity.y;
        ball.velocity.y = impactSpeed * env.groundRestitution;
        if (impactSpeed > 3.5) {
          result.bouncedHard = true;
          result.bounceSpeed = Math.max(result.bounceSpeed, impactSpeed);
        }
        // Friction couples spin & horizontal velocity
        const frictionFactor = 1 - env.groundFriction * 0.22;
        ball.velocity.x = ball.velocity.x * frictionFactor + ball.spin.z * r * env.groundFriction * 0.28;
        ball.velocity.z = ball.velocity.z * frictionFactor - ball.spin.x * r * env.groundFriction * 0.28;
        ball.spin.x *= 0.72;
        ball.spin.z *= 0.72;
      } else {
        ball.velocity.y = 0;
        const hSpeed = Math.sqrt(ball.velocity.x * ball.velocity.x + ball.velocity.z * ball.velocity.z);
        if (hSpeed > 0.01) {
          const decel = env.groundRollingResistance * env.gravity * h * 18;
          const nextSpeed = Math.max(0, hSpeed - decel);
          const ratio = nextSpeed / hSpeed;
          ball.velocity.x *= ratio;
          ball.velocity.z *= ratio;
          // Visual rolling spin matches ground travel
          ball.spin.x = ball.velocity.z / r;
          ball.spin.z = -ball.velocity.x / r;
        } else {
          ball.velocity.x = 0;
          ball.velocity.z = 0;
          ball.spin.x = 0;
          ball.spin.z = 0;
        }
      }
    }

    // Swept sphere vs goal posts, crossbar, net containment
    for (let g = 0; g < GOALS.length; g++) {
      const goal = GOALS[g];
      const postSumR = r + goal.postRadius;
      const postSumRSq = postSumR * postSumR;

      // Left & right upright posts
      const postXs = [-goal.halfWidth, goal.halfWidth];
      for (let p = 0; p < 2; p++) {
        const px = postXs[p];
        if (ball.position.y <= goal.crossbarHeight + r) {
          const dx = ball.position.x - px;
          const dz = ball.position.z - goal.goalLineZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < postSumRSq && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            ball.position.x = px + nx * postSumR;
            ball.position.z = goal.goalLineZ + nz * postSumR;
            const vn = ball.velocity.x * nx + ball.velocity.z * nz;
            if (vn < 0) {
              ball.velocity.x -= 1.72 * vn * nx;
              ball.velocity.z -= 1.72 * vn * nz;
              ball.velocity.x *= 0.85;
              ball.velocity.z *= 0.85;
              result.hitPost = true;
            }
          }
        }
      }

      // Crossbar cylinder along X from -halfWidth to +halfWidth
      if (Math.abs(ball.position.x) <= goal.halfWidth + postSumR) {
        const dy = ball.position.y - goal.crossbarHeight;
        const dz = ball.position.z - goal.goalLineZ;
        const distSq = dy * dy + dz * dz;
        if (distSq < postSumRSq && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const ny = dy / dist;
          const nz = dz / dist;
          ball.position.y = goal.crossbarHeight + ny * postSumR;
          ball.position.z = goal.goalLineZ + nz * postSumR;
          const vn = ball.velocity.y * ny + ball.velocity.z * nz;
          if (vn < 0) {
            ball.velocity.y -= 1.72 * vn * ny;
            ball.velocity.z -= 1.72 * vn * nz;
            ball.velocity.y *= 0.85;
            ball.velocity.z *= 0.85;
            result.hitPost = true;
          }
        }
      }

      // Goal line crossing detection
      const behindSign = -goal.opensToward; // +1 for +Z goal, -1 for -Z goal
      const wasInFront = behindSign > 0 ? prevZ <= goal.goalLineZ + r : prevZ >= goal.goalLineZ - r;
      const isBehind = behindSign > 0 ? ball.position.z > goal.goalLineZ + r * 0.5 : ball.position.z < goal.goalLineZ - r * 0.5;
      if (
        wasInFront &&
        isBehind &&
        Math.abs(ball.position.x) < goal.halfWidth - r * 0.15 &&
        ball.position.y < goal.crossbarHeight - r * 0.15
      ) {
        result.scoredGoalZSign = behindSign;
      }

      // Net damping zone behind the goal line
      const depthIntoGoal = (ball.position.z - goal.goalLineZ) * behindSign;
      if (
        depthIntoGoal > 0 &&
        depthIntoGoal < goal.netDepth + 0.5 &&
        Math.abs(ball.position.x) <= goal.halfWidth + 0.1 &&
        ball.position.y <= goal.crossbarHeight + 0.15
      ) {
        const netBack = goal.netDepth - r;
        if (depthIntoGoal >= netBack) {
          ball.position.z = goal.goalLineZ + behindSign * netBack;
          ball.velocity.z *= -0.18;
          ball.velocity.x *= 0.45;
          ball.velocity.y *= 0.5;
          result.hitGoalNet = behindSign;
        }
        if (Math.abs(ball.position.x) >= goal.halfWidth - r) {
          ball.position.x = Math.sign(ball.position.x) * (goal.halfWidth - r);
          ball.velocity.x *= -0.22;
          result.hitGoalNet = behindSign;
        }
        if (ball.position.y >= goal.crossbarHeight - r) {
          ball.position.y = goal.crossbarHeight - r;
          ball.velocity.y *= -0.2;
          result.hitGoalNet = behindSign;
        }
        // Subtle net drag so ball settles naturally inside the goal
        const netDrag = Math.exp(-3.2 * h);
        ball.velocity.x *= netDrag;
        ball.velocity.z *= netDrag;
      }
    }

    // Player capsule deflection (only when loose so dribbling stays glued)
    if (ball.possession === BallPossessionState.Loose && s === 0) {
      for (let i = 0; i < players.length; i++) {
        const pl = players[i];
        if (pl.isSentOff) continue;
        // Skip very recent kicker so ball cleanly clears the boot
        if (ball.lastTouchPlayerId === pl.id && ball.lastKickType !== KickType.DribbleTouch) {
          const dxk = ball.position.x - pl.position.x;
          const dzk = ball.position.z - pl.position.z;
          if (dxk * dxk + dzk * dzk < 0.75 * 0.75 && ball.velocity.x * dxk + ball.velocity.z * dzk > 0) {
            continue;
          }
        }
        const capR = 0.36 + r;
        if (ball.position.y > 1.85) continue;
        const dx = ball.position.x - pl.position.x;
        const dz = ball.position.z - pl.position.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < capR * capR && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const vn = ball.velocity.x * nx + ball.velocity.z * nz;
          if (vn < -1.8) {
            ball.position.x = pl.position.x + nx * capR;
            ball.position.z = pl.position.z + nz * capR;
            ball.velocity.x = (ball.velocity.x - 1.35 * vn * nx) * 0.55 + pl.velocity.x * 0.35;
            ball.velocity.z = (ball.velocity.z - 1.35 * vn * nz) * 0.55 + pl.velocity.z * 0.35;
            ball.velocity.y *= 0.6;
            result.hitPlayerId = pl.id;
            break;
          }
        }
      }
    }
  }

  return result;
}
