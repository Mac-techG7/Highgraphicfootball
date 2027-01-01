// HighGraphicFootball.Contracts - Simulation constants.
// NORMATIVE SOURCE. Do not change values without an approved change request
// (see Documentation/INTEGRATION_RULES.md, "Contract change protocol").
// Pure C#: no UnityEngine dependency. Must compile under .NET Standard 2.1 / C# 9.

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// Fixed rates and hard limits shared by every layer. All rates are expressed per second.
    /// </summary>
    public static class SimConstants
    {
        /// <summary>Authoritative simulation tick rate (Hz). One tick = one fixed step of the match.</summary>
        public const int TickRate = 60;

        /// <summary>Duration of one simulation tick in seconds.</summary>
        public const float TickInterval = 1f / TickRate;

        /// <summary>Ball physics sub-steps per simulation tick (240 Hz ball integration).</summary>
        public const int BallSubstepsPerTick = 4;

        /// <summary>AI decision updates per player per second. Decisions are staggered across ticks.</summary>
        public const int AiDecisionRate = 10;

        /// <summary>Tactical positioning (home-position) re-evaluation rate in Hz.</summary>
        public const int TacticsRate = 10;

        /// <summary>Maximum simulation ticks executed in one rendered frame before time is dropped (spiral-of-death guard).</summary>
        public const int MaxCatchUpTicksPerFrame = 4;

        /// <summary>Footballers per team on the pitch.</summary>
        public const int PlayersPerTeam = 11;

        /// <summary>Total footballers in a match.</summary>
        public const int PlayerCount = PlayersPerTeam * 2;

        /// <summary>Goalkeepers per team.</summary>
        public const int GoalkeepersPerTeam = 1;

        /// <summary>Default snapshot (state replication) send rate in Hz.</summary>
        public const int DefaultSnapshotRate = 20;

        /// <summary>Minimum allowed snapshot rate in Hz.</summary>
        public const int MinSnapshotRate = 10;

        /// <summary>Maximum allowed snapshot rate in Hz.</summary>
        public const int MaxSnapshotRate = 30;

        /// <summary>Number of past inputs resent with every input message for loss resilience.</summary>
        public const int InputRedundancy = 3;

        /// <summary>Client interpolation delay in seconds applied to non-controlled footballers and the ball.</summary>
        public const float DefaultInterpolationDelaySeconds = 0.10f;

        /// <summary>Lower bound for the adaptive interpolation delay in seconds.</summary>
        public const float MinInterpolationDelaySeconds = 0.05f;

        /// <summary>Upper bound for the adaptive interpolation delay in seconds.</summary>
        public const float MaxInterpolationDelaySeconds = 0.20f;

        /// <summary>Snapshot history retained by the client for interpolation and reconciliation (at least MaxSnapshotRate * 1 s).</summary>
        public const int SnapshotHistoryLength = 64;

        /// <summary>Input history retained for prediction replay (seconds of ticks at TickRate, rounded up).</summary>
        public const int InputHistoryLength = TickRate * 2;

        /// <summary>Maximum seconds a disconnected human slot is reserved before AI control becomes permanent.</summary>
        public const float ReconnectGraceSeconds = 20f;

        /// <summary>Wire budget for one full snapshot in bytes. Enforced by contract tests.</summary>
        public const int MaxSnapshotBytes = 768;

        /// <summary>Wire budget for one input batch in bytes. Enforced by contract tests.</summary>
        public const int MaxInputBatchBytes = 64;

        /// <summary>Maximum inputs per second the host accepts from one controller before rate-limiting.</summary>
        public const int MaxInputsPerSecondPerController = TickRate * 2;

        // ---- World units: metres, seconds, radians. Unity is Y-up, left-handed, +Z forward. ----

        /// <summary>Standard pitch length in metres (goal line to goal line), along the Z axis.</summary>
        public const float PitchLength = 105f;

        /// <summary>Standard pitch width in metres (touchline to touchline), along the X axis.</summary>
        public const float PitchWidth = 68f;

        /// <summary>Half pitch length. Pitch centre is the world origin.</summary>
        public const float HalfPitchLength = PitchLength * 0.5f;

        /// <summary>Half pitch width.</summary>
        public const float HalfPitchWidth = PitchWidth * 0.5f;

        /// <summary>Goal mouth width in metres (inner distance between posts).</summary>
        public const float GoalWidth = 7.32f;

        /// <summary>Crossbar lower edge height in metres.</summary>
        public const float GoalHeight = 2.44f;

        /// <summary>Goal post and crossbar diameter in metres.</summary>
        public const float GoalPostDiameter = 0.12f;

        /// <summary>Ball radius in metres (FIFA size 5: circumference 68-70 cm).</summary>
        public const float BallRadius = 0.11f;

        /// <summary>Ball mass in kilograms.</summary>
        public const float BallMass = 0.43f;

        /// <summary>Penalty area length from the goal line in metres.</summary>
        public const float PenaltyAreaLength = 16.5f;

        /// <summary>Penalty area width in metres.</summary>
        public const float PenaltyAreaWidth = 40.32f;

        /// <summary>Goal area ("six-yard box") length from the goal line in metres.</summary>
        public const float GoalAreaLength = 5.5f;

        /// <summary>Goal area width in metres.</summary>
        public const float GoalAreaWidth = 18.32f;

        /// <summary>Penalty spot distance from the goal line in metres.</summary>
        public const float PenaltySpotDistance = 11f;

        /// <summary>Centre circle radius in metres.</summary>
        public const float CentreCircleRadius = 9.15f;
    }
}
