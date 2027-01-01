// Ported directly from Assets/HighGraphicFootball/Scripts/HighGraphicFootball.Contracts/
// Pure TypeScript: zero DOM / Three.js dependencies.

export const SimConstants = {
  TickRate: 60,
  TickInterval: 1 / 60,
  BallSubstepsPerTick: 4,
  AiDecisionRate: 10,
  TacticsRate: 10,
  MaxCatchUpTicksPerFrame: 4,
  PlayersPerTeam: 11,
  PlayerCount: 22,
  GoalkeepersPerTeam: 1,

  // World units: metres, seconds, radians. Y-up, +Z along pitch, +X across pitch.
  PitchLength: 105,
  PitchWidth: 68,
  HalfPitchLength: 52.5,
  HalfPitchWidth: 34,
  GoalWidth: 7.32,
  GoalHeight: 2.44,
  GoalPostDiameter: 0.12,
  GoalPostRadius: 0.06,
  GoalNetDepth: 2.2,
  BallRadius: 0.11,
  BallMass: 0.43,
  PenaltyAreaLength: 16.5,
  PenaltyAreaWidth: 40.32,
  GoalAreaLength: 5.5,
  GoalAreaWidth: 18.32,
  PenaltySpotDistance: 11,
  CentreCircleRadius: 9.15,
} as const;

export enum MatchPhase {
  None = 0,
  PreMatch = 1,
  KickOffSetup = 2,
  KickOff = 3,
  InPlay = 4,
  RestartSetup = 5,
  RestartReady = 6,
  GoalCelebration = 7,
  HalfTime = 8,
  FullTime = 9,
  PenaltyShootout = 10,
  Paused = 11,
  Abandoned = 12,
}

export enum RestartType {
  None = 0,
  KickOff = 1,
  ThrowIn = 2,
  GoalKick = 3,
  Corner = 4,
  FreeKick = 5,
  Penalty = 6,
  DroppedBall = 7,
}

export enum StopReason {
  None = 0,
  Goal = 1,
  BallOverTouchline = 2,
  BallOverGoalLineAttacker = 3,
  BallOverGoalLineDefender = 4,
  Foul = 5,
  Offside = 6,
  HalfTime = 7,
  FullTime = 8,
  UserPause = 9,
  PeriodEnd = 11,
}

export enum MatchPeriod {
  None = 0,
  FirstHalf = 1,
  SecondHalf = 2,
  ExtraTimeFirstHalf = 3,
  ExtraTimeSecondHalf = 4,
  PenaltyShootout = 5,
}

export enum PlayerControlMode {
  Ai = 0,
  Human = 1,
  Disconnected = 2,
  Unavailable = 3,
}

export enum PlayerActionState {
  None = 0,
  PreparePass = 1,
  PassFollowThrough = 2,
  PrepareShot = 3,
  ShotFollowThrough = 4,
  Header = 5,
  StandingTackle = 6,
  SlidingTackle = 7,
  SlideRecover = 8,
  Tackled = 9,
  Fallen = 10,
  GettingUp = 11,
  SkillMove = 12,
  GoalkeeperDive = 13,
  GoalkeeperHold = 14,
  GoalkeeperDistribution = 15,
  Celebrate = 16,
  Stunned = 17,
}

export enum PlayerLocomotionState {
  Idle = 0,
  Walk = 1,
  Jog = 2,
  Run = 3,
  Sprint = 4,
  StrafeLeft = 5,
  StrafeRight = 6,
  Backpedal = 7,
  Turn = 8,
  Jump = 9,
  Fall = 10,
  Slide = 11,
  Dive = 12,
}

export enum BallPossessionState {
  Loose = 0,
  Controlled = 1,
  GoalkeeperHeld = 2,
  Dead = 3,
}

export enum KickType {
  None = 0,
  ShortPass = 1,
  ThroughPass = 2,
  LoftedPass = 3,
  Shot = 4,
  Header = 5,
  Clearance = 6,
  DribbleTouch = 7,
  StandingTackleTouch = 8,
  SlidingTackleTouch = 9,
  GoalkeeperSave = 10,
  GoalkeeperDistribution = 11,
  ThrowIn = 12,
  GoalKick = 13,
  Corner = 14,
  FreeKick = 15,
  Penalty = 16,
  KickOff = 17,
}

export const InputButtons = {
  None: 0,
  Sprint: 1 << 0,
  ShortPass: 1 << 1,
  ThroughPass: 1 << 2,
  LoftedPass: 1 << 3,
  Shoot: 1 << 4,
  SkillMove: 1 << 5,
  SwitchPlayer: 1 << 6,
  StandingTackle: 1 << 7,
  SlidingTackle: 1 << 8,
  Pressure: 1 << 9,
  Modifier: 1 << 10,
} as const;

export enum PlayerRole {
  Goalkeeper = 0,
  CentreBack = 1,
  FullBack = 2,
  WingBack = 3,
  DefensiveMidfielder = 4,
  CentralMidfielder = 5,
  AttackingMidfielder = 6,
  WideMidfielder = 7,
  Striker = 8,
}

export enum Mentality {
  VeryDefensive = 0,
  Defensive = 1,
  Balanced = 2,
  Attacking = 3,
  VeryAttacking = 4,
}

export enum PressingIntensity {
  Low = 0,
  Medium = 1,
  High = 2,
  Relentless = 3,
}

export enum DefensiveLine {
  Deep = 0,
  Balanced = 1,
  High = 2,
}

export enum TeamWidth {
  Narrow = 0,
  Balanced = 1,
  Wide = 2,
}

export enum AiDifficulty {
  Amateur = 0,
  SemiProfessional = 1,
  Professional = 2,
  WorldClass = 3,
  Legendary = 4,
}

export enum WeatherCondition {
  Clear = 0,
  Overcast = 1,
  LightRain = 2,
  HeavyRain = 3,
}

export enum TimeOfDay {
  Day = 1,
  Dusk = 2,
  Night = 3,
}

export enum CameraMode {
  Broadcast = 0,
  Dynamic = 1,
  Tele = 2,
  EndToEnd = 3,
}

export enum MatchEventId {
  None = 0,
  MatchStarted = 1,
  PeriodStarted = 2,
  KickOffTaken = 3,
  GoalScored = 4,
  ShotTaken = 5,
  ShotSaved = 6,
  ShotOffTarget = 7,
  ShotBlocked = 8,
  PassCompleted = 9,
  PassIntercepted = 10,
  PossessionChanged = 11,
  TackleWon = 12,
  TackleLost = 13,
  FoulCommitted = 14,
  YellowCard = 15,
  RedCard = 16,
  Offside = 17,
  CornerAwarded = 18,
  GoalKickAwarded = 19,
  ThrowInAwarded = 20,
  FreeKickAwarded = 21,
  PenaltyAwarded = 22,
  RestartTaken = 23,
  HalfTime = 24,
  FullTime = 25,
  GoalkeeperSave = 35,
  BallHitPost = 36,
  ControlledPlayerChanged = 34,
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FormationSlot {
  role: PlayerRole;
  line: number; // 0 GK, 1 DEF, 2 MID, 3 ATT
  baseX: number; // -1..1 across pitch
  baseY: number; // 0..1 own goal to opponent goal
  attackingDuty: number;
  defensiveDuty: number;
}

export interface FormationDef {
  id: string;
  label: string;
  slots: FormationSlot[];
}

export interface KitDef {
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  numberColor: string;
  pattern: 'solid' | 'stripes' | 'sash' | 'halves';
  gkPrimary: string;
  gkSecondary: string;
}

export interface PlayerProfile {
  name: string;
  number: number;
  role: PlayerRole;
  height: number;
  pace: number; // 0.85..1.15 multiplier
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  gk: number;
  skinTone: string;
  hairColor: string;
}

export interface TeamDef {
  id: string;
  name: string;
  shortName: string;
  code: string;
  kit: KitDef;
  roster: PlayerProfile[];
}

export interface TacticalInstructions {
  mentality: Mentality;
  pressing: PressingIntensity;
  line: DefensiveLine;
  width: TeamWidth;
  offsideTrap: boolean;
  counterAttack: boolean;
}

export interface PlayerIdentity {
  id: number; // 0..21
  team: 0 | 1;
  slot: number; // 0..10
  role: PlayerRole;
  kitNumber: number;
  name: string;
  height: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  gk: number;
  skinTone: string;
  hairColor: string;
  isCaptain: boolean;
}

export interface PlayerState {
  id: number;
  position: Vec3;
  velocity: Vec3;
  facingYaw: number;
  action: PlayerActionState;
  actionId: number;
  actionProgress: number;
  actionTimeRemaining: number;
  actionDuration: number;
  actionKickApplied: boolean;
  actionTargetYaw: number;
  actionPower: number;
  actionKickType: KickType;
  actionTargetPos: Vec3;
  actionReceiverId: number;
  diveDir: number; // -1 left, +1 right
  locomotion: PlayerLocomotionState;
  controlMode: PlayerControlMode;
  isSelected: boolean;
  isGoalkeeper: boolean;
  hasYellowCard: boolean;
  isSentOff: boolean;
  isInOffsidePosition: boolean;
  stamina: number;
  speed: number;
  moveDirRel: number;
  dribbleCooldown: number;
  stridePhase: number;
  kickOffFoot: number; // +1 right, -1 left
}

export interface PlayerInput {
  moveX: number; // -1..1 world X
  moveZ: number; // -1..1 world Z
  held: number; // InputButtons bitmask
  pressed: number; // InputButtons rising edge
  aimYaw: number | null; // radians or null
  aimPower: number; // 0..1
  charge: number; // 0..1
}

export function createEmptyInput(): PlayerInput {
  return {
    moveX: 0,
    moveZ: 0,
    held: 0,
    pressed: 0,
    aimYaw: null,
    aimPower: 0,
    charge: 0,
  };
}

export interface BallState {
  position: Vec3;
  velocity: Vec3;
  spin: Vec3;
  possession: BallPossessionState;
  owner: number; // -1 if none
  lastTouchPlayerId: number;
  lastTouchTeamId: number; // 0, 1, or -1
  lastKickType: KickType;
  lastTouchTick: number;
  pendingKickReceiver: number; // for pass completion tracking
  pendingKickTeam: number;
  pendingKickType: KickType;
  pendingKickTick: number;
  pendingKickOffsideIds: number[];
  netHitSide: number; // -1, +1, or 0
  netHitPoint: Vec3;
  netHitStrength: number;
}

export interface BallEnvironment {
  gravity: number;
  airDensity: number;
  windX: number;
  windZ: number;
  groundRestitution: number;
  groundRollingResistance: number;
  groundFriction: number;
  dragCoeff: number;
  magnusCoeff: number;
}

export interface GoalGeometry {
  goalLineZ: number; // -52.5 or +52.5
  opensToward: number; // +1 or -1
  halfWidth: number;
  crossbarHeight: number;
  postRadius: number;
  netDepth: number;
}

export interface TeamStatistics {
  goals: number;
  shots: number;
  shotsOnTarget: number;
  shotsHitWoodwork: number;
  passesAttempted: number;
  passesCompleted: number;
  corners: number;
  throwIns: number;
  offsides: number;
  foulsCommitted: number;
  tacklesWon: number;
  interceptions: number;
  saves: number;
  yellowCards: number;
  redCards: number;
  possessionSeconds: number;
  distanceCovered: number;
}

export interface PlayerStatistics {
  id: number;
  goals: number;
  assists: number;
  shots: number;
  passesAttempted: number;
  passesCompleted: number;
  tacklesWon: number;
  saves: number;
  foulsCommitted: number;
  yellowCards: number;
  redCards: number;
  touches: number;
  distanceCovered: number;
  rating: number;
}

export interface TeamState {
  id: 0 | 1;
  attackDirection: 1 | -1; // +1 attacks +Z goal, -1 attacks -Z goal
  formationId: string;
  tactics: TacticalInstructions;
  score: number;
  stats: TeamStatistics;
}

export interface RestartInfo {
  type: RestartType;
  team: 0 | 1;
  taker: number;
  position: Vec3;
  readyTick: number;
}

export interface MatchState {
  tick: number;
  phase: MatchPhase;
  period: MatchPeriod;
  clockSeconds: number;
  addedTimeSeconds: number;
  stopReason: StopReason;
  restart: RestartInfo;
  kickOffTeam: 0 | 1;
  phaseStartTick: number;
  isBallInPlay: boolean;
  halfLengthSeconds: number;
  clockScale: number;
  lastGoalScorer: number;
  lastGoalTeam: number;
  lastGoalMinute: number;
  lastEventBanner: string;
  lastEventBannerTick: number;
}

export interface MatchEvent {
  id: MatchEventId;
  tick: number;
  team: number;
  player: number;
  secondaryPlayer: number;
  position: Vec3;
  detail: string;
}

export interface MatchConfig {
  mode: 'singleplayer' | 'demo';
  homeTeamId: string;
  awayTeamId: string;
  homeFormationId: string;
  awayFormationId: string;
  halfLengthSeconds: number; // default 120s (quick match) or 180s or 300s
  difficulty: AiDifficulty;
  weather: WeatherCondition;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  homeTactics: TacticalInstructions;
  awayTactics: TacticalInstructions;
  seed: number;
}

export interface ReplayFrame {
  playersX: Float32Array;
  playersY: Float32Array;
  playersZ: Float32Array;
  playersYaw: Float32Array;
  playersAction: Uint8Array;
  playersActionProg: Float32Array;
  playersSpeed: Float32Array;
  playersStride: Float32Array;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballSpinX: number;
  ballSpinY: number;
  ballSpinZ: number;
  netHitSide: number;
  netHitStrength: number;
}

export interface HudSnapshot {
  phase: MatchPhase;
  period: MatchPeriod;
  clockSeconds: number;
  displayMinutes: number;
  displaySeconds: number;
  addedTimeMinutes: number;
  homeScore: number;
  awayScore: number;
  homeTeam: TeamDef;
  awayTeam: TeamDef;
  homeStats: TeamStatistics;
  awayStats: TeamStatistics;
  homePossession: number;
  awayPossession: number;
  selectedPlayerId: number;
  selectedPlayerName: string;
  selectedPlayerNumber: number;
  selectedPlayerStamina: number;
  hasBall: boolean;
  ballTeam: number;
  charge: number;
  isReplaying: boolean;
  bannerText: string;
  bannerSubtext: string;
  bannerKind: 'goal' | 'whistle' | 'card' | 'halftime' | 'fulltime' | 'restart' | null;
  commentaryLine: string;
  topPlayers: Array<{ name: string; team: 0 | 1; number: number; goals: number; assists: number; rating: number }>;
  radarPlayers: Array<{ x: number; z: number; team: 0 | 1; selected: boolean; hasBall: boolean; gk: boolean }>;
  radarBall: { x: number; z: number };
}

export function createEmptyTeamStats(): TeamStatistics {
  return {
    goals: 0,
    shots: 0,
    shotsOnTarget: 0,
    shotsHitWoodwork: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    corners: 0,
    throwIns: 0,
    offsides: 0,
    foulsCommitted: 0,
    tacklesWon: 0,
    interceptions: 0,
    saves: 0,
    yellowCards: 0,
    redCards: 0,
    possessionSeconds: 0,
    distanceCovered: 0,
  };
}

export function createDefaultTactics(): TacticalInstructions {
  return {
    mentality: Mentality.Balanced,
    pressing: PressingIntensity.Medium,
    line: DefensiveLine.Balanced,
    width: TeamWidth.Balanced,
    offsideTrap: false,
    counterAttack: false,
  };
}

export function getBallEnvironmentForWeather(weather: WeatherCondition): BallEnvironment {
  if (weather === WeatherCondition.HeavyRain) {
    return {
      gravity: 9.81,
      airDensity: 1.24,
      windX: 2.2,
      windZ: 0.8,
      groundRestitution: 0.46,
      groundRollingResistance: 0.085,
      groundFriction: 0.32,
      dragCoeff: 0.27,
      magnusCoeff: 0.19,
    };
  }
  if (weather === WeatherCondition.LightRain) {
    return {
      gravity: 9.81,
      airDensity: 1.23,
      windX: 1.0,
      windZ: 0.3,
      groundRestitution: 0.52,
      groundRollingResistance: 0.072,
      groundFriction: 0.36,
      dragCoeff: 0.26,
      magnusCoeff: 0.2,
    };
  }
  return {
    gravity: 9.81,
    airDensity: 1.225,
    windX: 0,
    windZ: 0,
    groundRestitution: 0.6,
    groundRollingResistance: 0.06,
    groundFriction: 0.4,
    dragCoeff: 0.25,
    magnusCoeff: 0.21,
  };
}
