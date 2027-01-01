// Ported from Documentation/FOOTBALL_SIMULATION.md (Layers 2, 5, 7)
// Pure TypeScript authoritative 60 Hz MatchWorld. Zero DOM / Three.js dependencies.

import { TeamAiBrain } from './ai';
import { stepBallPhysics } from './ballPhysics';
import {
  BallEnvironment,
  BallPossessionState,
  BallState,
  HudSnapshot,
  InputButtons,
  KickType,
  MatchConfig,
  MatchEvent,
  MatchEventId,
  MatchPeriod,
  MatchPhase,
  MatchState,
  PlayerActionState,
  PlayerControlMode,
  PlayerIdentity,
  PlayerInput,
  PlayerLocomotionState,
  PlayerRole,
  PlayerState,
  PlayerStatistics,
  ReplayFrame,
  RestartType,
  SimConstants,
  StopReason,
  TacticalInstructions,
  TeamDef,
  TeamState,
  createEmptyInput,
  createEmptyTeamStats,
  getBallEnvironmentForWeather,
} from './contracts';
import { getFormationById, getTeamById } from './data';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function moveTowardAngle(current: number, target: number, maxDelta: number): number {
  const diff = wrapAngle(target - current);
  if (Math.abs(diff) <= maxDelta) return target;
  return wrapAngle(current + Math.sign(diff) * maxDelta);
}

const REPLAY_BUFFER_LEN = 60 * 10; // Last 10 seconds at 60 Hz

export class MatchWorld {
  config: MatchConfig;
  homeTeam: TeamDef;
  awayTeam: TeamDef;
  identities: PlayerIdentity[] = [];
  players: PlayerState[] = [];
  playerStats: PlayerStatistics[] = [];
  inputs: PlayerInput[] = Array.from({ length: SimConstants.PlayerCount }, () => createEmptyInput());
  teams: [TeamState, TeamState];
  ball: BallState;
  env: BallEnvironment;
  match: MatchState;
  selectedPlayerId: number;
  events: MatchEvent[] = [];
  onEvent?: (ev: MatchEvent) => void;

  // Replay ring buffer
  replayBuffer: ReplayFrame[] = [];
  replayWriteIdx = 0;
  replayCount = 0;

  // Subtle seeded PRNG
  private rngState = 1;
  private aiBrains: [TeamAiBrain, TeamAiBrain] = [new TeamAiBrain(), new TeamAiBrain()];
  private switchCooldownTicks = 0;
  private lastBannerText = '';
  private lastBannerSubtext = '';
  private lastBannerKind: HudSnapshot['bannerKind'] = null;
  private bannerExpireTick = 0;
  private lastCommentaryLine = 'Welcome to Stadium Arena for live 11v11 football action.';

  constructor(config: MatchConfig) {
    this.config = config;
    this.homeTeam = getTeamById(config.homeTeamId);
    this.awayTeam = getTeamById(config.awayTeamId);
    this.env = getBallEnvironmentForWeather(config.weather);
    this.rngState = config.seed || 20270101;

    this.teams = [
      {
        id: 0,
        attackDirection: 1,
        formationId: config.homeFormationId,
        tactics: { ...config.homeTactics },
        score: 0,
        stats: createEmptyTeamStats(),
      },
      {
        id: 1,
        attackDirection: -1,
        formationId: config.awayFormationId,
        tactics: { ...config.awayTactics },
        score: 0,
        stats: createEmptyTeamStats(),
      },
    ];

    this.ball = {
      position: { x: 0, y: SimConstants.BallRadius, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      spin: { x: 0, y: 0, z: 0 },
      possession: BallPossessionState.Dead,
      owner: -1,
      lastTouchPlayerId: -1,
      lastTouchTeamId: -1,
      lastKickType: KickType.None,
      lastTouchTick: 0,
      pendingKickReceiver: -1,
      pendingKickTeam: -1,
      pendingKickType: KickType.None,
      pendingKickTick: 0,
      pendingKickOffsideIds: [],
      netHitSide: 0,
      netHitPoint: { x: 0, y: 1.2, z: 0 },
      netHitStrength: 0,
    };

    // Display clock scale so full half shows 45:00
    const clockScale = (45 * 60) / Math.max(30, config.halfLengthSeconds);

    this.match = {
      tick: 0,
      phase: MatchPhase.KickOffSetup,
      period: MatchPeriod.FirstHalf,
      clockSeconds: 0,
      addedTimeSeconds: 0,
      stopReason: StopReason.None,
      restart: {
        type: RestartType.KickOff,
        team: 0,
        taker: 9,
        position: { x: 0, y: SimConstants.BallRadius, z: 0 },
        readyTick: 0,
      },
      kickOffTeam: 0,
      phaseStartTick: 0,
      isBallInPlay: false,
      halfLengthSeconds: config.halfLengthSeconds,
      clockScale,
      lastGoalScorer: -1,
      lastGoalTeam: -1,
      lastGoalMinute: 0,
      lastEventBanner: '',
      lastEventBannerTick: 0,
    };

    this.selectedPlayerId = config.mode === 'singleplayer' ? 9 : -1;
    this.buildRosters();
    this.placePlayersForKickOff(true);
    this.initReplayBuffer();
    this.emitEvent(MatchEventId.MatchStarted, 0, -1, `${this.homeTeam.shortName} vs ${this.awayTeam.shortName}`);
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private initReplayBuffer(): void {
    this.replayBuffer = [];
    for (let i = 0; i < REPLAY_BUFFER_LEN; i++) {
      this.replayBuffer.push({
        playersX: new Float32Array(22),
        playersY: new Float32Array(22),
        playersZ: new Float32Array(22),
        playersYaw: new Float32Array(22),
        playersAction: new Uint8Array(22),
        playersActionProg: new Float32Array(22),
        playersSpeed: new Float32Array(22),
        playersStride: new Float32Array(22),
        ballX: 0,
        ballY: SimConstants.BallRadius,
        ballZ: 0,
        ballSpinX: 0,
        ballSpinY: 0,
        ballSpinZ: 0,
        netHitSide: 0,
        netHitStrength: 0,
      });
    }
  }

  private buildRosters(): void {
    this.identities = [];
    this.players = [];
    this.playerStats = [];
    const teamDefs = [this.homeTeam, this.awayTeam];

    for (let t = 0; t < 2; t++) {
      const def = teamDefs[t];
      const formation = getFormationById(this.teams[t].formationId);
      for (let s = 0; s < 11; s++) {
        const id = t * 11 + s;
        const prof = def.roster[s];
        const slot = formation.slots[s];
        this.identities.push({
          id,
          team: t as 0 | 1,
          slot: s,
          role: slot.role,
          kitNumber: prof.number,
          name: prof.name,
          height: prof.height,
          pace: prof.pace,
          shooting: prof.shooting,
          passing: prof.passing,
          dribbling: prof.dribbling,
          defending: prof.defending,
          gk: prof.gk,
          skinTone: prof.skinTone,
          hairColor: prof.hairColor,
          isCaptain: s === 2,
        });
        this.players.push({
          id,
          position: { x: 0, y: 0, z: 0 },
          velocity: { x: 0, y: 0, z: 0 },
          facingYaw: t === 0 ? 0 : Math.PI,
          action: PlayerActionState.None,
          actionId: 0,
          actionProgress: 0,
          actionTimeRemaining: 0,
          actionDuration: 0,
          actionKickApplied: false,
          actionTargetYaw: 0,
          actionPower: 0,
          actionKickType: KickType.None,
          actionTargetPos: { x: 0, y: 0, z: 0 },
          actionReceiverId: -1,
          diveDir: 0,
          locomotion: PlayerLocomotionState.Idle,
          controlMode: id === this.selectedPlayerId ? PlayerControlMode.Human : PlayerControlMode.Ai,
          isSelected: id === this.selectedPlayerId,
          isGoalkeeper: s === 0,
          hasYellowCard: false,
          isSentOff: false,
          isInOffsidePosition: false,
          stamina: 1,
          speed: 0,
          moveDirRel: 0,
          dribbleCooldown: 0,
          stridePhase: s * 0.7,
          kickOffFoot: 1,
        });
        this.playerStats.push({
          id,
          goals: 0,
          assists: 0,
          shots: 0,
          passesAttempted: 0,
          passesCompleted: 0,
          tacklesWon: 0,
          saves: 0,
          foulsCommitted: 0,
          yellowCards: 0,
          redCards: 0,
          touches: 0,
          distanceCovered: 0,
          rating: 6.5,
        });
      }
    }
  }

  setWeather(weather: MatchConfig['weather']): void {
    this.config.weather = weather;
    this.env = getBallEnvironmentForWeather(weather);
  }

  setTactics(teamId: 0 | 1, tactics: TacticalInstructions): void {
    this.teams[teamId].tactics = { ...tactics };
  }

  setBanner(text: string, subtext: string, kind: HudSnapshot['bannerKind'], durationSeconds = 2.6): void {
    this.lastBannerText = text;
    this.lastBannerSubtext = subtext;
    this.lastBannerKind = kind;
    this.bannerExpireTick = this.match.tick + Math.round(durationSeconds * SimConstants.TickRate);
  }

  private emitEvent(id: MatchEventId, team: number, player: number, detail = '', secondaryPlayer = -1): void {
    const pName = player >= 0 && this.identities[player] ? this.identities[player].name : '';
    const tName = team === 0 ? this.homeTeam.shortName : team === 1 ? this.awayTeam.shortName : '';
    if (id === MatchEventId.KickOffTaken) {
      this.lastCommentaryLine = `${tName} get play underway from the centre spot.`;
    } else if (id === MatchEventId.GoalScored) {
      this.lastCommentaryLine = `GOAL! ${pName} finishes brilliantly for ${tName}!`;
    } else if (id === MatchEventId.ShotTaken) {
      this.lastCommentaryLine = `${pName} tries a shot for ${tName}!`;
    } else if (id === MatchEventId.GoalkeeperSave) {
      this.lastCommentaryLine = `Superb save by ${pName} to keep ${tName} in it!`;
    } else if (id === MatchEventId.BallHitPost) {
      this.lastCommentaryLine = `Off the woodwork! So close to a goal.`;
    } else if (id === MatchEventId.TackleWon) {
      this.lastCommentaryLine = `Clean tackle won by ${pName}.`;
    } else if (id === MatchEventId.YellowCard) {
      this.lastCommentaryLine = `The referee shows a yellow card to ${pName}.`;
    } else if (id === MatchEventId.RedCard) {
      this.lastCommentaryLine = `Red card! ${pName} is sent off!`;
    } else if (id === MatchEventId.CornerAwarded) {
      this.lastCommentaryLine = `Corner kick awarded to ${tName}.`;
    } else if (id === MatchEventId.GoalKickAwarded) {
      this.lastCommentaryLine = `Goal kick for ${tName}.`;
    } else if (id === MatchEventId.ThrowInAwarded) {
      this.lastCommentaryLine = `Throw-in to ${tName}.`;
    } else if (id === MatchEventId.HalfTime) {
      this.lastCommentaryLine = `Half-time whistle: ${this.homeTeam.shortName} ${this.teams[0].score} – ${this.teams[1].score} ${this.awayTeam.shortName}.`;
    } else if (id === MatchEventId.FullTime) {
      this.lastCommentaryLine = `Full-time! Final score: ${this.homeTeam.shortName} ${this.teams[0].score} – ${this.teams[1].score} ${this.awayTeam.shortName}.`;
    }

    const ev: MatchEvent = {
      id,
      tick: this.match.tick,
      team,
      player,
      secondaryPlayer,
      position: { ...this.ball.position },
      detail,
    };
    this.events.push(ev);
    if (this.events.length > 60) this.events.shift();
    if (this.onEvent) this.onEvent(ev);
  }

  placePlayersForKickOff(instant = true): void {
    const koTeam = this.match.kickOffTeam;
    const takerId = koTeam * 11 + 9;
    this.match.restart = {
      type: RestartType.KickOff,
      team: koTeam,
      taker: takerId,
      position: { x: 0, y: SimConstants.BallRadius, z: 0 },
      readyTick: this.match.tick,
    };

    for (let t = 0; t < 2; t++) {
      const formation = getFormationById(this.teams[t].formationId);
      const dir = this.teams[t].attackDirection;
      for (let s = 0; s < 11; s++) {
        const idx = t * 11 + s;
        const p = this.players[idx];
        const slot = formation.slots[s];
        let x = slot.baseX * SimConstants.HalfPitchWidth * 0.85 * dir;
        let z = (slot.baseY * 0.56 - 0.5) * SimConstants.PitchLength * dir;
        if (s === 0) {
          x = 0;
          z = -dir * (SimConstants.HalfPitchLength - 2.2);
        } else if (t === koTeam && s === 9) {
          x = 0;
          z = -dir * 0.75;
        } else if (t === koTeam && s === 10) {
          x = 3.2 * dir;
          z = -dir * 1.4;
        } else {
          // Keep everyone strictly inside their own half and outside centre circle for defending team
          if (dir > 0) z = Math.min(z, -2.5);
          else z = Math.max(z, 2.5);
          if (t !== koTeam) {
            const dist = Math.hypot(x, z);
            if (dist < SimConstants.CentreCircleRadius + 1.2) {
              const push = (SimConstants.CentreCircleRadius + 1.2) / Math.max(dist, 0.1);
              x *= push;
              z *= push;
            }
          }
        }
        if (instant) {
          p.position.x = x;
          p.position.y = 0;
          p.position.z = z;
          p.velocity.x = 0;
          p.velocity.y = 0;
          p.velocity.z = 0;
          p.facingYaw = dir > 0 ? 0 : Math.PI;
          p.action = PlayerActionState.None;
          p.actionTimeRemaining = 0;
          p.speed = 0;
        }
      }
    }

    this.ball.position = { x: 0, y: SimConstants.BallRadius, z: 0 };
    this.ball.velocity = { x: 0, y: 0, z: 0 };
    this.ball.spin = { x: 0, y: 0, z: 0 };
    this.ball.possession = BallPossessionState.Dead;
    this.ball.owner = -1;
    this.ball.pendingKickReceiver = -1;
    this.ball.netHitStrength = 0;
    this.ball.netHitSide = 0;

    if (this.config.mode === 'singleplayer' && koTeam === 0) {
      this.selectPlayer(takerId);
    } else if (this.config.mode === 'singleplayer' && koTeam === 1) {
      this.selectPlayer(9);
    }
  }

  selectPlayer(id: number): void {
    if (id < 0 || id >= 22 || this.players[id].isSentOff) return;
    if (this.selectedPlayerId >= 0) {
      this.players[this.selectedPlayerId].isSelected = false;
      this.players[this.selectedPlayerId].controlMode = PlayerControlMode.Ai;
    }
    this.selectedPlayerId = id;
    this.players[id].isSelected = true;
    this.players[id].controlMode = PlayerControlMode.Human;
    this.emitEvent(MatchEventId.ControlledPlayerChanged, 0, id);
  }

  switchToNearestToBall(teamId: 0 | 1): void {
    if (this.switchCooldownTicks > 0) return;
    let bestId = -1;
    let bestScore = Infinity;
    for (let s = 1; s < 11; s++) {
      const idx = teamId * 11 + s;
      const p = this.players[idx];
      if (p.isSentOff || idx === this.selectedPlayerId) continue;
      const d = Math.hypot(p.position.x - this.ball.position.x, p.position.z - this.ball.position.z);
      if (d < bestScore) {
        bestScore = d;
        bestId = idx;
      }
    }
    if (bestId >= 0) {
      this.selectPlayer(bestId);
      this.switchCooldownTicks = 12;
    }
  }

  startSecondHalf(): void {
    this.match.period = MatchPeriod.SecondHalf;
    this.match.clockSeconds = 0;
    this.match.addedTimeSeconds = 0;
    this.teams[0].attackDirection = -1;
    this.teams[1].attackDirection = 1;
    this.match.kickOffTeam = 1;
    this.match.phase = MatchPhase.KickOffSetup;
    this.match.phaseStartTick = this.match.tick;
    this.placePlayersForKickOff(true);
    this.setBanner('Second Half', 'Kick-off ready', 'whistle', 2.0);
    this.emitEvent(MatchEventId.PeriodStarted, -1, -1, 'Second Half');
  }

  tick(humanInput: PlayerInput): void {
    const dt = SimConstants.TickInterval;
    this.match.tick++;
    if (this.switchCooldownTicks > 0) this.switchCooldownTicks--;

    // Fade net deformation
    if (this.ball.netHitStrength > 0) {
      this.ball.netHitStrength = Math.max(0, this.ball.netHitStrength - dt * 1.4);
    }

    // Handle manual player switch
    if (this.config.mode === 'singleplayer' && (humanInput.pressed & InputButtons.SwitchPlayer) !== 0) {
      this.switchToNearestToBall(0);
    }

    // Phase progression
    if (this.match.phase === MatchPhase.KickOffSetup) {
      if (this.match.tick - this.match.phaseStartTick >= 45) {
        this.match.phase = MatchPhase.KickOff;
        this.match.phaseStartTick = this.match.tick;
        this.setBanner('Kick-off', this.match.kickOffTeam === 0 ? this.homeTeam.shortName : this.awayTeam.shortName, 'whistle', 1.6);
      }
    } else if (this.match.phase === MatchPhase.GoalCelebration) {
      if (this.match.tick - this.match.phaseStartTick >= 195) {
        this.match.phase = MatchPhase.KickOffSetup;
        this.match.phaseStartTick = this.match.tick;
        this.placePlayersForKickOff(true);
      }
    } else if (this.match.phase === MatchPhase.RestartSetup) {
      if (this.match.tick - this.match.phaseStartTick >= 45) {
        this.match.phase = MatchPhase.RestartReady;
        this.match.phaseStartTick = this.match.tick;
        this.ball.position = { ...this.match.restart.position };
        this.ball.velocity = { x: 0, y: 0, z: 0 };
        this.ball.possession = BallPossessionState.Dead;
        this.ball.owner = -1;
        // Teleport taker next to ball
        const taker = this.players[this.match.restart.taker];
        if (taker) {
          const dir = this.teams[this.identities[taker.id].team].attackDirection;
          taker.position.x = clamp(this.match.restart.position.x, -SimConstants.HalfPitchWidth + 0.6, SimConstants.HalfPitchWidth - 0.6);
          taker.position.z = clamp(this.match.restart.position.z - dir * 0.6, -SimConstants.HalfPitchLength + 0.6, SimConstants.HalfPitchLength - 0.6);
          taker.velocity.x = 0;
          taker.velocity.z = 0;
          taker.action = PlayerActionState.None;
          if (this.config.mode === 'singleplayer' && this.identities[taker.id].team === 0) {
            this.selectPlayer(taker.id);
          }
        }
      }
    } else if (this.match.phase === MatchPhase.HalfTime || this.match.phase === MatchPhase.FullTime) {
      return;
    }

    // Populate AI inputs
    const humanPressing = (humanInput.held & InputButtons.Pressure) !== 0;
    this.aiBrains[0].evaluateTeam(
      0,
      this.teams[0],
      getFormationById(this.teams[0].formationId),
      this.identities,
      this.players,
      this.ball,
      this.match,
      this.config.difficulty,
      this.selectedPlayerId,
      humanPressing,
      this.inputs
    );
    this.aiBrains[1].evaluateTeam(
      1,
      this.teams[1],
      getFormationById(this.teams[1].formationId),
      this.identities,
      this.players,
      this.ball,
      this.match,
      this.config.difficulty,
      this.selectedPlayerId,
      false,
      this.inputs
    );

    // Apply human input to selected player
    if (this.config.mode === 'singleplayer' && this.selectedPlayerId >= 0) {
      this.inputs[this.selectedPlayerId] = humanInput;
    }

    // Kick-off / restart taker initiates play on any pass/shoot/move press
    if (this.match.phase === MatchPhase.KickOff || this.match.phase === MatchPhase.RestartReady) {
      const takerId = this.match.restart.taker;
      const ti = this.inputs[takerId];
      const wantsKick =
        (ti.pressed & (InputButtons.ShortPass | InputButtons.ThroughPass | InputButtons.LoftedPass | InputButtons.Shoot)) !== 0;
      if (wantsKick) {
        const tp = this.players[takerId];
        const team = this.identities[takerId].team;
        const dir = this.teams[team].attackDirection;
        const yaw = this.resolveKickYaw(takerId, ti, InputButtons.ShortPass);
        const speed =
          this.match.restart.type === RestartType.Corner || this.match.restart.type === RestartType.GoalKick
            ? 20 + ti.aimPower * 8
            : this.match.restart.type === RestartType.Penalty
              ? 24 + ti.aimPower * 9
              : 13 + ti.aimPower * 7;
        const loft =
          this.match.restart.type === RestartType.Corner || this.match.restart.type === RestartType.GoalKick
            ? 8.5 + ti.aimPower * 3.5
            : this.match.restart.type === RestartType.ThrowIn
              ? 3.8
              : 0.4;
        this.ball.possession = BallPossessionState.Loose;
        this.ball.owner = -1;
        this.ball.velocity = {
          x: Math.sin(yaw) * speed,
          y: loft,
          z: Math.cos(yaw) * speed,
        };
        this.ball.spin = { x: 0, y: (this.rand() - 0.5) * 4, z: 0 };
        this.ball.lastTouchPlayerId = takerId;
        this.ball.lastTouchTeamId = team;
        this.ball.lastKickType =
          this.match.restart.type === RestartType.KickOff
            ? KickType.KickOff
            : this.match.restart.type === RestartType.Corner
              ? KickType.Corner
              : this.match.restart.type === RestartType.GoalKick
                ? KickType.GoalKick
                : this.match.restart.type === RestartType.Penalty
                  ? KickType.Penalty
                  : KickType.ShortPass;
        this.ball.lastTouchTick = this.match.tick;
        tp.action = PlayerActionState.PassFollowThrough;
        tp.actionDuration = 0.25;
        tp.actionTimeRemaining = 0.25;
        tp.facingYaw = yaw;

        this.match.phase = MatchPhase.InPlay;
        this.match.isBallInPlay = true;
        this.match.phaseStartTick = this.match.tick;
        this.emitEvent(
          this.match.restart.type === RestartType.KickOff ? MatchEventId.KickOffTaken : MatchEventId.RestartTaken,
          team,
          takerId,
          dir > 0 ? '' : ''
        );
      }
    }

    // Step player movement & actions
    this.stepPlayers(dt);
    this.separatePlayers();

    // Update offside informational flags
    this.updateOffsideFlags();

    // Handle ball possession, dribbling, GK catches, tackles
    if (this.match.phase === MatchPhase.InPlay) {
      this.stepPossessionAndTackles(dt);
      this.stepActions(dt);

      // Step 240 Hz ball physics
      const ballResult = stepBallPhysics(this.ball, this.players, this.env, dt);
      if (ballResult.hitPost) {
        const t = this.ball.lastTouchTeamId >= 0 ? this.ball.lastTouchTeamId : 0;
        this.teams[t].stats.shotsHitWoodwork++;
        this.emitEvent(MatchEventId.BallHitPost, t, this.ball.lastTouchPlayerId);
        this.setBanner('Woodwork!', 'Off the frame of the goal', 'whistle', 1.6);
      }
      if (ballResult.hitGoalNet !== 0) {
        this.ball.netHitSide = ballResult.hitGoalNet;
        this.ball.netHitPoint = { ...this.ball.position };
        this.ball.netHitStrength = clamp(Math.hypot(this.ball.velocity.x, this.ball.velocity.z) / 8 + 0.65, 0.45, 1.0);
      }
      if (ballResult.hitPlayerId >= 0) {
        this.registerTouch(ballResult.hitPlayerId, KickType.Header);
      }
      if (ballResult.scoredGoalZSign !== 0) {
        this.handleGoal(ballResult.scoredGoalZSign);
      } else {
        this.checkOutOfPlay();
      }

      // Clock & stoppage time
      this.match.clockSeconds += dt;
      if (this.ball.lastTouchTeamId >= 0) {
        this.teams[this.ball.lastTouchTeamId].stats.possessionSeconds += dt;
      }

      // Period end check
      if (this.match.clockSeconds >= this.match.halfLengthSeconds + this.match.addedTimeSeconds) {
        if (this.match.period === MatchPeriod.FirstHalf) {
          this.match.phase = MatchPhase.HalfTime;
          this.match.isBallInPlay = false;
          this.match.stopReason = StopReason.HalfTime;
          this.setBanner('Half-Time', `${this.homeTeam.code} ${this.teams[0].score} - ${this.teams[1].score} ${this.awayTeam.code}`, 'halftime', 6);
          this.emitEvent(MatchEventId.HalfTime, -1, -1);
        } else {
          this.match.phase = MatchPhase.FullTime;
          this.match.isBallInPlay = false;
          this.match.stopReason = StopReason.FullTime;
          this.setBanner('Full-Time', `${this.homeTeam.code} ${this.teams[0].score} - ${this.teams[1].score} ${this.awayTeam.code}`, 'fulltime', 10);
          this.emitEvent(MatchEventId.FullTime, -1, -1);
        }
      }

      // Auto-switch human to player who receives ball if defending team loses/gains it
      if (this.config.mode === 'singleplayer' && this.ball.owner >= 0 && this.identities[this.ball.owner].team === 0 && this.selectedPlayerId !== this.ball.owner) {
        this.selectPlayer(this.ball.owner);
      }
    } else if (this.match.phase === MatchPhase.GoalCelebration) {
      // Let ball settle softly inside net
      stepBallPhysics(this.ball, this.players, this.env, dt);
    }

    // Record tick to replay ring buffer
    this.recordReplayFrame();
  }

  private stepPlayers(dt: number): void {
    for (let i = 0; i < 22; i++) {
      const p = this.players[i];
      const id = this.identities[i];
      if (p.isSentOff) continue;

      if (p.dribbleCooldown > 0) p.dribbleCooldown = Math.max(0, p.dribbleCooldown - dt);

      // Progress active action timer
      if (p.action !== PlayerActionState.None && p.actionTimeRemaining > 0) {
        p.actionTimeRemaining -= dt;
        p.actionProgress = clamp(1 - p.actionTimeRemaining / Math.max(0.01, p.actionDuration), 0, 1);
        if (p.actionTimeRemaining <= 0) {
          if (p.action === PlayerActionState.SlidingTackle) {
            p.action = PlayerActionState.SlideRecover;
            p.actionDuration = 0.45;
            p.actionTimeRemaining = 0.45;
            p.actionProgress = 0;
          } else if (p.action === PlayerActionState.Fallen) {
            p.action = PlayerActionState.GettingUp;
            p.actionDuration = 0.35;
            p.actionTimeRemaining = 0.35;
            p.actionProgress = 0;
          } else if (p.action === PlayerActionState.PreparePass) {
            p.action = PlayerActionState.PassFollowThrough;
            p.actionDuration = 0.22;
            p.actionTimeRemaining = 0.22;
            p.actionProgress = 0;
          } else if (p.action === PlayerActionState.PrepareShot) {
            p.action = PlayerActionState.ShotFollowThrough;
            p.actionDuration = 0.28;
            p.actionTimeRemaining = 0.28;
            p.actionProgress = 0;
          } else if (p.action !== PlayerActionState.GoalkeeperHold) {
            p.action = PlayerActionState.None;
            p.actionTimeRemaining = 0;
            p.actionProgress = 0;
          }
        }
      }

      const inp = this.inputs[i];
      const moveLen = Math.hypot(inp.moveX, inp.moveZ);
      const isLocked =
        p.action === PlayerActionState.SlidingTackle ||
        p.action === PlayerActionState.SlideRecover ||
        p.action === PlayerActionState.Tackled ||
        p.action === PlayerActionState.Fallen ||
        p.action === PlayerActionState.GettingUp ||
        p.action === PlayerActionState.GoalkeeperDive;

      const sprinting = (inp.held & InputButtons.Sprint) !== 0 && moveLen > 0.2 && p.stamina > 0.08 && !isLocked;
      const staminaPenalty = p.stamina < 0.3 ? 0.86 + (p.stamina / 0.3) * 0.14 : 1.0;
      const dribblePenalty = this.ball.owner === i ? 0.93 : 1.0;
      const maxSpeed = (sprinting ? 8.1 * id.pace : 5.7 * id.pace) * staminaPenalty * dribblePenalty;

      if (sprinting) {
        p.stamina = Math.max(0.05, p.stamina - dt * 0.036);
      } else {
        p.stamina = Math.min(1, p.stamina + dt * (moveLen < 0.2 ? 0.042 : 0.018));
      }

      if (!isLocked) {
        const moveScale =
          p.action === PlayerActionState.PrepareShot || p.action === PlayerActionState.PreparePass
            ? 0.45
            : p.action === PlayerActionState.StandingTackle
              ? 0.3
              : 1.0;
        const targetVx = moveLen > 0.05 ? (inp.moveX / Math.max(moveLen, 1)) * Math.min(moveLen, 1) * maxSpeed * moveScale : 0;
        const targetVz = moveLen > 0.05 ? (inp.moveZ / Math.max(moveLen, 1)) * Math.min(moveLen, 1) * maxSpeed * moveScale : 0;
        const accel = moveLen > 0.05 ? (sprinting ? 14 : 19) : 22;
        const dxv = targetVx - p.velocity.x;
        const dzv = targetVz - p.velocity.z;
        const dvLen = Math.hypot(dxv, dzv);
        if (dvLen > 0.001) {
          const step = Math.min(dvLen, accel * dt);
          p.velocity.x += (dxv / dvLen) * step;
          p.velocity.z += (dzv / dvLen) * step;
        }
      } else if (p.action === PlayerActionState.SlidingTackle || p.action === PlayerActionState.GoalkeeperDive) {
        const damp = Math.exp(-3.4 * dt);
        p.velocity.x *= damp;
        p.velocity.z *= damp;
      } else {
        p.velocity.x *= Math.exp(-8 * dt);
        p.velocity.z *= Math.exp(-8 * dt);
      }

      const prevX = p.position.x;
      const prevZ = p.position.z;
      p.position.x = clamp(p.position.x + p.velocity.x * dt, -SimConstants.HalfPitchWidth - 4, SimConstants.HalfPitchWidth + 4);
      p.position.z = clamp(p.position.z + p.velocity.z * dt, -SimConstants.HalfPitchLength - 4, SimConstants.HalfPitchLength + 4);

      const moved = Math.hypot(p.position.x - prevX, p.position.z - prevZ);
      this.playerStats[i].distanceCovered += moved;
      this.teams[id.team].stats.distanceCovered += moved;

      p.speed = Math.hypot(p.velocity.x, p.velocity.z);
      if (p.speed > 0.35 && !isLocked) {
        const targetYaw = Math.atan2(p.velocity.x, p.velocity.z);
        const turnRate = p.speed > 6 ? 5.2 : 9.8; // rad/s
        p.facingYaw = moveTowardAngle(p.facingYaw, targetYaw, turnRate * dt);
      }

      // Locomotion & stride phase for crisp animation
      if (p.speed < 0.25) {
        p.locomotion = PlayerLocomotionState.Idle;
      } else if (p.speed < 2.2) {
        p.locomotion = PlayerLocomotionState.Walk;
      } else if (p.speed < 4.5) {
        p.locomotion = PlayerLocomotionState.Jog;
      } else if (p.speed < 6.4) {
        p.locomotion = PlayerLocomotionState.Run;
      } else {
        p.locomotion = PlayerLocomotionState.Sprint;
      }
      if (p.action === PlayerActionState.SlidingTackle) p.locomotion = PlayerLocomotionState.Slide;
      if (p.action === PlayerActionState.GoalkeeperDive) p.locomotion = PlayerLocomotionState.Dive;
      p.stridePhase += p.speed * dt * 1.45;
    }
  }

  private separatePlayers(): void {
    const minDist = 0.72;
    const minSq = minDist * minDist;
    for (let i = 0; i < 22; i++) {
      const a = this.players[i];
      if (a.isSentOff) continue;
      for (let j = i + 1; j < 22; j++) {
        const b = this.players[j];
        if (b.isSentOff) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minSq && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = (minDist - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.position.x -= nx * push;
          a.position.z -= nz * push;
          b.position.x += nx * push;
          b.position.z += nz * push;
        }
      }
    }
  }

  private updateOffsideFlags(): void {
    for (let i = 0; i < 22; i++) this.players[i].isInOffsidePosition = false;
    for (let t = 0; t < 2; t++) {
      const opp = 1 - t;
      const dir = this.teams[t].attackDirection;
      // Collect opponent Z positions sorted closest to opponent goal line
      const oppZs: number[] = [];
      for (let o = opp * 11; o < opp * 11 + 11; o++) {
        if (!this.players[o].isSentOff) oppZs.push(this.players[o].position.z * dir);
      }
      oppZs.sort((a, b) => b - a);
      const secondLastDef = oppZs.length >= 2 ? oppZs[1] : 52.5;
      const offsideLine = Math.max(0, this.ball.position.z * dir, secondLastDef);
      for (let s = 1; s < 11; s++) {
        const idx = t * 11 + s;
        if (this.players[idx].position.z * dir > offsideLine + 0.15) {
          this.players[idx].isInOffsidePosition = true;
        }
      }
    }
  }

  private stepPossessionAndTackles(dt: number): void {
    // 1. Goalkeeper dive interception against incoming shots
    for (let t = 0; t < 2; t++) {
      const gkIdx = t * 11;
      const gk = this.players[gkIdx];
      const ownGoalZ = -this.teams[t].attackDirection * SimConstants.HalfPitchLength;
      const ballComingTowardGoal = this.ball.velocity.z * (ownGoalZ - this.ball.position.z) > 0;
      const ballSpeed = Math.hypot(this.ball.velocity.x, this.ball.velocity.z);
      if (
        this.ball.owner === -1 &&
        ballComingTowardGoal &&
        ballSpeed > 10 &&
        Math.abs(this.ball.position.z - ownGoalZ) < 12 &&
        Math.abs(this.ball.position.z - ownGoalZ) > 0.5 &&
        gk.action === PlayerActionState.None
      ) {
        const timeToGk = Math.abs(gk.position.z - this.ball.position.z) / Math.max(Math.abs(this.ball.velocity.z), 0.1);
        if (timeToGk < 0.65) {
          const predX = this.ball.position.x + this.ball.velocity.x * timeToGk;
          const predY = this.ball.position.y + this.ball.velocity.y * timeToGk - 0.5 * this.env.gravity * timeToGk * timeToGk;
          if (Math.abs(predX) < 4.4 && predY < 2.65 && predY > 0) {
            const reach = Math.abs(predX - gk.position.x);
            if (reach > 1.0 && reach < 3.6) {
              gk.action = PlayerActionState.GoalkeeperDive;
              gk.actionDuration = 0.55;
              gk.actionTimeRemaining = 0.55;
              gk.diveDir = predX > gk.position.x ? 1 : -1;
              gk.velocity.x = gk.diveDir * 5.8 * this.identities[gkIdx].gk;
              gk.velocity.z = 0;
            }
          }
        }
      }

      // GK catch or parry check
      if (this.ball.owner === -1 || this.identities[this.ball.owner].team !== t) {
        const dGk = Math.hypot(this.ball.position.x - gk.position.x, this.ball.position.z - gk.position.z);
        const reachRadius = gk.action === PlayerActionState.GoalkeeperDive ? 1.55 : 1.05;
        const inOwnBox =
          Math.abs(this.ball.position.x) < SimConstants.PenaltyAreaWidth * 0.5 &&
          Math.abs(this.ball.position.z - ownGoalZ) < SimConstants.PenaltyAreaLength;
        if (inOwnBox && dGk < reachRadius && this.ball.position.y < 2.35 && this.match.tick - this.ball.lastTouchTick > 8) {
          const isShot = this.ball.lastKickType === KickType.Shot || ballSpeed > 15;
          if (isShot) {
            this.teams[t].stats.saves++;
            this.playerStats[gkIdx].saves++;
            this.playerStats[gkIdx].rating = Math.min(10, this.playerStats[gkIdx].rating + 0.35);
            this.emitEvent(MatchEventId.GoalkeeperSave, t, gkIdx);
          }
          if (ballSpeed > 18 && this.rand() < 0.55) {
            // Parry wide
            this.ball.velocity.x = (gk.position.x >= 0 ? 1 : -1) * (5 + this.rand() * 4);
            this.ball.velocity.z = this.teams[t].attackDirection * (6 + this.rand() * 4);
            this.ball.velocity.y = 3.5;
            this.ball.lastTouchPlayerId = gkIdx;
            this.ball.lastTouchTeamId = t;
            this.ball.lastKickType = KickType.GoalkeeperSave;
            this.ball.lastTouchTick = this.match.tick;
            this.ball.owner = -1;
            this.ball.possession = BallPossessionState.Loose;
          } else {
            // Clean catch!
            this.ball.owner = gkIdx;
            this.ball.possession = BallPossessionState.GoalkeeperHeld;
            this.ball.lastTouchPlayerId = gkIdx;
            this.ball.lastTouchTeamId = t;
            this.ball.lastTouchTick = this.match.tick;
            gk.action = PlayerActionState.GoalkeeperHold;
            gk.actionDuration = 1.6;
            gk.actionTimeRemaining = 1.6;
            if (this.config.mode === 'singleplayer' && t === 0) {
              this.selectPlayer(gkIdx);
            }
          }
          return;
        }
      }
    }

    // 2. Dribble glue when someone owns the ball
    if (this.ball.possession === BallPossessionState.Controlled && this.ball.owner >= 0) {
      const owner = this.players[this.ball.owner];
      const lead = owner.speed > 6 ? 0.85 : 0.6;
      const tx = owner.position.x + Math.sin(owner.facingYaw) * lead;
      const tz = owner.position.z + Math.cos(owner.facingYaw) * lead;
      const pull = clamp(dt * 18, 0, 1);
      this.ball.position.x += (tx - this.ball.position.x) * pull;
      this.ball.position.z += (tz - this.ball.position.z) * pull;
      this.ball.position.y = SimConstants.BallRadius;
      this.ball.velocity.x = owner.velocity.x;
      this.ball.velocity.y = 0;
      this.ball.velocity.z = owner.velocity.z;
      this.ball.spin.x = owner.velocity.z / SimConstants.BallRadius;
      this.ball.spin.z = -owner.velocity.x / SimConstants.BallRadius;
    }

    // 3. Loose ball claiming / interception
    if (this.ball.possession === BallPossessionState.Loose && this.ball.position.y < 1.25) {
      let bestClaimer = -1;
      let bestDist = 0.96;
      for (let i = 0; i < 22; i++) {
        const p = this.players[i];
        if (p.isSentOff || p.dribbleCooldown > 0) continue;
        if (
          p.action === PlayerActionState.Fallen ||
          p.action === PlayerActionState.Tackled ||
          p.action === PlayerActionState.GoalkeeperDive ||
          p.action === PlayerActionState.SlideRecover
        ) {
          continue;
        }
        // Let kicked ball escape kicker's boot cleanly
        if (this.ball.lastTouchPlayerId === i && this.match.tick - this.ball.lastTouchTick < 14) continue;
        const d = Math.hypot(p.position.x - this.ball.position.x, p.position.z - this.ball.position.z);
        if (d < bestDist) {
          bestDist = d;
          bestClaimer = i;
        }
      }

      if (bestClaimer >= 0) {
        const team = this.identities[bestClaimer].team;
        // Resolve pass completion or interception
        if (this.ball.pendingKickReceiver >= 0 && this.match.tick - this.ball.pendingKickTick > 6) {
          if (team === this.ball.pendingKickTeam) {
            this.teams[team].stats.passesCompleted++;
            this.playerStats[this.ball.lastTouchPlayerId].passesCompleted++;
            this.emitEvent(MatchEventId.PassCompleted, team, bestClaimer);
          } else {
            this.teams[team].stats.interceptions++;
            this.emitEvent(MatchEventId.PassIntercepted, team, bestClaimer);
          }
          this.ball.pendingKickReceiver = -1;
        }

        if (this.ball.lastTouchTeamId >= 0 && this.ball.lastTouchTeamId !== team) {
          this.emitEvent(MatchEventId.PossessionChanged, team, bestClaimer);
        }

        this.ball.owner = bestClaimer;
        this.ball.possession = BallPossessionState.Controlled;
        this.ball.lastTouchPlayerId = bestClaimer;
        this.ball.lastTouchTeamId = team;
        this.ball.lastKickType = KickType.DribbleTouch;
        this.ball.lastTouchTick = this.match.tick;
        this.playerStats[bestClaimer].touches++;
      }
    }
  }

  private stepActions(dt: number): void {
    for (let i = 0; i < 22; i++) {
      const p = this.players[i];
      if (p.isSentOff) continue;
      const inp = this.inputs[i];
      const id = this.identities[i];

      // Skill move burst when holding the ball
      if (this.ball.owner === i && (inp.pressed & InputButtons.SkillMove) !== 0 && p.action === PlayerActionState.None) {
        p.action = PlayerActionState.SkillMove;
        p.actionDuration = 0.42;
        p.actionTimeRemaining = 0.42;
        p.velocity.x += Math.sin(p.facingYaw + 0.35) * 3.8;
        p.velocity.z += Math.cos(p.facingYaw + 0.35) * 3.8;
        continue;
      }

      // Pass / Through / Loft / Shoot when in possession
      if (this.ball.owner === i && p.action !== PlayerActionState.PreparePass && p.action !== PlayerActionState.PrepareShot) {
        let kickBtn = 0;
        if ((inp.pressed & InputButtons.Shoot) !== 0) kickBtn = InputButtons.Shoot;
        else if ((inp.pressed & InputButtons.LoftedPass) !== 0) kickBtn = InputButtons.LoftedPass;
        else if ((inp.pressed & InputButtons.ThroughPass) !== 0) kickBtn = InputButtons.ThroughPass;
        else if ((inp.pressed & InputButtons.ShortPass) !== 0) kickBtn = InputButtons.ShortPass;

        if (kickBtn !== 0) {
          const isShot = kickBtn === InputButtons.Shoot;
          const power = inp.charge > 0.05 ? inp.charge : inp.aimPower > 0.05 ? inp.aimPower : 0.55;
          const yaw = this.resolveKickYaw(i, inp, kickBtn);
          p.facingYaw = yaw;
          p.action = isShot ? PlayerActionState.PrepareShot : PlayerActionState.PreparePass;
          p.actionDuration = isShot ? 0.16 : 0.11;
          p.actionTimeRemaining = p.actionDuration;
          p.actionProgress = 0;
          p.actionKickApplied = false;
          p.actionTargetYaw = yaw;
          p.actionPower = power;
          p.actionKickType =
            kickBtn === InputButtons.Shoot
              ? KickType.Shot
              : kickBtn === InputButtons.LoftedPass
                ? KickType.LoftedPass
                : kickBtn === InputButtons.ThroughPass
                  ? KickType.ThroughPass
                  : KickType.ShortPass;
        }
      }

      // Execute kick at wind-up completion
      if (
        (p.action === PlayerActionState.PreparePass || p.action === PlayerActionState.PrepareShot) &&
        !p.actionKickApplied &&
        p.actionProgress >= 0.65 &&
        this.ball.owner === i
      ) {
        p.actionKickApplied = true;
        this.executeKick(i, p.actionKickType, p.actionTargetYaw, p.actionPower);
      }

      // Tackling when NOT in possession
      if (this.ball.owner !== i && p.action === PlayerActionState.None) {
        const wantsStand = (inp.pressed & InputButtons.StandingTackle) !== 0;
        const wantsSlide = (inp.pressed & InputButtons.SlidingTackle) !== 0;
        if (wantsStand || wantsSlide) {
          if (wantsSlide) {
            p.action = PlayerActionState.SlidingTackle;
            p.actionDuration = 0.48;
            p.actionTimeRemaining = 0.48;
            p.velocity.x = Math.sin(p.facingYaw) * 9.2;
            p.velocity.z = Math.cos(p.facingYaw) * 9.2;
          } else {
            p.action = PlayerActionState.StandingTackle;
            p.actionDuration = 0.28;
            p.actionTimeRemaining = 0.28;
          }
          const reach = wantsSlide ? 2.55 : 1.75;
          const dBall = Math.hypot(this.ball.position.x - p.position.x, this.ball.position.z - p.position.z);
          if (dBall < reach && this.ball.owner >= 0 && this.identities[this.ball.owner].team !== id.team) {
            const victim = this.players[this.ball.owner];
            const successChance = wantsSlide ? 0.72 * id.defending : 0.68 * id.defending;
            if (this.rand() < successChance) {
              // Clean tackle won!
              this.teams[id.team].stats.tacklesWon++;
              this.playerStats[i].tacklesWon++;
              victim.action = PlayerActionState.Tackled;
              victim.actionDuration = 0.45;
              victim.actionTimeRemaining = 0.45;
              victim.dribbleCooldown = 0.55;
              this.ball.owner = -1;
              this.ball.possession = BallPossessionState.Loose;
              this.ball.velocity.x = Math.sin(p.facingYaw) * 4.2;
              this.ball.velocity.z = Math.cos(p.facingYaw) * 4.2;
              this.ball.velocity.y = 0.8;
              this.ball.lastTouchPlayerId = i;
              this.ball.lastTouchTeamId = id.team;
              this.ball.lastTouchTick = this.match.tick;
              this.emitEvent(MatchEventId.TackleWon, id.team, i, '', victim.id);
            } else if (wantsSlide) {
              // Foul on mistimed slide tackle!
              this.teams[id.team].stats.foulsCommitted++;
              this.playerStats[i].foulsCommitted++;
              victim.action = PlayerActionState.Fallen;
              victim.actionDuration = 0.9;
              victim.actionTimeRemaining = 0.9;
              this.match.addedTimeSeconds += 0.6;
              if (!p.hasYellowCard) {
                p.hasYellowCard = true;
                this.teams[id.team].stats.yellowCards++;
                this.playerStats[i].yellowCards++;
                this.setBanner('Yellow Card', `${id.name} booked for foul`, 'card', 2.2);
                this.emitEvent(MatchEventId.YellowCard, id.team, i);
              } else {
                p.isSentOff = true;
                this.teams[id.team].stats.redCards++;
                this.playerStats[i].redCards++;
                this.setBanner('Red Card!', `${id.name} sent off`, 'card', 2.8);
                this.emitEvent(MatchEventId.RedCard, id.team, i);
              }
              this.emitEvent(MatchEventId.FoulCommitted, id.team, i, '', victim.id);
              const oppTeam = (1 - id.team) as 0 | 1;
              const oppGoalZ = -this.teams[oppTeam].attackDirection * SimConstants.HalfPitchLength;
              const inBox =
                Math.abs(victim.position.x) < SimConstants.PenaltyAreaWidth * 0.5 &&
                Math.abs(victim.position.z - oppGoalZ) < SimConstants.PenaltyAreaLength;
              this.awardRestart(
                inBox ? RestartType.Penalty : RestartType.FreeKick,
                oppTeam,
                inBox
                  ? { x: 0, y: SimConstants.BallRadius, z: oppGoalZ + this.teams[oppTeam].attackDirection * SimConstants.PenaltySpotDistance }
                  : { x: victim.position.x, y: SimConstants.BallRadius, z: victim.position.z }
              );
            }
          }
        }
      }
    }
  }

  private resolveKickYaw(playerId: number, inp: PlayerInput, kickBtn: number): number {
    const p = this.players[playerId];
    const team = this.identities[playerId].team;
    const attackDir = this.teams[team].attackDirection;
    const oppGoalZ = attackDir * SimConstants.HalfPitchLength;

    if (inp.aimYaw !== null) return inp.aimYaw;

    const moveLen = Math.hypot(inp.moveX, inp.moveZ);
    const desiredYaw = moveLen > 0.25 ? Math.atan2(inp.moveX, inp.moveZ) : p.facingYaw;

    if (kickBtn === InputButtons.Shoot) {
      // Aim toward goal mouth with subtle stick placement
      const goalYaw = Math.atan2(-p.position.x + inp.moveX * 2.5, oppGoalZ - p.position.z);
      return goalYaw;
    }

    // Pass aim assist inside ±45° cone
    let bestId = -1;
    let bestScore = Infinity;
    for (let i = team * 11; i < team * 11 + 11; i++) {
      if (i === playerId || this.players[i].isSentOff) continue;
      const dx = this.players[i].position.x - p.position.x;
      const dz = this.players[i].position.z - p.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 3 || dist > 42) continue;
      const ang = Math.abs(wrapAngle(Math.atan2(dx, dz) - desiredYaw));
      if (ang < 0.78) {
        const score = ang * 18 + Math.abs(dist - 16) * 0.22;
        if (score < bestScore) {
          bestScore = score;
          bestId = i;
        }
      }
    }

    if (bestId >= 0) {
      const tp = this.players[bestId].position;
      const lead = kickBtn === InputButtons.ThroughPass ? 0.5 : 0.1;
      return Math.atan2(tp.x + this.players[bestId].velocity.x * lead - p.position.x, tp.z + this.players[bestId].velocity.z * lead - p.position.z);
    }

    return desiredYaw;
  }

  private executeKick(playerId: number, type: KickType, yaw: number, power: number): void {
    const p = this.players[playerId];
    const id = this.identities[playerId];
    const team = id.team;

    let speed = 16;
    let loft = 0.2;
    let spinY = 0;
    const errorScale = (1 - id.passing * 0.5) * 0.04;

    if (type === KickType.Shot) {
      speed = 19 + power * 15; // 19..34 m/s
      loft = 1.4 + power * 4.4;
      spinY = (this.rand() - 0.5) * 14;
      this.teams[team].stats.shots++;
      this.playerStats[playerId].shots++;
      this.teams[team].stats.shotsOnTarget++;
      this.emitEvent(MatchEventId.ShotTaken, team, playerId);
    } else if (type === KickType.LoftedPass) {
      speed = 16 + power * 11;
      loft = 6.5 + power * 5.2;
      spinY = (this.rand() - 0.5) * 10;
      this.teams[team].stats.passesAttempted++;
      this.playerStats[playerId].passesAttempted++;
      this.ball.pendingKickReceiver = 1;
      this.ball.pendingKickTeam = team;
      this.ball.pendingKickTick = this.match.tick;
    } else if (type === KickType.ThroughPass) {
      speed = 15 + power * 9;
      loft = 0.45;
      this.teams[team].stats.passesAttempted++;
      this.playerStats[playerId].passesAttempted++;
      this.ball.pendingKickReceiver = 1;
      this.ball.pendingKickTeam = team;
      this.ball.pendingKickTick = this.match.tick;
    } else {
      speed = 13 + power * 9;
      loft = 0.18;
      this.teams[team].stats.passesAttempted++;
      this.playerStats[playerId].passesAttempted++;
      this.ball.pendingKickReceiver = 1;
      this.ball.pendingKickTeam = team;
      this.ball.pendingKickTick = this.match.tick;
    }

    const finalYaw = yaw + (this.rand() - 0.5) * errorScale;
    this.ball.owner = -1;
    this.ball.possession = BallPossessionState.Loose;
    this.ball.velocity = {
      x: Math.sin(finalYaw) * speed,
      y: loft,
      z: Math.cos(finalYaw) * speed,
    };
    this.ball.spin = {
      x: 0,
      y: spinY,
      z: 0,
    };
    this.ball.lastTouchPlayerId = playerId;
    this.ball.lastTouchTeamId = team;
    this.ball.lastKickType = type;
    this.ball.lastTouchTick = this.match.tick;
    p.dribbleCooldown = 0.25;
  }

  private registerTouch(playerId: number, type: KickType): void {
    const team = this.identities[playerId].team;
    this.ball.lastTouchPlayerId = playerId;
    this.ball.lastTouchTeamId = team;
    this.ball.lastKickType = type;
    this.ball.lastTouchTick = this.match.tick;
    this.playerStats[playerId].touches++;
  }

  private handleGoal(goalZSign: number): void {
    // Which team attacks toward goalZSign?
    const scoringTeam: 0 | 1 = this.teams[0].attackDirection === goalZSign ? 0 : 1;
    const scorerId = this.ball.lastTouchPlayerId >= 0 ? this.ball.lastTouchPlayerId : scoringTeam * 11 + 9;
    const scorer = this.identities[scorerId];

    this.teams[scoringTeam].score++;
    this.teams[scoringTeam].stats.goals++;
    if (scorer && scorer.team === scoringTeam) {
      this.playerStats[scorerId].goals++;
      this.playerStats[scorerId].rating = Math.min(10, this.playerStats[scorerId].rating + 0.9);
    }

    this.match.phase = MatchPhase.GoalCelebration;
    this.match.isBallInPlay = false;
    this.match.stopReason = StopReason.Goal;
    this.match.phaseStartTick = this.match.tick;
    this.match.kickOffTeam = (1 - scoringTeam) as 0 | 1;
    this.match.lastGoalScorer = scorerId;
    this.match.lastGoalTeam = scoringTeam;
    const min = Math.min(90, Math.floor(this.match.clockSeconds * this.match.clockScale / 60) + (this.match.period === MatchPeriod.SecondHalf ? 45 : 0) + 1);
    this.match.lastGoalMinute = min;
    this.match.addedTimeSeconds += 1.2;

    const teamName = scoringTeam === 0 ? this.homeTeam.shortName : this.awayTeam.shortName;
    this.setBanner(`GOAL! ${teamName}`, `${scorer ? scorer.name : ''} · ${min}'`, 'goal', 3.4);
    this.emitEvent(MatchEventId.GoalScored, scoringTeam, scorerId, `${min}'`);
  }

  private checkOutOfPlay(): void {
    const r = SimConstants.BallRadius;
    const bx = this.ball.position.x;
    const bz = this.ball.position.z;
    const lastTeam = (this.ball.lastTouchTeamId >= 0 ? this.ball.lastTouchTeamId : 0) as 0 | 1;
    const oppTeam = (1 - lastTeam) as 0 | 1;

    if (Math.abs(bx) > SimConstants.HalfPitchWidth + r * 1.4) {
      this.teams[oppTeam].stats.throwIns++;
      this.emitEvent(MatchEventId.ThrowInAwarded, oppTeam, -1);
      this.awardRestart(RestartType.ThrowIn, oppTeam, {
        x: Math.sign(bx) * (SimConstants.HalfPitchWidth - 0.15),
        y: SimConstants.BallRadius,
        z: clamp(bz, -SimConstants.HalfPitchLength + 2, SimConstants.HalfPitchLength - 2),
      });
    } else if (Math.abs(bz) > SimConstants.HalfPitchLength + r * 1.4) {
      const zSign = Math.sign(bz);
      // Team defending this goal line:
      const defendingTeam: 0 | 1 = this.teams[0].attackDirection === zSign ? 1 : 0;
      const attackingTeam: 0 | 1 = (1 - defendingTeam) as 0 | 1;
      if (lastTeam === defendingTeam) {
        this.teams[attackingTeam].stats.corners++;
        this.emitEvent(MatchEventId.CornerAwarded, attackingTeam, -1);
        this.awardRestart(RestartType.Corner, attackingTeam, {
          x: (bx >= 0 ? 1 : -1) * (SimConstants.HalfPitchWidth - 0.8),
          y: SimConstants.BallRadius,
          z: zSign * (SimConstants.HalfPitchLength - 0.8),
        });
      } else {
        this.emitEvent(MatchEventId.GoalKickAwarded, defendingTeam, -1);
        this.awardRestart(RestartType.GoalKick, defendingTeam, {
          x: (bx >= 0 ? 1 : -1) * 5.2,
          y: SimConstants.BallRadius,
          z: zSign * (SimConstants.HalfPitchLength - SimConstants.GoalAreaLength),
        });
      }
    }
  }

  private awardRestart(type: RestartType, team: 0 | 1, pos: { x: number; y: number; z: number }): void {
    let taker = team * 11 + 9;
    if (type === RestartType.GoalKick) {
      taker = team * 11;
    } else {
      // Closest outfield teammate to restart pos
      let best = Infinity;
      for (let s = 1; s < 11; s++) {
        const idx = team * 11 + s;
        if (this.players[idx].isSentOff) continue;
        const d = Math.hypot(this.players[idx].position.x - pos.x, this.players[idx].position.z - pos.z);
        if (d < best) {
          best = d;
          taker = idx;
        }
      }
    }

    this.match.phase = MatchPhase.RestartSetup;
    this.match.isBallInPlay = false;
    this.match.phaseStartTick = this.match.tick;
    this.match.restart = {
      type,
      team,
      taker,
      position: pos,
      readyTick: this.match.tick + 45,
    };
    this.ball.owner = -1;
    this.ball.possession = BallPossessionState.Dead;
    this.ball.velocity = { x: 0, y: 0, z: 0 };
    const label =
      type === RestartType.Corner
        ? 'Corner Kick'
        : type === RestartType.GoalKick
          ? 'Goal Kick'
          : type === RestartType.ThrowIn
            ? 'Throw-In'
            : type === RestartType.Penalty
              ? 'Penalty Kick!'
              : 'Free Kick';
    this.setBanner(label, team === 0 ? this.homeTeam.shortName : this.awayTeam.shortName, 'restart', 1.8);
  }

  private recordReplayFrame(): void {
    const f = this.replayBuffer[this.replayWriteIdx];
    for (let i = 0; i < 22; i++) {
      const p = this.players[i];
      f.playersX[i] = p.position.x;
      f.playersY[i] = p.position.y;
      f.playersZ[i] = p.position.z;
      f.playersYaw[i] = p.facingYaw;
      f.playersAction[i] = p.action;
      f.playersActionProg[i] = p.actionProgress;
      f.playersSpeed[i] = p.speed;
      f.playersStride[i] = p.stridePhase;
    }
    f.ballX = this.ball.position.x;
    f.ballY = this.ball.position.y;
    f.ballZ = this.ball.position.z;
    f.ballSpinX = this.ball.spin.x;
    f.ballSpinY = this.ball.spin.y;
    f.ballSpinZ = this.ball.spin.z;
    f.netHitSide = this.ball.netHitSide;
    f.netHitStrength = this.ball.netHitStrength;

    this.replayWriteIdx = (this.replayWriteIdx + 1) % REPLAY_BUFFER_LEN;
    if (this.replayCount < REPLAY_BUFFER_LEN) this.replayCount++;
  }

  getReplayFrameAt(offsetFromOldest: number): ReplayFrame | null {
    if (this.replayCount === 0) return null;
    const clamped = clamp(Math.floor(offsetFromOldest), 0, this.replayCount - 1);
    const start = (this.replayWriteIdx - this.replayCount + REPLAY_BUFFER_LEN) % REPLAY_BUFFER_LEN;
    return this.replayBuffer[(start + clamped) % REPLAY_BUFFER_LEN];
  }

  getHudSnapshot(charge: number, isReplaying: boolean): HudSnapshot {
    const totalPoss = this.teams[0].stats.possessionSeconds + this.teams[1].stats.possessionSeconds;
    const homePoss = totalPoss > 0 ? Math.round((this.teams[0].stats.possessionSeconds / totalPoss) * 100) : 50;
    const periodOffsetMin = this.match.period === MatchPeriod.SecondHalf ? 45 : 0;
    const scaledSecs = this.match.clockSeconds * this.match.clockScale;
    const displayMinutes = periodOffsetMin + Math.floor(scaledSecs / 60);
    const displaySeconds = Math.floor(scaledSecs % 60);

    const sel = this.selectedPlayerId >= 0 ? this.identities[this.selectedPlayerId] : this.identities[9];
    const selState = this.players[sel.id];

    const showBanner = this.match.tick <= this.bannerExpireTick;

    const topPlayers = this.playerStats
      .map((st, idx) => ({
        name: this.identities[idx].name,
        team: this.identities[idx].team,
        number: this.identities[idx].kitNumber,
        goals: st.goals,
        assists: st.assists,
        rating: st.rating,
      }))
      .sort((a, b) => b.rating - a.rating || b.goals - a.goals)
      .slice(0, 5);

    const radarPlayers = this.players.map((p, idx) => ({
      x: p.position.x / SimConstants.HalfPitchWidth,
      z: p.position.z / SimConstants.HalfPitchLength,
      team: this.identities[idx].team,
      selected: idx === this.selectedPlayerId,
      hasBall: this.ball.owner === idx,
      gk: p.isGoalkeeper,
    }));

    return {
      phase: this.match.phase,
      period: this.match.period,
      clockSeconds: this.match.clockSeconds,
      displayMinutes,
      displaySeconds,
      addedTimeMinutes: Math.max(0, Math.round((this.match.addedTimeSeconds * this.match.clockScale) / 60)),
      homeScore: this.teams[0].score,
      awayScore: this.teams[1].score,
      homeTeam: this.homeTeam,
      awayTeam: this.awayTeam,
      homeStats: { ...this.teams[0].stats },
      awayStats: { ...this.teams[1].stats },
      homePossession: homePoss,
      awayPossession: 100 - homePoss,
      selectedPlayerId: sel.id,
      selectedPlayerName: sel.name,
      selectedPlayerNumber: sel.kitNumber,
      selectedPlayerStamina: selState.stamina,
      hasBall: this.ball.owner === this.selectedPlayerId && this.selectedPlayerId >= 0,
      ballTeam: this.ball.lastTouchTeamId,
      charge,
      isReplaying,
      bannerText: showBanner ? this.lastBannerText : '',
      bannerSubtext: showBanner ? this.lastBannerSubtext : '',
      bannerKind: showBanner ? this.lastBannerKind : null,
      commentaryLine: this.lastCommentaryLine,
      topPlayers,
      radarPlayers,
      radarBall: {
        x: this.ball.position.x / SimConstants.HalfPitchWidth,
        z: this.ball.position.z / SimConstants.HalfPitchLength,
      },
    };
  }
}
