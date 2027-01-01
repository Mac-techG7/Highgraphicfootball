import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
  Film,
  Sun,
  Sunset,
  Moon,
  CloudRain,
} from 'lucide-react';
import { MatchSceneEngine } from './scene/engine';
import {
  AiDifficulty,
  CameraMode,
  DefensiveLine,
  HudSnapshot,
  MatchConfig,
  MatchPeriod,
  MatchPhase,
  Mentality,
  PressingIntensity,
  TacticalInstructions,
  TeamWidth,
  TimeOfDay,
  WeatherCondition,
} from './sim/contracts';
import { FORMATIONS, TEAMS, createDefaultMatchConfig } from './sim/data';
import { TouchControls } from './components/TouchControls';
import { PitchRadar } from './components/PitchRadar';

const CAMERA_LABELS: Record<CameraMode, string> = {
  [CameraMode.Broadcast]: 'Broadcast',
  [CameraMode.Dynamic]: 'Dynamic',
  [CameraMode.Tele]: 'Tele',
  [CameraMode.EndToEnd]: 'End-to-End',
};

const DIFFICULTY_LABELS: Array<{ value: AiDifficulty; label: string }> = [
  { value: AiDifficulty.Amateur, label: 'Amateur' },
  { value: AiDifficulty.SemiProfessional, label: 'Semi-Pro' },
  { value: AiDifficulty.Professional, label: 'Pro' },
  { value: AiDifficulty.WorldClass, label: 'World Class' },
  { value: AiDifficulty.Legendary, label: 'Legendary' },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MatchSceneEngine | null>(null);

  const [screen, setScreen] = useState<'title' | 'playing' | 'paused'>('title');
  const [config, setConfig] = useState<MatchConfig>(() => createDefaultMatchConfig('demo'));
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(false);
  const [showTouch, setShowTouch] = useState(() =>
    typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900)
  );
  const [showSetup, setShowSetup] = useState(false);
  const [activePauseTab, setActivePauseTab] = useState<'stats' | 'tactics' | 'display'>('stats');
  const [cameraMode, setCameraMode] = useState<CameraMode>(CameraMode.Broadcast);
  const [tactics, setTactics] = useState<TacticalInstructions>(config.homeTactics);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new MatchSceneEngine(el, createDefaultMatchConfig('demo'), {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPauseRequest: () => {
        setScreen((prev) => {
          if (prev === 'playing') {
            engine.setPaused(true);
            return 'paused';
          }
          if (prev === 'paused') {
            engine.setPaused(false);
            return 'playing';
          }
          return prev;
        });
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleKickOff = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const matchCfg: MatchConfig = {
      ...config,
      mode: 'singleplayer',
      cameraMode,
      homeTactics: tactics,
      seed: Math.floor(Math.random() * 1_000_000),
    };
    engine.startMatch(matchCfg);
    setScreen('playing');
    setShowSetup(false);
  };

  const handleResume = () => {
    engineRef.current?.setPaused(false);
    setScreen('playing');
  };

  const handlePause = () => {
    engineRef.current?.setPaused(true);
    setScreen('paused');
  };

  const handleReturnTitle = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.startMatch({ ...config, mode: 'demo', timeOfDay: config.timeOfDay, weather: config.weather });
    setScreen('title');
  };

  const handleToggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    const next = !muted;
    engine.setMuted(next);
    setMuted(next);
  };

  const handleCycleCamera = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = engine.cycleCamera();
    setCameraMode(next);
  };

  const handleEnvironment = (time: TimeOfDay, weather: WeatherCondition) => {
    setConfig((prev) => ({ ...prev, timeOfDay: time, weather }));
    engineRef.current?.setEnvironment(time, weather);
  };

  const handleTacticChange = (patch: Partial<TacticalInstructions>) => {
    const next = { ...tactics, ...patch };
    setTactics(next);
    engineRef.current?.setHomeTactics(next);
  };

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const periodLabel = hud?.period === MatchPeriod.SecondHalf ? '2H' : '1H';
  const showFullTime = screen === 'playing' && hud?.phase === MatchPhase.FullTime;
  const showHalfTime = screen === 'playing' && hud?.phase === MatchPhase.HalfTime;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-50">
      {/* Isolated WebGL viewport container */}
      <div ref={mountRef} className="absolute inset-0 z-0" />

      {/* Subtle top-edge gradient scrim for legible HUD over bright daylight sky */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/55 to-transparent" />

      {/* ================= TITLE SCREEN (Live 3D Stadium Showcase) ================= */}
      {screen === 'title' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 md:p-8">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="font-display text-4xl font-bold tracking-tight text-white md:text-5xl">
                High Graphic Football
              </h1>
              <p className="mt-1 text-sm text-zinc-200/90">
                11v11 Match Simulation · Fixed 60 Hz Engine · 240 Hz Ball Physics
              </p>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                onClick={handleToggleMute}
                aria-label="Toggle Sound"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-zinc-950/75 text-white hover:bg-zinc-900"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                onClick={handleCycleCamera}
                className="flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-zinc-950/75 px-3 text-xs font-medium text-white whitespace-nowrap hover:bg-zinc-900"
              >
                <Camera className="h-4 w-4" />
                {CAMERA_LABELS[cameraMode]}
              </button>
            </div>
          </div>

          {/* Sleek bottom dock keeping the live pitch unobstructed */}
          <div className="pointer-events-auto mx-auto w-full max-w-3xl">
            {showSetup && (
              <div className="mb-3 rounded-xl border border-white/15 bg-zinc-950/90 p-5 text-sm shadow-2xl">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Home Club</label>
                    <select
                      value={config.homeTeamId}
                      onChange={(e) => setConfig((c) => ({ ...c, homeTeamId: e.target.value }))}
                      className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
                    >
                      {TEAMS.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Away Club</label>
                    <select
                      value={config.awayTeamId}
                      onChange={(e) => setConfig((c) => ({ ...c, awayTeamId: e.target.value }))}
                      className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
                    >
                      {TEAMS.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Home Formation</label>
                    <select
                      value={config.homeFormationId}
                      onChange={(e) => setConfig((c) => ({ ...c, homeFormationId: e.target.value }))}
                      className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
                    >
                      {FORMATIONS.map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Away Formation</label>
                    <select
                      value={config.awayFormationId}
                      onChange={(e) => setConfig((c) => ({ ...c, awayFormationId: e.target.value }))}
                      className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
                    >
                      {FORMATIONS.map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Half Length</label>
                    <div className="flex gap-1.5">
                      {[90, 180, 300].map((sec) => (
                        <button
                          key={sec}
                          onClick={() => setConfig((c) => ({ ...c, halfLengthSeconds: sec }))}
                          className={`flex-1 rounded-lg py-2 text-xs font-semibold tabular-nums ${
                            config.halfLengthSeconds === sec
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'border border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          {sec / 60} min
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Difficulty</label>
                    <div className="flex flex-wrap gap-1.5">
                      {DIFFICULTY_LABELS.map((d) => (
                        <button
                          key={d.value}
                          onClick={() => setConfig((c) => ({ ...c, difficulty: d.value }))}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                            config.difficulty === d.value
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'border border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">Conditions</label>
                    <div className="flex gap-1.5">
                      {[
                        { label: 'Day', icon: Sun, t: TimeOfDay.Day, w: WeatherCondition.Clear },
                        { label: 'Dusk', icon: Sunset, t: TimeOfDay.Dusk, w: WeatherCondition.Clear },
                        { label: 'Night', icon: Moon, t: TimeOfDay.Night, w: WeatherCondition.Clear },
                        { label: 'Rain', icon: CloudRain, t: TimeOfDay.Dusk, w: WeatherCondition.HeavyRain },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = config.timeOfDay === opt.t && config.weather === opt.w;
                        return (
                          <button
                            key={opt.label}
                            onClick={() => handleEnvironment(opt.t, opt.w)}
                            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium whitespace-nowrap ${
                              active
                                ? 'bg-emerald-500 text-zinc-950'
                                : 'border border-white/15 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-zinc-950/85 px-5 py-3.5 shadow-2xl">
              <div className="flex items-center gap-3 text-sm">
                <span className="inline-block h-3 w-3 rounded-sm" style={{ background: TEAMS.find((t) => t.id === config.homeTeamId)?.kit.primary }} />
                <span className="font-display text-lg font-semibold text-white">
                  {TEAMS.find((t) => t.id === config.homeTeamId)?.code}
                </span>
                <span className="text-zinc-500">vs</span>
                <span className="font-display text-lg font-semibold text-white">
                  {TEAMS.find((t) => t.id === config.awayTeamId)?.code}
                </span>
                <span className="inline-block h-3 w-3 rounded-sm" style={{ background: TEAMS.find((t) => t.id === config.awayTeamId)?.kit.primary }} />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSetup((v) => !v)}
                  className="flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-zinc-900 px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-zinc-800"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Match Setup
                </button>
                <button
                  onClick={handleKickOff}
                  className="flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-6 text-sm font-bold text-zinc-950 whitespace-nowrap hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Kick Off
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= ACTIVE MATCH HUD ================= */}
      {(screen === 'playing' || screen === 'paused') && hud && (
        <>
          {/* Top-Left Broadcast Scoreboard */}
          <div className="pointer-events-none absolute left-4 top-4 z-20 flex items-stretch overflow-hidden rounded-md border border-white/15 bg-zinc-950/88 shadow-lg md:left-6 md:top-5">
            <div className="flex items-center gap-2 px-3 py-1.5">
              <span className="h-4 w-1.5 rounded-sm" style={{ background: hud.homeTeam.kit.primary }} />
              <span className="font-display text-lg font-bold tracking-wide text-white">{hud.homeTeam.code}</span>
            </div>
            <div className="flex items-center gap-2 bg-zinc-900 px-3 py-1.5 font-mono text-lg font-bold tabular-nums text-white">
              <span>{hud.homeScore}</span>
              <span className="text-zinc-500">-</span>
              <span>{hud.awayScore}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5">
              <span className="font-display text-lg font-bold tracking-wide text-white">{hud.awayTeam.code}</span>
              <span className="h-4 w-1.5 rounded-sm" style={{ background: hud.awayTeam.kit.primary }} />
            </div>
            <div className="flex items-center gap-1.5 border-l border-white/15 bg-emerald-600 px-3 py-1.5 font-mono text-sm font-semibold tabular-nums text-white">
              <span>{pad2(hud.displayMinutes)}:{pad2(hud.displaySeconds)}</span>
              {hud.addedTimeMinutes > 0 && hud.displayMinutes >= (hud.period === MatchPeriod.SecondHalf ? 90 : 45) && (
                <span className="text-xs text-emerald-100">+{hud.addedTimeMinutes}</span>
              )}
              <span className="text-[11px] font-sans font-medium text-emerald-100">{periodLabel}</span>
            </div>
          </div>

          {/* Top-Right Compact Action Controls */}
          <div className="absolute right-4 top-4 z-20 flex items-center gap-1.5 md:right-6 md:top-5">
            {hud.isReplaying ? (
              <button
                onClick={() => engineRef.current?.stopReplay()}
                className="flex h-9 items-center gap-1.5 rounded-md border border-amber-400/60 bg-amber-500/85 px-3 text-xs font-bold text-zinc-950 whitespace-nowrap"
              >
                Skip Replay
              </button>
            ) : (
              <button
                onClick={() => engineRef.current?.triggerReplay()}
                title="Instant Replay"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-zinc-950/80 text-white hover:bg-zinc-900"
              >
                <Film className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={handleCycleCamera}
              title={`Camera: ${CAMERA_LABELS[cameraMode]} (V)`}
              className="flex h-9 items-center gap-1.5 rounded-md border border-white/20 bg-zinc-950/80 px-2.5 text-xs font-medium text-white whitespace-nowrap hover:bg-zinc-900"
            >
              <Camera className="h-4 w-4" />
              <span className="hidden sm:inline">{CAMERA_LABELS[cameraMode]}</span>
            </button>
            <button
              onClick={() => setShowTouch((v) => !v)}
              title="Toggle Touch Controls"
              className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                showTouch ? 'border-emerald-400 bg-emerald-500/30 text-emerald-200' : 'border-white/20 bg-zinc-950/80 text-white hover:bg-zinc-900'
              }`}
            >
              <Smartphone className="h-4 w-4" />
            </button>
            <button
              onClick={handleToggleMute}
              title="Toggle Audio"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-zinc-950/80 text-white hover:bg-zinc-900"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={handlePause}
              title="Pause (Esc / P)"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-zinc-950/80 text-white hover:bg-zinc-900"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Center Event Banner (Goals, Cards, Restarts) */}
          {hud.bannerText && !showHalfTime && !showFullTime && screen === 'playing' && (
            <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center">
              <div
                className={`rounded-lg border px-6 py-2.5 text-center shadow-2xl ${
                  hud.bannerKind === 'goal'
                    ? 'border-emerald-400 bg-emerald-600/95 text-white'
                    : hud.bannerKind === 'card'
                      ? 'border-amber-400 bg-zinc-950/92 text-amber-300'
                      : 'border-white/20 bg-zinc-950/88 text-white'
                }`}
              >
                <div className="font-display text-2xl font-bold tracking-wide">{hud.bannerText}</div>
                {hud.bannerSubtext && <div className="text-xs opacity-90">{hud.bannerSubtext}</div>}
              </div>
            </div>
          )}

          {/* Replay Indicator */}
          {hud.isReplaying && (
            <div className="pointer-events-none absolute left-4 top-16 z-20 rounded border border-amber-400/60 bg-zinc-950/85 px-3 py-1 text-xs font-semibold text-amber-300">
              Instant Replay · 0.55×
            </div>
          )}

          {/* Bottom-Center Radar + Selected Player + Charge Meter */}
          {screen === 'playing' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center gap-1.5">
              {hud.charge > 0.05 && (
                <div className="h-2 w-36 overflow-hidden rounded-full border border-white/25 bg-zinc-950/85">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${Math.round(hud.charge * 100)}%`,
                      background: hud.charge > 0.8 ? '#ef4444' : hud.charge > 0.45 ? '#f59e0b' : '#10b981',
                    }}
                  />
                </div>
              )}
              {hud.commentaryLine && !showTouch && (
                <div className="hidden rounded border border-white/10 bg-zinc-950/75 px-3 py-1 text-xs text-zinc-200 md:block">
                  {hud.commentaryLine}
                </div>
              )}
              <div className="hidden items-center gap-3 md:flex">
                <div className="rounded border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-xs text-zinc-200">
                  <span className="font-mono font-bold text-emerald-400">#{hud.selectedPlayerNumber}</span>{' '}
                  {hud.selectedPlayerName}
                </div>
                <PitchRadar hud={hud} />
                {!showTouch && (
                  <div className="rounded border border-white/15 bg-zinc-950/80 px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                    WASD Move · Shift Sprint · J Pass · K Through · L Loft · I Shoot · E Switch
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Touch controls overlay */}
          {screen === 'playing' && showTouch && engineRef.current && (
            <TouchControls input={engineRef.current.input} hasBall={hud.hasBall} />
          )}
        </>
      )}

      {/* ================= HALF-TIME OVERLAY ================= */}
      {showHalfTime && hud && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/20 bg-zinc-950/95 p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-xs font-medium text-emerald-400">Half-Time</div>
              <div className="mt-2 flex items-center justify-center gap-5 font-display text-4xl font-bold tabular-nums text-white">
                <span>{hud.homeTeam.code} {hud.homeScore}</span>
                <span className="text-zinc-600">–</span>
                <span>{hud.awayScore} {hud.awayTeam.code}</span>
              </div>
            </div>
            <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
              <StatRow label="Possession" home={`${hud.homePossession}%`} away={`${hud.awayPossession}%`} />
              <StatRow label="Shots" home={hud.homeStats.shots} away={hud.awayStats.shots} />
              <StatRow label="Passes" home={hud.homeStats.passesCompleted} away={hud.awayStats.passesCompleted} />
              <StatRow label="Tackles Won" home={hud.homeStats.tacklesWon} away={hud.awayStats.tacklesWon} />
            </div>
            <button
              onClick={() => engineRef.current?.startSecondHalf()}
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Second Half
            </button>
          </div>
        </div>
      )}

      {/* ================= FULL-TIME SUMMARY ================= */}
      {showFullTime && hud && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl border border-white/20 bg-zinc-950/95 p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-xs font-medium text-emerald-400">Full-Time Result</div>
              <div className="mt-2 flex items-center justify-center gap-5 font-display text-5xl font-bold tabular-nums text-white">
                <span>{hud.homeTeam.code} {hud.homeScore}</span>
                <span className="text-zinc-600">–</span>
                <span>{hud.awayScore} {hud.awayTeam.code}</span>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
              <StatRow label="Possession" home={`${hud.homePossession}%`} away={`${hud.awayPossession}%`} />
              <StatRow label="Shots (Woodwork)" home={`${hud.homeStats.shots} (${hud.homeStats.shotsHitWoodwork})`} away={`${hud.awayStats.shots} (${hud.awayStats.shotsHitWoodwork})`} />
              <StatRow label="Passes Completed" home={hud.homeStats.passesCompleted} away={hud.awayStats.passesCompleted} />
              <StatRow label="Saves" home={hud.homeStats.saves} away={hud.awayStats.saves} />
              <StatRow label="Corners" home={hud.homeStats.corners} away={hud.awayStats.corners} />
              <StatRow label="Fouls / Cards" home={`${hud.homeStats.foulsCommitted} / ${hud.homeStats.yellowCards}`} away={`${hud.awayStats.foulsCommitted} / ${hud.awayStats.yellowCards}`} />
            </div>

            {hud.topPlayers.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <div className="mb-2 text-xs font-medium text-zinc-400">Top Ratings</div>
                <div className="space-y-1 text-xs">
                  {hud.topPlayers.map((tp, idx) => (
                    <div key={`${tp.team}-${tp.number}-${idx}`} className="flex items-center justify-between text-zinc-200">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ background: tp.team === 0 ? hud.homeTeam.kit.primary : hud.awayTeam.kit.primary }}
                        />
                        <span className="font-mono text-zinc-400">#{tp.number}</span>
                        <span>{tp.name}</span>
                        {tp.goals > 0 && <span className="text-emerald-400">{tp.goals}G</span>}
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-white">{tp.rating.toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex gap-2">
              <button
                onClick={handleKickOff}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
              <button
                onClick={handleReturnTitle}
                className="flex h-11 flex-1 items-center justify-center rounded-lg border border-white/20 bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PAUSE / TACTICS / STATS MENU ================= */}
      {screen === 'paused' && hud && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl border border-white/20 bg-zinc-950/95 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-bold text-white">Match Paused</h2>
              <span className="font-mono text-sm tabular-nums text-zinc-300">
                {hud.homeTeam.code} {hud.homeScore}–{hud.awayScore} {hud.awayTeam.code} · {pad2(hud.displayMinutes)}:{pad2(hud.displaySeconds)}
              </span>
            </div>

            <div className="mt-4 flex gap-1 rounded-lg bg-zinc-900 p-1">
              {(['stats', 'tactics', 'display'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActivePauseTab(tab)}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold capitalize ${
                    activePauseTab === tab ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {activePauseTab === 'stats' && (
              <div className="mt-4 space-y-2.5 text-xs">
                <StatRow label="Possession" home={`${hud.homePossession}%`} away={`${hud.awayPossession}%`} />
                <StatRow label="Shots" home={hud.homeStats.shots} away={hud.awayStats.shots} />
                <StatRow label="Woodwork" home={hud.homeStats.shotsHitWoodwork} away={hud.awayStats.shotsHitWoodwork} />
                <StatRow label="Passes Completed" home={hud.homeStats.passesCompleted} away={hud.awayStats.passesCompleted} />
                <StatRow label="Tackles Won" home={hud.homeStats.tacklesWon} away={hud.awayStats.tacklesWon} />
                <StatRow label="Saves" home={hud.homeStats.saves} away={hud.awayStats.saves} />
                <StatRow label="Corners" home={hud.homeStats.corners} away={hud.awayStats.corners} />
                <StatRow label="Fouls" home={hud.homeStats.foulsCommitted} away={hud.awayStats.foulsCommitted} />
                <StatRow label="Yellow Cards" home={hud.homeStats.yellowCards} away={hud.awayStats.yellowCards} />
                <StatRow label="Distance (km)" home={(hud.homeStats.distanceCovered / 1000).toFixed(1)} away={(hud.awayStats.distanceCovered / 1000).toFixed(1)} />
              </div>
            )}

            {activePauseTab === 'tactics' && (
              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="mb-1.5 block text-zinc-400">Mentality</label>
                  <div className="grid grid-cols-5 gap-1">
                    {['V.Def', 'Def', 'Bal', 'Att', 'V.Att'].map((lbl, idx) => (
                      <button
                        key={lbl}
                        onClick={() => handleTacticChange({ mentality: idx as Mentality })}
                        className={`rounded py-1.5 font-medium ${tactics.mentality === idx ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-zinc-400">Pressing Intensity</label>
                  <div className="grid grid-cols-4 gap-1">
                    {['Low', 'Medium', 'High', 'Relentless'].map((lbl, idx) => (
                      <button
                        key={lbl}
                        onClick={() => handleTacticChange({ pressing: idx as PressingIntensity })}
                        className={`rounded py-1.5 font-medium ${tactics.pressing === idx ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-zinc-400">Defensive Line</label>
                    <div className="flex gap-1">
                      {['Deep', 'Bal', 'High'].map((lbl, idx) => (
                        <button
                          key={lbl}
                          onClick={() => handleTacticChange({ line: idx as DefensiveLine })}
                          className={`flex-1 rounded py-1.5 font-medium ${tactics.line === idx ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-zinc-400">Team Width</label>
                    <div className="flex gap-1">
                      {['Nar', 'Bal', 'Wide'].map((lbl, idx) => (
                        <button
                          key={lbl}
                          onClick={() => handleTacticChange({ width: idx as TeamWidth })}
                          className={`flex-1 rounded py-1.5 font-medium ${tactics.width === idx ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activePauseTab === 'display' && (
              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="mb-1.5 block text-zinc-400">Camera Angle</label>
                  <div className="grid grid-cols-4 gap-1">
                    {([CameraMode.Broadcast, CameraMode.Dynamic, CameraMode.Tele, CameraMode.EndToEnd] as CameraMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => {
                          setCameraMode(m);
                          engineRef.current?.setCameraMode(m);
                        }}
                        className={`rounded py-2 font-medium ${cameraMode === m ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}
                      >
                        {CAMERA_LABELS[m]}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-zinc-400">Time & Weather</label>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'Day', t: TimeOfDay.Day, w: WeatherCondition.Clear },
                      { label: 'Dusk', t: TimeOfDay.Dusk, w: WeatherCondition.Clear },
                      { label: 'Night', t: TimeOfDay.Night, w: WeatherCondition.Clear },
                      { label: 'Rain', t: TimeOfDay.Dusk, w: WeatherCondition.HeavyRain },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => handleEnvironment(opt.t, opt.w)}
                        className={`rounded py-2 font-medium ${
                          config.timeOfDay === opt.t && config.weather === opt.w
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex gap-2">
              <button
                onClick={handleResume}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                onClick={handleKickOff}
                className="flex h-10 items-center justify-center rounded-lg border border-white/20 bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Restart
              </button>
              <button
                onClick={handleReturnTitle}
                className="flex h-10 items-center justify-center rounded-lg border border-white/20 bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const StatRow: React.FC<{ label: string; home: string | number; away: string | number }> = ({ label, home, away }) => (
  <div className="flex items-center justify-between border-b border-white/5 py-1.5">
    <span className="w-16 text-left font-mono font-semibold tabular-nums text-white">{home}</span>
    <span className="text-zinc-400">{label}</span>
    <span className="w-16 text-right font-mono font-semibold tabular-nums text-white">{away}</span>
  </div>
);
