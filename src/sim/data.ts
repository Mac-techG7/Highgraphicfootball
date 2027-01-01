import {
  AiDifficulty,
  FormationDef,
  MatchConfig,
  PlayerRole,
  TeamDef,
  TimeOfDay,
  WeatherCondition,
  CameraMode,
  createDefaultTactics,
} from './contracts';

export const FORMATIONS: FormationDef[] = [
  {
    id: '4-3-3',
    label: '4-3-3',
    slots: [
      { role: PlayerRole.Goalkeeper, line: 0, baseX: 0, baseY: 0.035, attackingDuty: 0, defensiveDuty: 0 },
      { role: PlayerRole.FullBack, line: 1, baseX: -0.78, baseY: 0.24, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.CentreBack, line: 1, baseX: -0.26, baseY: 0.2, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.CentreBack, line: 1, baseX: 0.26, baseY: 0.2, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.FullBack, line: 1, baseX: 0.78, baseY: 0.24, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.DefensiveMidfielder, line: 2, baseX: 0, baseY: 0.36, attackingDuty: 1, defensiveDuty: 3 },
      { role: PlayerRole.CentralMidfielder, line: 2, baseX: -0.44, baseY: 0.46, attackingDuty: 3, defensiveDuty: 2 },
      { role: PlayerRole.CentralMidfielder, line: 2, baseX: 0.44, baseY: 0.46, attackingDuty: 3, defensiveDuty: 2 },
      { role: PlayerRole.WideMidfielder, line: 3, baseX: -0.68, baseY: 0.68, attackingDuty: 4, defensiveDuty: 1 },
      { role: PlayerRole.Striker, line: 3, baseX: 0, baseY: 0.73, attackingDuty: 4, defensiveDuty: 0 },
      { role: PlayerRole.WideMidfielder, line: 3, baseX: 0.68, baseY: 0.68, attackingDuty: 4, defensiveDuty: 1 },
    ],
  },
  {
    id: '4-4-2',
    label: '4-4-2',
    slots: [
      { role: PlayerRole.Goalkeeper, line: 0, baseX: 0, baseY: 0.035, attackingDuty: 0, defensiveDuty: 0 },
      { role: PlayerRole.FullBack, line: 1, baseX: -0.78, baseY: 0.22, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.CentreBack, line: 1, baseX: -0.26, baseY: 0.19, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.CentreBack, line: 1, baseX: 0.26, baseY: 0.19, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.FullBack, line: 1, baseX: 0.78, baseY: 0.22, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.WideMidfielder, line: 2, baseX: -0.72, baseY: 0.48, attackingDuty: 3, defensiveDuty: 2 },
      { role: PlayerRole.CentralMidfielder, line: 2, baseX: -0.24, baseY: 0.44, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.CentralMidfielder, line: 2, baseX: 0.24, baseY: 0.44, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.WideMidfielder, line: 2, baseX: 0.72, baseY: 0.48, attackingDuty: 3, defensiveDuty: 2 },
      { role: PlayerRole.Striker, line: 3, baseX: -0.24, baseY: 0.71, attackingDuty: 4, defensiveDuty: 0 },
      { role: PlayerRole.Striker, line: 3, baseX: 0.24, baseY: 0.71, attackingDuty: 4, defensiveDuty: 0 },
    ],
  },
  {
    id: '4-2-3-1',
    label: '4-2-3-1',
    slots: [
      { role: PlayerRole.Goalkeeper, line: 0, baseX: 0, baseY: 0.035, attackingDuty: 0, defensiveDuty: 0 },
      { role: PlayerRole.FullBack, line: 1, baseX: -0.78, baseY: 0.23, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.CentreBack, line: 1, baseX: -0.26, baseY: 0.19, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.CentreBack, line: 1, baseX: 0.26, baseY: 0.19, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.FullBack, line: 1, baseX: 0.78, baseY: 0.23, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.DefensiveMidfielder, line: 2, baseX: -0.26, baseY: 0.37, attackingDuty: 1, defensiveDuty: 3 },
      { role: PlayerRole.DefensiveMidfielder, line: 2, baseX: 0.26, baseY: 0.37, attackingDuty: 1, defensiveDuty: 3 },
      { role: PlayerRole.WideMidfielder, line: 2, baseX: -0.66, baseY: 0.56, attackingDuty: 3, defensiveDuty: 2 },
      { role: PlayerRole.AttackingMidfielder, line: 2, baseX: 0, baseY: 0.58, attackingDuty: 4, defensiveDuty: 1 },
      { role: PlayerRole.WideMidfielder, line: 2, baseX: 0.66, baseY: 0.56, attackingDuty: 3, defensiveDuty: 2 },
      { role: PlayerRole.Striker, line: 3, baseX: 0, baseY: 0.74, attackingDuty: 4, defensiveDuty: 0 },
    ],
  },
  {
    id: '3-5-2',
    label: '3-5-2',
    slots: [
      { role: PlayerRole.Goalkeeper, line: 0, baseX: 0, baseY: 0.035, attackingDuty: 0, defensiveDuty: 0 },
      { role: PlayerRole.CentreBack, line: 1, baseX: -0.45, baseY: 0.2, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.CentreBack, line: 1, baseX: 0, baseY: 0.18, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.CentreBack, line: 1, baseX: 0.45, baseY: 0.2, attackingDuty: 0, defensiveDuty: 4 },
      { role: PlayerRole.WingBack, line: 2, baseX: -0.82, baseY: 0.42, attackingDuty: 3, defensiveDuty: 3 },
      { role: PlayerRole.DefensiveMidfielder, line: 2, baseX: -0.22, baseY: 0.38, attackingDuty: 1, defensiveDuty: 3 },
      { role: PlayerRole.CentralMidfielder, line: 2, baseX: 0.22, baseY: 0.38, attackingDuty: 2, defensiveDuty: 3 },
      { role: PlayerRole.AttackingMidfielder, line: 2, baseX: 0, baseY: 0.55, attackingDuty: 3, defensiveDuty: 1 },
      { role: PlayerRole.WingBack, line: 2, baseX: 0.82, baseY: 0.42, attackingDuty: 3, defensiveDuty: 3 },
      { role: PlayerRole.Striker, line: 3, baseX: -0.26, baseY: 0.71, attackingDuty: 4, defensiveDuty: 0 },
      { role: PlayerRole.Striker, line: 3, baseX: 0.26, baseY: 0.71, attackingDuty: 4, defensiveDuty: 0 },
    ],
  },
];

const SKIN_TONES = ['#f0c8a8', '#e0ac82', '#c68652', '#8d5524', '#5c3818', '#f5d5be'];
const HAIR_COLORS = ['#1c1614', '#3b281c', '#5a4028', '#8c6239', '#121214', '#2d1e15'];

function makeRoster(names: string[], numbers: number[], seedOffset: number) {
  const roles: PlayerRole[] = [
    PlayerRole.Goalkeeper,
    PlayerRole.FullBack,
    PlayerRole.CentreBack,
    PlayerRole.CentreBack,
    PlayerRole.FullBack,
    PlayerRole.DefensiveMidfielder,
    PlayerRole.CentralMidfielder,
    PlayerRole.CentralMidfielder,
    PlayerRole.WideMidfielder,
    PlayerRole.Striker,
    PlayerRole.WideMidfielder,
  ];
  return names.map((name, i) => {
    const isGk = i === 0;
    const isFwd = i >= 8;
    const isDef = i >= 1 && i <= 4;
    const s = (i * 7 + seedOffset * 13) % 100;
    return {
      name,
      number: numbers[i],
      role: roles[i],
      height: isGk ? 1.91 : isDef ? 1.86 : isFwd ? 1.81 : 1.78,
      pace: isGk ? 0.88 : isFwd ? 1.04 + (s % 6) * 0.015 : isDef ? 0.96 + (s % 5) * 0.01 : 0.99 + (s % 6) * 0.01,
      shooting: isFwd ? 1.06 : isGk ? 0.7 : 0.93,
      passing: isDef ? 0.94 : isGk ? 0.85 : 1.04,
      dribbling: isFwd ? 1.06 : isGk ? 0.72 : 0.98,
      defending: isDef ? 1.08 : isGk ? 0.9 : 0.92,
      gk: isGk ? 1.08 : 0.4,
      skinTone: SKIN_TONES[(i + seedOffset * 3) % SKIN_TONES.length],
      hairColor: HAIR_COLORS[(i * 2 + seedOffset) % HAIR_COLORS.length],
    };
  });
}

export const TEAMS: TeamDef[] = [
  {
    id: 'northgate',
    name: 'Northgate Athletic',
    shortName: 'Northgate',
    code: 'NGA',
    kit: {
      primary: '#c81e2d',
      secondary: '#ffffff',
      shorts: '#ffffff',
      socks: '#c81e2d',
      numberColor: '#ffffff',
      pattern: 'solid',
      gkPrimary: '#16a34a',
      gkSecondary: '#052e16',
    },
    roster: makeRoster(
      ['K. Hayes', 'T. Walker', 'M. Lindqvist', 'R. Mensah', 'L. Costa', 'D. Riceford', 'A. Silva', 'J. Mercer', 'E. Diallo', 'S. Kovac', 'B. Sterling'],
      [1, 2, 4, 5, 3, 6, 8, 10, 11, 9, 7],
      1
    ),
  },
  {
    id: 'mercia',
    name: 'Mercia United',
    shortName: 'Mercia',
    code: 'MCU',
    kit: {
      primary: '#1d4ed8',
      secondary: '#e0f2fe',
      shorts: '#0f172a',
      socks: '#1d4ed8',
      numberColor: '#ffffff',
      pattern: 'stripes',
      gkPrimary: '#f59e0b',
      gkSecondary: '#78350f',
    },
    roster: makeRoster(
      ['D. Novak', 'A. Hakimi', 'V. Torres', 'C. Okafor', 'J. Albares', 'M. Verrato', 'P. Lind', 'N. Kante', 'R. Foden', 'L. Moreau', 'K. Tanaka'],
      [1, 2, 4, 5, 3, 6, 8, 14, 11, 9, 7],
      2
    ),
  },
  {
    id: 'bayside',
    name: 'Bayside City',
    shortName: 'Bayside',
    code: 'BSC',
    kit: {
      primary: '#0ea5e9',
      secondary: '#f8fafc',
      shorts: '#f8fafc',
      socks: '#0ea5e9',
      numberColor: '#0f172a',
      pattern: 'sash',
      gkPrimary: '#7c3aed',
      gkSecondary: '#3b0764',
    },
    roster: makeRoster(
      ['S. Bianchi', 'P. Mendes', 'G. Stones', 'E. Konate', 'M. Cucura', 'F. Rodri', 'I. Gundo', 'C. Palmer', 'G. Martin', 'E. Haal', 'D. Silva'],
      [1, 2, 5, 4, 3, 6, 8, 10, 11, 9, 20],
      3
    ),
  },
  {
    id: 'valkyrie',
    name: 'Valkyrie FC',
    shortName: 'Valkyrie',
    code: 'VFC',
    kit: {
      primary: '#f8fafc',
      secondary: '#18181b',
      shorts: '#18181b',
      socks: '#f8fafc',
      numberColor: '#18181b',
      pattern: 'halves',
      gkPrimary: '#ea580c',
      gkSecondary: '#431407',
    },
    roster: makeRoster(
      ['M. Becker', 'D. Carvajal', 'A. Rudiger', 'D. Alaba', 'F. Mendy', 'A. Tchouam', 'F. Valverde', 'J. Belling', 'V. Junior', 'R. Carlos', 'M. Odegaard'],
      [1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11],
      4
    ),
  },
];

export function getTeamById(id: string): TeamDef {
  return TEAMS.find((t) => t.id === id) ?? TEAMS[0];
}

export function getFormationById(id: string): FormationDef {
  return FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0];
}

export function createDefaultMatchConfig(mode: 'singleplayer' | 'demo' = 'singleplayer'): MatchConfig {
  return {
    mode,
    homeTeamId: TEAMS[0].id,
    awayTeamId: TEAMS[1].id,
    homeFormationId: '4-3-3',
    awayFormationId: '4-4-2',
    halfLengthSeconds: 180,
    difficulty: AiDifficulty.Professional,
    weather: WeatherCondition.Clear,
    timeOfDay: TimeOfDay.Dusk,
    cameraMode: CameraMode.Broadcast,
    homeTactics: createDefaultTactics(),
    awayTactics: createDefaultTactics(),
    seed: 20270101,
  };
}
