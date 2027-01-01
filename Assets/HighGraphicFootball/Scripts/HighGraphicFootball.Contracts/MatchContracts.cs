// HighGraphicFootball.Contracts - Match state and configuration.
// NORMATIVE SOURCE. Pure C# (Unity.Mathematics only), no UnityEngine.

using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>Rules that alter how the match is refereed and timed. Fixed for the whole match.</summary>
    public struct MatchRules
    {
        public const float DefaultClockScale = 9f;

        /// <summary>Enable offside detection at pass release.</summary>
        public bool OffsideEnabled;

        /// <summary>Enable fouls, free kicks, penalty kicks and cards.</summary>
        public bool FoulsAndCardsEnabled;

        /// <summary>Extra time and a penalty shootout decide a draw (cup mode).</summary>
        public bool DecideDraw;

        /// <summary>Substitutions each team may make.</summary>
        public byte SubstitutionsAllowed;

        /// <summary>Displayed match-seconds per real second. 9 means a 300 s half displays 45:00.</summary>
        public float ClockScale;

        public static MatchRules Friendly => new MatchRules
        {
            OffsideEnabled = true,
            FoulsAndCardsEnabled = true,
            DecideDraw = false,
            SubstitutionsAllowed = 3,
            ClockScale = DefaultClockScale,
        };
    }

    /// <summary>A seat reserved for one human controller. Assigned in the lobby, replicated at join.</summary>
    public struct HumanSlot
    {
        public ControllerId Controller;
        public TeamId Team;

        /// <summary>Footballer selected when the match starts.</summary>
        public PlayerId InitialPlayer;
    }

    /// <summary>
    /// Everything needed to create a match. Authored by the lobby (host device) and sent to clients in
    /// JoinAccept. Immutable for the duration of a match. Stored in the replay header for playback.
    /// </summary>
    public struct MatchConfiguration
    {
        /// <summary>Real seconds per period. 300 = five-minute halves displaying 45:00 at the default clock scale.</summary>
        public ushort HalfLengthSeconds;

        /// <summary>2 = normal match, 4 = with extra time.</summary>
        public byte PeriodCount;

        public MatchRules Rules;
        public TeamDefinitionId HomeTeam;
        public TeamDefinitionId AwayTeam;
        public FormationId HomeFormation;
        public FormationId AwayFormation;
        public TacticalInstructions HomeTactics;
        public TacticalInstructions AwayTactics;
        public AiDifficulty Difficulty;
        public WeatherCondition Weather;
        public TimeOfDay TimeOfDay;
        public StadiumId Stadium;
        public CameraMode DefaultCamera;

        /// <summary>Seed for all simulation randomness. Identical seed + inputs reproduces the match on one platform.</summary>
        public uint Seed;

        public bool IsNetworked;

        public int HumanSlotCount => HumanSlots.Length;

        /// <summary>Human seats. Empty for an AI-vs-AI match; 1 for single player vs AI; 2 for local Wi-Fi multiplayer.</summary>
        public HumanSlot[] HumanSlots;

        public static MatchConfiguration DefaultSinglePlayer => new MatchConfiguration
        {
            HalfLengthSeconds = 300,
            PeriodCount = 2,
            Rules = MatchRules.Friendly,
            Difficulty = AiDifficulty.Professional,
            Weather = WeatherCondition.Clear,
            TimeOfDay = TimeOfDay.Day,
            IsNetworked = false,
            HumanSlots = new HumanSlot[0],
        };
    }

    /// <summary>Where and how the next restart happens.</summary>
    public struct RestartInfo
    {
        public RestartType Type;
        public TeamId Team;

        /// <summary>Footballer taking the restart. Invalid when not yet decided.</summary>
        public PlayerId Taker;

        /// <summary>World position of the ball for the restart.</summary>
        public float3 Position;

        /// <summary>Tick at which RestartReady was reached (for AI take delay and presentation).</summary>
        public uint ReadyTick;
    }

    /// <summary>
    /// Authoritative match state. Written only by the host's rules and clock systems.
    /// Replicated in every snapshot; changes to Phase or Restart raise MatchEvents.
    /// </summary>
    public struct MatchState
    {
        /// <summary>Simulation tick counter since match creation. Monotonic, never reset.</summary>
        public uint Tick;

        public MatchPhase Phase;
        public MatchPeriod Period;

        /// <summary>Real seconds played in the current period (0..HalfLengthSeconds + added time).</summary>
        public float ClockSeconds;

        /// <summary>Real seconds of stoppage time added to the current period.</summary>
        public float AddedTimeSeconds;

        public StopReason LastStopReason;
        public MatchPauseReason PauseReason;
        public RestartInfo Restart;

        /// <summary>Team taking the next kick-off.</summary>
        public TeamId KickOffTeam;

        /// <summary>Tick at which the current phase began.</summary>
        public uint PhaseStartTick;

        /// <summary>True while the ball is in play (Phase == InPlay).</summary>
        public bool IsBallInPlay;

        /// <summary>Display match minute (0..) after applying MatchRules.ClockScale.</summary>
        public float DisplayMinutes(MatchRules rules)
        {
            return ClockSeconds * rules.ClockScale / 60f;
        }
    }
}
