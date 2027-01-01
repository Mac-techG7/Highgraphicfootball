// HighGraphicFootball.Contracts - Identifiers and team sides.
// NORMATIVE SOURCE. Pure C#: no UnityEngine dependency.

using System;

namespace HighGraphicFootball.Contracts
{
    /// <summary>Which team a footballer belongs to. Numeric values are part of the wire protocol.</summary>
    public enum TeamSide : byte
    {
        /// <summary>Team A. Index 0. Attacking +Z in the first period.</summary>
        Home = 0,

        /// <summary>Team B. Index 1. Attacking -Z in the first period.</summary>
        Away = 1,
    }

    /// <summary>Index of a footballer within the match. 0..10 = Home, 11..21 = Away. Invalid = 255.</summary>
    public readonly struct PlayerId : IEquatable<PlayerId>
    {
        public const byte InvalidValue = 255;

        public PlayerId(byte value)
        {
            if (value != InvalidValue && value >= SimConstants.PlayerCount)
            {
                throw new ArgumentOutOfRangeException(nameof(value), "PlayerId must be 0..21 or Invalid.");
            }

            Value = value;
        }

        public byte Value { get; }

        public static PlayerId Invalid => new PlayerId(InvalidValue);

        public bool IsValid => Value != InvalidValue;

        /// <summary>Zero-based index within the player's team (0..10).</summary>
        public int TeamIndex => Value % SimConstants.PlayersPerTeam;

        public bool Equals(PlayerId other) => Value == other.Value;

        public override bool Equals(object obj) => obj is PlayerId other && Equals(other);

        public override int GetHashCode() => Value;

        public override string ToString() => IsValid ? "P" + Value : "P(Invalid)";

        public static implicit operator int(PlayerId id) => id.Value;
    }

    /// <summary>Identifies a team. 0 = Home, 1 = Away. Invalid = 255.</summary>
    public readonly struct TeamId : IEquatable<TeamId>
    {
        public const byte InvalidValue = 255;

        public TeamId(byte value)
        {
            if (value != InvalidValue && value > 1)
            {
                throw new ArgumentOutOfRangeException(nameof(value), "TeamId must be 0 (Home), 1 (Away) or Invalid.");
            }

            Value = value;
        }

        public TeamId(TeamSide side)
        {
            Value = (byte)side;
        }

        public byte Value { get; }

        public static TeamId Invalid => new TeamId(InvalidValue);

        public bool IsValid => Value != InvalidValue;

        public TeamSide Side => (TeamSide)Value;

        /// <summary>The opposing team.</summary>
        public TeamId Opponent => new TeamId((byte)(1 - Value));

        public bool Equals(TeamId other) => Value == other.Value;

        public override bool Equals(object obj) => obj is TeamId other && Equals(other);

        public override int GetHashCode() => Value;

        public override string ToString() => IsValid ? ((TeamSide)Value).ToString() : "Team(Invalid)";

        public static implicit operator int(TeamId id) => id.Value;
    }

    /// <summary>
    /// Identifies whoever is controlling footballers: a human peer or the AI.
    /// 0 is reserved for the host (NGO server client id). 1..N are NGO client ids. AiValue = ulong.MaxValue.
    /// Controller ids are never sent raw to late joiners; see ControllerAssignment.
    /// </summary>
    public readonly struct ControllerId : IEquatable<ControllerId>
    {
        public const ulong AiValue = ulong.MaxValue;

        public ControllerId(ulong value)
        {
            Value = value;
        }

        public ulong Value { get; }

        public static ControllerId Ai => new ControllerId(AiValue);

        public static ControllerId Host => new ControllerId(0);

        public bool IsAi => Value == AiValue;

        public bool IsHuman => Value != AiValue;

        public bool Equals(ControllerId other) => Value == other.Value;

        public override bool Equals(object obj) => obj is ControllerId other && Equals(other);

        public override int GetHashCode() => Value.GetHashCode();

        public override string ToString() => IsAi ? "AI" : "C" + Value;
    }

    /// <summary>Reference to a roster entry (name, attributes, appearance) in the team database. 0 = unset.</summary>
    public readonly struct PlayerDefinitionId : IEquatable<PlayerDefinitionId>
    {
        public PlayerDefinitionId(ushort value)
        {
            Value = value;
        }

        public ushort Value { get; }

        public bool Equals(PlayerDefinitionId other) => Value == other.Value;

        public override bool Equals(object obj) => obj is PlayerDefinitionId other && Equals(other);

        public override int GetHashCode() => Value;

        public override string ToString() => "Def" + Value;
    }

    /// <summary>Reference to a formation asset in the formation database. 0 = unset.</summary>
    public readonly struct FormationId : IEquatable<FormationId>
    {
        public FormationId(ushort value)
        {
            Value = value;
        }

        public ushort Value { get; }

        public bool Equals(FormationId other) => Value == other.Value;

        public override bool Equals(object obj) => obj is FormationId other && Equals(other);

        public override int GetHashCode() => Value;

        public override string ToString() => "F" + Value;
    }

    /// <summary>Reference to a stadium definition. 0 = unset.</summary>
    public readonly struct StadiumId : IEquatable<StadiumId>
    {
        public StadiumId(ushort value)
        {
            Value = value;
        }

        public ushort Value { get; }

        public bool Equals(StadiumId other) => Value == other.Value;

        public override bool Equals(object obj) => obj is StadiumId other && Equals(other);

        public override int GetHashCode() => Value;

        public override string ToString() => "S" + Value;
    }
}
