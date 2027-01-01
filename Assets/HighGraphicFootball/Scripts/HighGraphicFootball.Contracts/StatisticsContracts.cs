// HighGraphicFootball.Contracts - Match statistics.
// NORMATIVE SOURCE. Pure C#, no UnityEngine. Owned by the host simulation; replicated on demand
// (pause, half-time, full-time) and consumed by UI and commentary.

using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>Running totals for one team. Updated by the host statistics system from MatchEvents and possession time.</summary>
    public struct TeamStatistics
    {
        public byte Goals;
        public ushort Shots;
        public ushort ShotsOnTarget;
        public ushort ShotsHitWoodwork;
        public ushort PassesAttempted;
        public ushort PassesCompleted;
        public ushort Corners;
        public ushort ThrowIns;
        public ushort Offsides;
        public ushort FoulsCommitted;
        public ushort FreeKicksAwarded;
        public ushort PenaltiesAwarded;
        public ushort TacklesWon;
        public ushort Interceptions;
        public ushort Saves;
        public byte YellowCards;
        public byte RedCards;

        /// <summary>Real seconds during which this team had possession.</summary>
        public float PossessionSeconds;

        /// <summary>Sum of distance run by all footballers, metres.</summary>
        public float DistanceCovered;

        public float PassCompletionRatio => PassesAttempted == 0 ? 0f : (float)PassesCompleted / PassesAttempted;
    }

    /// <summary>Running totals for one footballer.</summary>
    public struct PlayerStatistics
    {
        public PlayerId Player;
        public byte Goals;
        public byte Assists;
        public ushort Shots;
        public ushort ShotsOnTarget;
        public ushort PassesAttempted;
        public ushort PassesCompleted;
        public ushort TacklesWon;
        public ushort Interceptions;
        public ushort FoulsCommitted;
        public ushort FoulsSuffered;
        public byte YellowCards;
        public byte RedCards;
        public ushort Saves;
        public ushort BallTouches;

        /// <summary>Metres run.</summary>
        public float DistanceCovered;

        /// <summary>0..10 rating computed by the host statistics system.</summary>
        public float Rating;
    }

    /// <summary>Complete statistics for a match. A class (pooled, mutable) because it holds 22 player rows.</summary>
    public sealed class MatchStatistics
    {
        public readonly TeamStatistics[] Teams = new TeamStatistics[2];
        public readonly PlayerStatistics[] Players = new PlayerStatistics[SimConstants.PlayerCount];

        /// <summary>Percentage of possession for the home team, 0..100.</summary>
        public float HomePossessionPercent
        {
            get
            {
                float total = Teams[0].PossessionSeconds + Teams[1].PossessionSeconds;
                return total <= 0f ? 50f : Teams[0].PossessionSeconds / total * 100f;
            }
        }

        public float AwayPossessionPercent => 100f - HomePossessionPercent;
    }

    /// <summary>End-of-match summary sent reliably to all peers and shown on the results screen.</summary>
    public struct MatchResult
    {
        public byte HomeScore;
        public byte AwayScore;
        public TeamId Winner;

        /// <summary>True when the score is level and no shootout took place.</summary>
        public bool IsDraw;

        public byte HomePenaltyScore;
        public byte AwayPenaltyScore;
        public uint TotalTicks;
        public float RealDurationSeconds;
    }
}
