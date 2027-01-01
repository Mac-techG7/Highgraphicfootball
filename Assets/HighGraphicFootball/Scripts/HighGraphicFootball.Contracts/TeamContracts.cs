// HighGraphicFootball.Contracts - Team, formation and tactics data contracts.
// NORMATIVE SOURCE. Pure C# (Unity.Mathematics only), no UnityEngine.

using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// One position in a formation. Coordinates are in the team's own attacking frame:
    /// X in -1..1 across the pitch (-1 = team's left touchline when facing the opponent goal, +1 = right),
    /// Y in 0..1 from own goal line (0) to opponent goal line (1). Multiplied by HalfPitchWidth / PitchLength
    /// and mirrored by AttackDirection to obtain world positions.
    /// </summary>
    public struct FormationSlot
    {
        public PlayerRole Role;

        /// <summary>0 = goalkeeper, 1 = defence, 2 = midfield, 3 = attack.</summary>
        public byte Line;

        public float2 BasePosition;

        /// <summary>0..4. How aggressively the player pushes forward relative to the base position.</summary>
        public byte AttackingDuty;

        /// <summary>0..4. How far toward the ball the player shifts when defending.</summary>
        public byte DefensiveDuty;
    }

    /// <summary>
    /// Immutable formation definition. Loaded from a FormationAsset (ScriptableObject, Layer 10/11 content pipeline)
    /// into this engine-free form at match start. Always exactly 11 slots; slot 0 must be a goalkeeper.
    /// </summary>
    public sealed class FormationData
    {
        public const int SlotCount = SimConstants.PlayersPerTeam;

        public FormationId Id;
        public readonly FormationSlot[] Slots = new FormationSlot[SlotCount];

        public FormationSlot GetSlot(int index)
        {
            return Slots[index];
        }
    }

    /// <summary>Tactical instructions for one team. Set in the lobby and changeable at set pieces or pause.</summary>
    public struct TacticalInstructions
    {
        public Mentality Mentality;
        public PressingIntensity Pressing;
        public BuildUpStyle BuildUp;
        public DefensiveLine Line;
        public TeamWidth Width;

        /// <summary>Defenders step up to catch attackers offside.</summary>
        public bool OffsideTrap;

        /// <summary>Players push forward quickly on regaining possession.</summary>
        public bool CounterAttack;

        /// <summary>0..4. How quickly AI players attempt forward passes.</summary>
        public byte Tempo;

        public static TacticalInstructions Balanced => new TacticalInstructions
        {
            Mentality = Mentality.Balanced,
            Pressing = PressingIntensity.Medium,
            BuildUp = BuildUpStyle.Balanced,
            Line = DefensiveLine.Balanced,
            Width = TeamWidth.Balanced,
            OffsideTrap = false,
            CounterAttack = false,
            Tempo = 2,
        };
    }

    /// <summary>
    /// Authoritative state of one team. Written by the host simulation only.
    /// Score, direction and tactics are replicated in every snapshot.
    /// </summary>
    public struct TeamState
    {
        public TeamId Id;

        /// <summary>+1 or -1: sign of Z toward the goal this team attacks in the current period.</summary>
        public sbyte AttackDirection;

        public FormationId Formation;
        public TacticalInstructions Tactics;
        public byte Score;

        /// <summary>Substitutions still available to the team.</summary>
        public byte SubstitutionsRemaining;

        /// <summary>Index of the formation slot currently designated kick-off taker for set pieces (0 = auto).</summary>
        public byte SetPieceTakerSlot;

        public TeamStatistics Statistics;
    }

    /// <summary>Identifies a team definition (roster, kit, colours) in the team database.</summary>
    public readonly struct TeamDefinitionId
    {
        public TeamDefinitionId(ushort value)
        {
            Value = value;
        }

        public ushort Value { get; }

        public override string ToString() => "T" + Value;
    }
}
