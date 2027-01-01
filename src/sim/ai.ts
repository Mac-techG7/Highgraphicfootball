// Ported from Documentation/FOOTBALL_SIMULATION.md §7 (Layer 7: HighGraphicFootball.FootballAI)
// Pure TypeScript, zero DOM / Three.js dependencies.

import {
  AiDifficulty,
  BallPossessionState,
  BallState,
  DefensiveLine,
  FormationDef,
  InputButtons,
  MatchPhase,
  MatchState,
  Mentality,
  PlayerIdentity,
  PlayerInput,
  PlayerRole,
  PlayerState,
  PressingIntensity,
  RestartType,
  SimConstants,
  TacticalInstructions,
  TeamState,
  TeamWidth,
  createEmptyInput,
} from './contracts';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function getFormationWorldPos(
  formation: FormationDef,
  slotIndex: number,
  attackDir: number,
  ball: BallState,
  hasPossession: boolean,
  tactics: TacticalInstructions
): { x: number; z: number } {
  const slot = formation.slots[slotIndex];
  if (slot.role === PlayerRole.Goalkeeper) {
    return {
      x: clamp(ball.position.x * 0.16, -4.5, 4.5),
      z: -attackDir * (SimConstants.HalfPitchLength - 2.6),
    };
  }

  const widthMult = tactics.width === TeamWidth.Wide ? 1.12 : tactics.width === TeamWidth.Narrow ? 0.85 : 1.0;
  const lineShift = tactics.line === DefensiveLine.High ? 0.08 : tactics.line === DefensiveLine.Deep ? -0.07 : 0;
  const mentalityShift = (tactics.mentality - Mentality.Balanced) * 0.045;
  const possShift = hasPossession ? 0.085 + slot.attackingDuty * 0.016 : -0.065 - slot.defensiveDuty * 0.008;

  // Base pitch coords (own goal line -> opp goal line)
  const baseWorldX = slot.baseX * SimConstants.HalfPitchWidth * 0.88 * widthMult * attackDir;
  const baseYNorm = clamp(slot.baseY + lineShift + mentalityShift + possShift, 0.12, 0.9);
  const baseWorldZ = (baseYNorm - 0.5) * SimConstants.PitchLength * attackDir;

  // Shift toward ball: 55% X, 38% Z (per FOOTBALL_SIMULATION.md §7)
  const ballZNorm = ball.position.z / SimConstants.HalfPitchLength;
  const shiftX = ball.position.x * 0.48;
  const shiftZ = ballZNorm * 14 * (slot.line === 3 ? 0.85 : slot.line === 2 ? 0.7 : 0.48);

  return {
    x: clamp(baseWorldX * 0.65 + shiftX, -SimConstants.HalfPitchWidth + 2.5, SimConstants.HalfPitchWidth - 2.5),
    z: clamp(baseWorldZ + shiftZ, -SimConstants.HalfPitchLength + 3, SimConstants.HalfPitchLength - 3),
  };
}

export class TeamAiBrain {
  private lastDecisionTick: number[] = new Array(11).fill(-100);
  private cachedInputs: PlayerInput[] = Array.from({ length: 11 }, () => createEmptyInput());

  reset(): void {
    this.lastDecisionTick.fill(-100);
    for (let i = 0; i < 11; i++) {
      this.cachedInputs[i] = createEmptyInput();
    }
  }

  evaluateTeam(
    teamId: 0 | 1,
    teamState: TeamState,
    formation: FormationDef,
    identities: PlayerIdentity[],
    players: PlayerState[],
    ball: BallState,
    match: MatchState,
    difficulty: AiDifficulty,
    humanControlledId: number,
    humanPressing: boolean,
    outInputs: PlayerInput[]
  ): void {
    const startIdx = teamId * 11;
    const attackDir = teamState.attackDirection;
    const oppGoalZ = attackDir * SimConstants.HalfPitchLength;
    const ownGoalZ = -attackDir * SimConstants.HalfPitchLength;
    const teamHasBall =
      ball.owner >= 0 && identities[ball.owner].team === teamId
        ? true
        : ball.possession === BallPossessionState.Loose && ball.lastTouchTeamId === teamId;

    // Difficulty scalars
    const diffScale =
      difficulty === AiDifficulty.Amateur
        ? 0.55
        : difficulty === AiDifficulty.SemiProfessional
          ? 0.72
          : difficulty === AiDifficulty.Professional
            ? 0.86
            : difficulty === AiDifficulty.WorldClass
              ? 0.96
              : 1.05;

    // Find closest outfield players to ball for chasing / pressing
    let closestIdx = -1;
    let closestDistSq = Infinity;
    let secondClosestIdx = -1;
    let secondDistSq = Infinity;

    for (let s = 1; s < 11; s++) {
      const idx = startIdx + s;
      const p = players[idx];
      if (p.isSentOff || idx === humanControlledId) continue;
      const dx = p.position.x - ball.position.x;
      const dz = p.position.z - ball.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < closestDistSq) {
        secondClosestIdx = closestIdx;
        secondDistSq = closestDistSq;
        closestIdx = idx;
        closestDistSq = dSq;
      } else if (dSq < secondDistSq) {
        secondClosestIdx = idx;
        secondDistSq = dSq;
      }
    }

    const decisionInterval = Math.max(4, Math.round(SimConstants.TickRate / SimConstants.AiDecisionRate));

    for (let s = 0; s < 11; s++) {
      const idx = startIdx + s;
      if (idx === humanControlledId) continue;

      const p = players[idx];
      if (p.isSentOff) {
        outInputs[idx] = createEmptyInput();
        continue;
      }

      // Always keep restart taker / GK / ball carrier responsive; stagger off-ball AI
      const isUrgent =
        ball.owner === idx ||
        s === 0 ||
        idx === closestIdx ||
        (match.phase === MatchPhase.RestartReady && match.restart.taker === idx) ||
        (match.phase === MatchPhase.KickOff && match.restart.taker === idx);

      if (!isUrgent && match.tick - this.lastDecisionTick[s] < decisionInterval && (match.tick + s) % decisionInterval !== 0) {
        const cached = this.cachedInputs[s];
        cached.pressed = 0;
        outInputs[idx] = cached;
        continue;
      }

      this.lastDecisionTick[s] = match.tick;
      const input = createEmptyInput();

      // Handle KickOff & Set pieces when AI is the taker
      if (
        (match.phase === MatchPhase.KickOff || match.phase === MatchPhase.RestartReady) &&
        match.restart.taker === idx
      ) {
        const waitTicks = match.phase === MatchPhase.KickOff ? 55 : 70;
        if (match.tick - match.phaseStartTick > waitTicks) {
          // Pick a friendly target ahead or nearby
          const targetId = this.findBestPassTarget(idx, teamId, attackDir, players, identities, ball, match.phase === MatchPhase.KickOff);
          if (targetId >= 0) {
            const tp = players[targetId].position;
            input.aimYaw = Math.atan2(tp.x - p.position.x, tp.z - p.position.z);
          } else {
            input.aimYaw = Math.atan2(-p.position.x, oppGoalZ - p.position.z);
          }
          input.pressed =
            match.restart.type === RestartType.Corner || match.restart.type === RestartType.GoalKick
              ? InputButtons.LoftedPass
              : InputButtons.ShortPass;
          input.aimPower = match.restart.type === RestartType.Corner ? 0.72 : 0.55;
          input.charge = input.aimPower;
        }
        this.cachedInputs[s] = input;
        outInputs[idx] = input;
        continue;
      }

      // Goal celebration / setup: hold position
      if (match.phase === MatchPhase.GoalCelebration) {
        if (teamId === match.lastGoalTeam) {
          const scorer = match.lastGoalScorer >= 0 ? players[match.lastGoalScorer] : p;
          this.steerTo(p, scorer.position.x + Math.cos(s * 1.4) * 2.5, scorer.position.z + Math.sin(s * 1.4) * 2.5, input, idx === match.lastGoalScorer ? 1.0 : 0.5);
        }
        this.cachedInputs[s] = input;
        outInputs[idx] = input;
        continue;
      }

      if (match.phase !== MatchPhase.InPlay) {
        // Move smoothly to home / restart position during setup
        const home = getFormationWorldPos(formation, s, attackDir, ball, teamId === match.kickOffTeam, teamState.tactics);
        const zClamped =
          match.phase === MatchPhase.KickOffSetup || match.phase === MatchPhase.KickOff
            ? attackDir > 0
              ? Math.min(home.z, -2.5)
              : Math.max(home.z, 2.5)
            : home.z;
        this.steerTo(p, home.x, zClamped, input, 0.7);
        this.cachedInputs[s] = input;
        outInputs[idx] = input;
        continue;
      }

      // --- GOALKEEPER BRAIN ---
      if (s === 0) {
        if (ball.possession === BallPossessionState.GoalkeeperHeld && ball.owner === idx) {
          if (match.tick - ball.lastTouchTick > 90) {
            const tgt = this.findBestPassTarget(idx, teamId, attackDir, players, identities, ball, false);
            if (tgt >= 0) {
              const tp = players[tgt].position;
              input.aimYaw = Math.atan2(tp.x - p.position.x, tp.z - p.position.z);
            } else {
              input.aimYaw = attackDir > 0 ? 0 : Math.PI;
            }
            input.pressed = Math.abs(ball.position.z - oppGoalZ) > 65 ? InputButtons.LoftedPass : InputButtons.ShortPass;
            input.aimPower = 0.65;
            input.charge = 0.65;
          }
          this.cachedInputs[s] = input;
          outInputs[idx] = input;
          continue;
        }

        // Arc positioning between ball and goal centre
        const goalCentreX = 0;
        const dxBall = ball.position.x - goalCentreX;
        const dzBall = ball.position.z - ownGoalZ;
        const distBall = Math.sqrt(dxBall * dxBall + dzBall * dzBall);
        const arcDist = clamp(distBall * 0.14, 1.4, 5.2);
        const gkX = clamp((dxBall / Math.max(distBall, 1)) * arcDist * 1.45, -3.4, 3.4);
        const gkZ = ownGoalZ + attackDir * clamp(1.2 + arcDist * 0.45, 1.0, 4.5);

        // Charge out if loose ball is inside the box and closest
        const ballInOwnBox =
          Math.abs(ball.position.x) < SimConstants.PenaltyAreaWidth * 0.48 &&
          Math.abs(ball.position.z - ownGoalZ) < SimConstants.PenaltyAreaLength - 1.5;
        if (ballInOwnBox && ball.owner === -1 && Math.hypot(ball.velocity.x, ball.velocity.z) < 8) {
          this.steerTo(p, ball.position.x, ball.position.z, input, 0.95);
        } else {
          this.steerTo(p, gkX, gkZ, input, 0.8);
        }
        this.cachedInputs[s] = input;
        outInputs[idx] = input;
        continue;
      }

      // --- BALL CARRIER DECISION ---
      if (ball.owner === idx) {
        const distToOppGoal = Math.hypot(p.position.x, oppGoalZ - p.position.z);
        const nearestOpp = this.findNearestOpponent(idx, teamId, players, identities);
        const oppDist = nearestOpp >= 0 ? Math.hypot(players[nearestOpp].position.x - p.position.x, players[nearestOpp].position.z - p.position.z) : 99;

        // 1. Shoot if within range and angle is decent
        if (distToOppGoal < 24 * (0.9 + diffScale * 0.1) && Math.abs(p.position.x) < 19) {
          const shotBias = distToOppGoal < 15 ? 0.24 : distToOppGoal < 20 ? 0.08 : 0.03;
          const randRoll = ((match.tick * 37 + idx * 17) % 100) / 100;
          if (randRoll < shotBias * diffScale) {
            const aimCornerX = p.position.x > 0 ? -2.35 : 2.35;
            input.aimYaw = Math.atan2(aimCornerX - p.position.x, oppGoalZ - p.position.z);
            const power = clamp(0.55 + distToOppGoal * 0.015, 0.55, 0.92);
            input.aimPower = power;
            input.charge = power;
            input.pressed = InputButtons.Shoot;
            this.cachedInputs[s] = input;
            outInputs[idx] = input;
            continue;
          }
        }

        // 2. Pass when pressured or better teammate is open
        const passTarget = this.findBestPassTarget(idx, teamId, attackDir, players, identities, ball, false);
        const passRoll = ((match.tick * 53 + idx * 29) % 100) / 100;
        const pressured = oppDist < 4.8;
        if (passTarget >= 0 && ((pressured && passRoll < 0.22 * diffScale) || passRoll < 0.045 * diffScale)) {
          const tp = players[passTarget].position;
          const tVel = players[passTarget].velocity;
          const d = Math.hypot(tp.x - p.position.x, tp.z - p.position.z);
          const forwardGain = (tp.z - p.position.z) * attackDir;
          if (d > 26) {
            input.pressed = InputButtons.LoftedPass;
            input.aimYaw = Math.atan2(tp.x - p.position.x, tp.z - p.position.z);
            input.aimPower = clamp(d / 38, 0.45, 0.92);
            input.charge = input.aimPower;
          } else if (forwardGain > 8 && d > 11 && passRoll < 0.14) {
            const lead = d / 19;
            input.pressed = InputButtons.ThroughPass;
            input.aimYaw = Math.atan2(tp.x + tVel.x * lead - p.position.x, tp.z + tVel.z * lead - p.position.z);
            input.aimPower = clamp(d / 28, 0.42, 0.85);
            input.charge = input.aimPower;
          } else {
            input.pressed = InputButtons.ShortPass;
            input.aimYaw = Math.atan2(tp.x - p.position.x, tp.z - p.position.z);
            input.aimPower = clamp(d / 24, 0.35, 0.8);
            input.charge = input.aimPower;
          }
          this.cachedInputs[s] = input;
          outInputs[idx] = input;
          continue;
        }

        // 3. Otherwise dribble aggressively toward opponent goal (with slight lane weaving)
        const targetX = clamp(p.position.x * 0.72 + (oppDist < 3.5 ? (p.position.x > 0 ? -7 : 7) : 0), -26, 26);
        const targetZ = oppGoalZ - attackDir * 6;
        this.steerTo(p, targetX, targetZ, input, distToOppGoal > 18 ? 0.92 : 0.75);
        this.cachedInputs[s] = input;
        outInputs[idx] = input;
        continue;
      }

      // --- OFF-BALL AI ---
      const home = getFormationWorldPos(formation, s, attackDir, ball, teamHasBall, teamState.tactics);
      const isHumanTeam = humanControlledId >= 0 && Math.floor(humanControlledId / 11) === teamId;
      const shouldPress =
        !teamHasBall &&
        (idx === closestIdx ||
          (isHumanTeam && humanPressing && idx === secondClosestIdx) ||
          (teamState.tactics.pressing >= PressingIntensity.High && idx === secondClosestIdx && Math.sqrt(secondDistSq) < 16));

      if (shouldPress) {
        this.steerTo(p, ball.position.x, ball.position.z, input, 0.95);
        const dBall = Math.hypot(ball.position.x - p.position.x, ball.position.z - p.position.z);
        if (ball.owner >= 0 && identities[ball.owner].team !== teamId && dBall < 1.55) {
          const tackleRoll = ((match.tick * 19 + idx * 11) % 100) / 100;
          if (tackleRoll < 0.06 * diffScale) {
            input.pressed = InputButtons.StandingTackle;
          } else if (dBall > 1.15 && dBall < 2.2 && tackleRoll > 0.988) {
            input.pressed = InputButtons.SlidingTackle;
          }
        }
      } else if (ball.owner === -1 && idx === closestIdx) {
        // Intercept loose ball
        const leadT = 0.25;
        this.steerTo(p, ball.position.x + ball.velocity.x * leadT, ball.position.z + ball.velocity.z * leadT, input, 0.96);
      } else if (teamHasBall && formation.slots[s].line >= 2 && ball.owner >= 0) {
        // Support runs ahead of ball carrier
        const forwardPush = formation.slots[s].line === 3 ? 6 : 2.5;
        const runX = clamp(home.x + (home.x - ball.position.x) * 0.1, -29, 29);
        const runZ = clamp(home.z + attackDir * forwardPush, -SimConstants.HalfPitchLength + 6, SimConstants.HalfPitchLength - 6);
        // Stay onside behind last defender approx
        this.steerTo(p, runX, runZ, input, 0.68);
      } else {
        this.steerTo(p, home.x, home.z, input, 0.55);
      }

      this.cachedInputs[s] = input;
      outInputs[idx] = input;
    }
  }

  private steerTo(p: PlayerState, tx: number, tz: number, input: PlayerInput, urgency: number): void {
    const dx = tx - p.position.x;
    const dz = tz - p.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 0.55) {
      input.moveX = 0;
      input.moveZ = 0;
      return;
    }
    const mag = clamp(dist / 3.5, 0.35, 1.0);
    input.moveX = (dx / dist) * mag;
    input.moveZ = (dz / dist) * mag;
    if (urgency > 0.78 && dist > 3.5 && p.stamina > 0.18) {
      input.held |= InputButtons.Sprint;
    }
  }

  private findNearestOpponent(
    idx: number,
    teamId: 0 | 1,
    players: PlayerState[],
    identities: PlayerIdentity[]
  ): number {
    const p = players[idx];
    let best = -1;
    let bestSq = Infinity;
    for (let i = 0; i < players.length; i++) {
      if (identities[i].team === teamId || players[i].isSentOff) continue;
      const dx = players[i].position.x - p.position.x;
      const dz = players[i].position.z - p.position.z;
      const sq = dx * dx + dz * dz;
      if (sq < bestSq) {
        bestSq = sq;
        best = i;
      }
    }
    return best;
  }

  private findBestPassTarget(
    passerIdx: number,
    teamId: 0 | 1,
    attackDir: number,
    players: PlayerState[],
    identities: PlayerIdentity[],
    ball: BallState,
    kickOffMode: boolean
  ): number {
    const passer = players[passerIdx];
    let bestId = -1;
    let bestScore = -Infinity;

    for (let i = teamId * 11 + 1; i < teamId * 11 + 11; i++) {
      if (i === passerIdx || players[i].isSentOff) continue;
      const cand = players[i];
      const dx = cand.position.x - passer.position.x;
      const dz = cand.position.z - passer.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 4.5 || dist > 36) continue;
      if (kickOffMode && dist > 16) continue;

      // Forward progress score
      const progress = (dz * attackDir) / 25;
      // Check opponent lane blockage
      let lanePenalty = 0;
      for (let o = 0; o < players.length; o++) {
        if (identities[o].team === teamId || players[o].isSentOff) continue;
        const ox = players[o].position.x - passer.position.x;
        const oz = players[o].position.z - passer.position.z;
        const t = clamp((ox * dx + oz * dz) / (dist * dist), 0.1, 0.95);
        const cx = ox - dx * t;
        const cz = oz - dz * t;
        const lineDist = Math.sqrt(cx * cx + cz * cz);
        if (lineDist < 2.2) lanePenalty += (2.2 - lineDist) * 1.4;
      }

      // Openness around receiver
      let oppNear = 12;
      for (let o = 0; o < players.length; o++) {
        if (identities[o].team === teamId || players[o].isSentOff) continue;
        const d = Math.hypot(players[o].position.x - cand.position.x, players[o].position.z - cand.position.z);
        if (d < oppNear) oppNear = d;
      }

      const offsidePenalty = !kickOffMode && cand.isInOffsidePosition ? 1.8 : 0;
      const distScore = 1 - Math.abs(dist - 15) / 25;
      const score = progress * 1.15 + oppNear * 0.22 + distScore * 0.7 - lanePenalty - offsidePenalty;
      if (score > bestScore) {
        bestScore = score;
        bestId = i;
      }
    }

    return bestId;
  }
}
