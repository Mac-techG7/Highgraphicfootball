// HighGraphicFootball.Contracts - Network wire formats.
// NORMATIVE SOURCE. Pure C#, no UnityEngine, no Netcode types. The Networking assembly (Layer 8)
// is the only producer/consumer of these types; nothing else may serialise match state.
//
// Authority model: the HOST builds NetworkSnapshot and MatchEventBatch; CLIENTS build InputBatch,
// ControllerCommand and PauseRequest. Goals, possession and outcomes never originate on a client.

using System;
using Unity.Mathematics;
using HighGraphicFootball.Contracts.Serialization;

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// Incremented whenever a wire format changes incompatibly. A client whose version differs from the
    /// host is rejected in JoinRequest with no simulation attempted.
    /// </summary>
    public static class ProtocolVersion
    {
        public const ushort Current = 1;
    }

    public enum NetworkMessageType : byte
    {
        None = 0,

        /// <summary>Discovery: host beacon (broadcast) and client probe. Payload: DiscoveryPayload.</summary>
        Discovery = 1,

        /// <summary>Client -> host. Payload: JoinRequest.</summary>
        JoinRequest = 2,

        /// <summary>Host -> client. Payload: JoinAccept.</summary>
        JoinAccept = 3,

        /// <summary>Host -> client. Payload: JoinReject.</summary>
        JoinReject = 4,

        /// <summary>Client -> host, unreliable, every tick. Payload: InputBatch.</summary>
        InputBatch = 5,

        /// <summary>Host -> client, unreliable, at SnapshotRate. Payload: NetworkSnapshot.</summary>
        Snapshot = 6,

        /// <summary>Host -> client, reliable. Payload: MatchEventBatch.</summary>
        MatchEventBatch = 7,

        /// <summary>Client -> host, reliable. Payload: ControllerCommand.</summary>
        ControllerCommand = 8,

        /// <summary>Both ways, unreliable. Payload: PingPayload. Used for RTT and jitter measurement.</summary>
        Ping = 9,

        /// <summary>Both ways, unreliable. Payload: PingPayload echoing the Ping.</summary>
        Pong = 10,

        /// <summary>Client -> host, reliable. Graceful departure.</summary>
        DisconnectNotice = 11,

        /// <summary>Client -> host, reliable. Payload: ReconnectRequest.</summary>
        ReconnectRequest = 12,

        /// <summary>Host -> client, reliable. Payload: ReconnectAccept.</summary>
        ReconnectAccept = 13,

        /// <summary>Client -> host, reliable. Request a pause or resume.</summary>
        PauseRequest = 14,

        /// <summary>Host -> client, reliable. Authoritative pause state.</summary>
        PauseState = 15,
    }

    public struct NetworkMessageHeader : INetSerializable
    {
        public NetworkMessageType Type;

        /// <summary>Payload length in bytes.</summary>
        public ushort Length;

        public const int HeaderBits = 8 + 16;

        public int BitLength => HeaderBits;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte((byte)Type);
            writer.WriteUInt16(Length);
        }

        public void Read(ref NetReader reader)
        {
            Type = (NetworkMessageType)reader.ReadByte();
            Length = reader.ReadUInt16();
        }
    }

    public struct DiscoveryPayload : INetSerializable
    {
        public const byte BeaconKind = 1;
        public const byte ProbeKind = 2;

        /// <summary>Beacon (host) or Probe (client looking for a host).</summary>
        public byte Kind;
        public ushort Protocol;
        public ushort GamePort;

        /// <summary>Random per-session identifier so clients can tell sessions apart.</summary>
        public ulong SessionNonce;

        /// <summary>Bit-packed host capabilities and state (e.g. slot free).</summary>
        public byte Flags;

        public int BitLength => 8 + 16 + 16 + 64 + 8;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte(Kind);
            writer.WriteUInt16(Protocol);
            writer.WriteUInt16(GamePort);
            writer.WriteUInt64(SessionNonce);
            writer.WriteByte(Flags);
        }

        public void Read(ref NetReader reader)
        {
            Kind = reader.ReadByte();
            Protocol = reader.ReadUInt16();
            GamePort = reader.ReadUInt16();
            SessionNonce = reader.ReadUInt64();
            Flags = reader.ReadByte();
        }
    }

    public struct JoinRequest : INetSerializable
    {
        public ushort Protocol;
        public uint SessionPin;

        /// <summary>0 for a new join; the token from a previous JoinAccept to reclaim a reserved slot.</summary>
        public ulong ReconnectToken;

        /// <summary>Identifies the installed build (for compatibility diagnostics only; never trusted).</summary>
        public uint BuildId;

        public byte TeamPreference;

        public int BitLength => 16 + 32 + 64 + 32 + 8;

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt16(Protocol);
            writer.WriteUInt32(SessionPin);
            writer.WriteUInt64(ReconnectToken);
            writer.WriteUInt32(BuildId);
            writer.WriteByte(TeamPreference);
        }

        public void Read(ref NetReader reader)
        {
            Protocol = reader.ReadUInt16();
            SessionPin = reader.ReadUInt32();
            ReconnectToken = reader.ReadUInt64();
            BuildId = reader.ReadUInt32();
            TeamPreference = reader.ReadByte();
        }
    }

    public enum JoinRejectReason : byte
    {
        None = 0,
        ProtocolMismatch = 1,
        WrongPin = 2,
        SessionFull = 3,
        MatchInProgress = 4,
        UnknownReconnectToken = 5,
        Banned = 6,
    }

    public struct JoinReject : INetSerializable
    {
        public JoinRejectReason Reason;
        public ushort HostProtocol;

        public int BitLength => 8 + 16;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte((byte)Reason);
            writer.WriteUInt16(HostProtocol);
        }

        public void Read(ref NetReader reader)
        {
            Reason = (JoinRejectReason)reader.ReadByte();
            HostProtocol = reader.ReadUInt16();
        }
    }

    public struct JoinAccept : INetSerializable
    {
        public ulong SessionNonce;

        /// <summary>Opaque token to present in ReconnectRequest. Never reused between controllers.</summary>
        public ulong ReconnectToken;

        public TeamId Team;
        public PlayerId InitialPlayer;
        public byte HumanSlotIndex;

        /// <summary>Session-level settings the client needs before its first snapshot. MatchConfiguration follows in a separate reliable message.</summary>
        public byte SnapshotRate;
        public byte TickRate;

        public int BitLength => 64 + 64 + 8 + 8 + 8 + 8 + 8;

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt64(SessionNonce);
            writer.WriteUInt64(ReconnectToken);
            writer.WriteByte(Team.Value);
            writer.WriteByte(InitialPlayer.Value);
            writer.WriteByte(HumanSlotIndex);
            writer.WriteByte(SnapshotRate);
            writer.WriteByte(TickRate);
        }

        public void Read(ref NetReader reader)
        {
            SessionNonce = reader.ReadUInt64();
            ReconnectToken = reader.ReadUInt64();
            Team = new TeamId(reader.ReadByte());
            InitialPlayer = new PlayerId(reader.ReadByte());
            HumanSlotIndex = reader.ReadByte();
            SnapshotRate = reader.ReadByte();
            TickRate = reader.ReadByte();
        }
    }

    /// <summary>One tick of input bound to its tick number.</summary>
    public struct InputRecord : INetSerializable
    {
        public uint Tick;
        public PlayerInput Input;

        public const int InputBits = 8 * 10;
        public const int RecordBits = 32 + InputBits;

        public int BitLength => RecordBits;

        public static void WriteInput(ref NetWriter writer, in PlayerInput input)
        {
            writer.WriteSByte(input.MoveX);
            writer.WriteSByte(input.MoveY);
            writer.WriteUInt16((ushort)input.Held);
            writer.WriteUInt16((ushort)input.Pressed);
            writer.WriteByte(input.AimYaw);
            writer.WriteByte(input.AimPower);
            writer.WriteByte(input.Charge);
            writer.WriteByte(input.Reserved);
        }

        public static PlayerInput ReadInput(ref NetReader reader)
        {
            PlayerInput input;
            input.MoveX = reader.ReadSByte();
            input.MoveY = reader.ReadSByte();
            input.Held = (InputButtons)reader.ReadUInt16();
            input.Pressed = (InputButtons)reader.ReadUInt16();
            input.AimYaw = reader.ReadByte();
            input.AimPower = reader.ReadByte();
            input.Charge = reader.ReadByte();
            input.Reserved = reader.ReadByte();
            return input;
        }

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt32(Tick);
            WriteInput(ref writer, Input);
        }

        public void Read(ref NetReader reader)
        {
            Tick = reader.ReadUInt32();
            Input = ReadInput(ref reader);
        }
    }

    /// <summary>
    /// Client -> host input message. Carries the most recent InputRedundancy records so the loss of
    /// one datagram does not lose an input. The PlayerId is included so a player switch applies from the
    /// exact tick the client intended. 3 records = 45 bytes, under MaxInputBatchBytes.
    /// </summary>
    public sealed class InputBatch : INetSerializable
    {
        public const int MaxRecords = SimConstants.InputRedundancy;

        public PlayerId Player;
        public int RecordCount;
        public readonly InputRecord[] Records = new InputRecord[MaxRecords];

        public int BitLength => 8 + 8 + RecordCount * InputRecord.RecordBits;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte(Player.Value);
            writer.WriteByte((byte)RecordCount);
            for (int i = 0; i < RecordCount; i++)
            {
                Records[i].Write(ref writer);
            }
        }

        public void Read(ref NetReader reader)
        {
            Player = new PlayerId(reader.ReadByte());
            RecordCount = reader.ReadByte();
            if (RecordCount > MaxRecords)
            {
                throw new NetSerializationException("InputBatch record count " + RecordCount + " exceeds " + MaxRecords);
            }

            for (int i = 0; i < RecordCount; i++)
            {
                Records[i].Read(ref reader);
            }
        }
    }

    /// <summary>
    /// Quantised footballer state on the wire: 24 bytes. Index in NetworkSnapshot.Players is the PlayerId.
    /// Built from PlayerState by the host; decoded into presentation state by clients.
    /// </summary>
    public struct NetworkPlayerState : INetSerializable
    {
        public ushort PositionX;
        public ushort PositionY;
        public ushort PositionZ;
        public short VelocityX;
        public short VelocityY;
        public short VelocityZ;
        public ushort FacingYaw;
        public byte ActionState;
        public ushort ActionId;
        public byte ActionPhase;
        public byte Locomotion;
        public byte ControlMode;
        public ushort Flags;
        public byte Stamina;
        public byte MoveDirectionRelative;

        public const int StateBits =
            16 * 3  // position
            + 16 * 3 // velocity
            + 16     // facing
            + 8      // action state
            + 16     // action id
            + 8      // action phase
            + 8      // locomotion
            + 8      // control mode
            + 16     // flags
            + 8      // stamina
            + 8;     // move direction relative

        public int BitLength => StateBits;

        public static NetworkPlayerState FromPlayerState(in PlayerState state)
        {
            NetworkPlayerState wire;
            wire.PositionX = Quantization.EncodeUint16(state.Position.x, Quantization.PositionXMin, Quantization.PositionXMax);
            wire.PositionY = Quantization.EncodeUint16(state.Position.y, Quantization.PositionYMin, Quantization.PositionYMax);
            wire.PositionZ = Quantization.EncodeUint16(state.Position.z, Quantization.PositionZMin, Quantization.PositionZMax);
            wire.VelocityX = Quantization.EncodeInt16(state.Velocity.x, Quantization.VelocityMin, Quantization.VelocityMax);
            wire.VelocityY = Quantization.EncodeInt16(state.Velocity.y, Quantization.VelocityMin, Quantization.VelocityMax);
            wire.VelocityZ = Quantization.EncodeInt16(state.Velocity.z, Quantization.VelocityMin, Quantization.VelocityMax);
            wire.FacingYaw = Quantization.EncodeAngle(state.FacingYaw);
            wire.ActionState = (byte)state.Action;
            wire.ActionId = state.ActionId;
            wire.ActionPhase = Quantization.EncodeUnit(state.ActionProgress);
            wire.Locomotion = (byte)state.Locomotion;
            wire.ControlMode = (byte)state.ControlMode;
            wire.Flags = (ushort)state.Flags;
            wire.Stamina = Quantization.EncodeUnit(state.Stamina);
            wire.MoveDirectionRelative = Quantization.EncodeSignedAngle(state.MoveDirectionRelative);
            return wire;
        }

        public PlayerState ToPlayerState(PlayerId id)
        {
            PlayerState state;
            state.Id = id;
            state.Position = Quantization.DecodePosition(PositionX, PositionY, PositionZ);
            state.Velocity = new float3(
                Quantization.DecodeInt16(VelocityX, Quantization.VelocityMin, Quantization.VelocityMax),
                Quantization.DecodeInt16(VelocityY, Quantization.VelocityMin, Quantization.VelocityMax),
                Quantization.DecodeInt16(VelocityZ, Quantization.VelocityMin, Quantization.VelocityMax));
            state.FacingYaw = Quantization.DecodeAngle(FacingYaw);
            state.Action = (PlayerActionState)ActionState;
            state.ActionId = ActionId;
            state.ActionProgress = Quantization.DecodeUnit(ActionPhase);
            state.ActionTimeRemaining = 0f;
            state.Locomotion = (PlayerLocomotionState)Locomotion;
            state.ControlMode = (PlayerControlMode)ControlMode;
            state.Flags = (PlayerStateFlags)Flags;
            state.Stamina = Quantization.DecodeUnit(Stamina);
            state.Speed = math.length(state.Velocity.xz);
            state.MoveDirectionRelative = Quantization.DecodeSignedAngle(MoveDirectionRelative);
            return state;
        }

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt16(PositionX);
            writer.WriteUInt16(PositionY);
            writer.WriteUInt16(PositionZ);
            writer.WriteInt16(VelocityX);
            writer.WriteInt16(VelocityY);
            writer.WriteInt16(VelocityZ);
            writer.WriteUInt16(FacingYaw);
            writer.WriteByte(ActionState);
            writer.WriteUInt16(ActionId);
            writer.WriteByte(ActionPhase);
            writer.WriteByte(Locomotion);
            writer.WriteByte(ControlMode);
            writer.WriteUInt16(Flags);
            writer.WriteByte(Stamina);
            writer.WriteByte(MoveDirectionRelative);
        }

        public void Read(ref NetReader reader)
        {
            PositionX = reader.ReadUInt16();
            PositionY = reader.ReadUInt16();
            PositionZ = reader.ReadUInt16();
            VelocityX = reader.ReadInt16();
            VelocityY = reader.ReadInt16();
            VelocityZ = reader.ReadInt16();
            FacingYaw = reader.ReadUInt16();
            ActionState = reader.ReadByte();
            ActionId = reader.ReadUInt16();
            ActionPhase = reader.ReadByte();
            Locomotion = reader.ReadByte();
            ControlMode = reader.ReadByte();
            Flags = reader.ReadUInt16();
            Stamina = reader.ReadByte();
            MoveDirectionRelative = reader.ReadByte();
        }
    }

    /// <summary>Quantised ball state on the wire: 27 bytes.</summary>
    public struct NetworkBallState : INetSerializable
    {
        public ushort PositionX;
        public ushort PositionY;
        public ushort PositionZ;
        public short VelocityX;
        public short VelocityY;
        public short VelocityZ;
        public short SpinX;
        public short SpinY;
        public short SpinZ;
        public byte Possession;
        public byte Owner;
        public byte LastTouchPlayer;
        public byte LastKickType;
        public byte LastTouchTeam;

        public const int StateBits = 16 * 9 + 8 * 5;

        public int BitLength => StateBits;

        public static NetworkBallState FromBallState(in BallState ball)
        {
            NetworkBallState wire;
            wire.PositionX = Quantization.EncodeUint16(ball.Position.x, Quantization.PositionXMin, Quantization.PositionXMax);
            wire.PositionY = Quantization.EncodeUint16(ball.Position.y, Quantization.PositionYMin, Quantization.PositionYMax);
            wire.PositionZ = Quantization.EncodeUint16(ball.Position.z, Quantization.PositionZMin, Quantization.PositionZMax);
            wire.VelocityX = Quantization.EncodeInt16(ball.Velocity.x, Quantization.VelocityMin, Quantization.VelocityMax);
            wire.VelocityY = Quantization.EncodeInt16(ball.Velocity.y, Quantization.VelocityMin, Quantization.VelocityMax);
            wire.VelocityZ = Quantization.EncodeInt16(ball.Velocity.z, Quantization.VelocityMin, Quantization.VelocityMax);
            wire.SpinX = Quantization.EncodeInt16(ball.Spin.x, Quantization.SpinMin, Quantization.SpinMax);
            wire.SpinY = Quantization.EncodeInt16(ball.Spin.y, Quantization.SpinMin, Quantization.SpinMax);
            wire.SpinZ = Quantization.EncodeInt16(ball.Spin.z, Quantization.SpinMin, Quantization.SpinMax);
            wire.Possession = (byte)ball.Possession;
            wire.Owner = ball.Owner.Value;
            wire.LastTouchPlayer = ball.LastTouchPlayerId.Value;
            wire.LastKickType = (byte)ball.LastKickType;
            wire.LastTouchTeam = ball.LastTouchTeamId.Value;
            return wire;
        }

        public BallState ToBallState()
        {
            BallState ball;
            ball.Position = Quantization.DecodePosition(PositionX, PositionY, PositionZ);
            ball.Velocity = new float3(
                Quantization.DecodeInt16(VelocityX, Quantization.VelocityMin, Quantization.VelocityMax),
                Quantization.DecodeInt16(VelocityY, Quantization.VelocityMin, Quantization.VelocityMax),
                Quantization.DecodeInt16(VelocityZ, Quantization.VelocityMin, Quantization.VelocityMax));
            ball.Spin = new float3(
                Quantization.DecodeInt16(SpinX, Quantization.SpinMin, Quantization.SpinMax),
                Quantization.DecodeInt16(SpinY, Quantization.SpinMin, Quantization.SpinMax),
                Quantization.DecodeInt16(SpinZ, Quantization.SpinMin, Quantization.SpinMax));
            ball.Possession = (BallPossessionState)Possession;
            ball.Owner = new PlayerId(Owner);
            ball.LastTouchPlayerId = new PlayerId(LastTouchPlayer);
            ball.LastKickType = (KickType)LastKickType;
            ball.LastTouchTeamId = new TeamId(LastTouchTeam);
            ball.LastTouchTick = 0;
            return ball;
        }

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt16(PositionX);
            writer.WriteUInt16(PositionY);
            writer.WriteUInt16(PositionZ);
            writer.WriteInt16(VelocityX);
            writer.WriteInt16(VelocityY);
            writer.WriteInt16(VelocityZ);
            writer.WriteInt16(SpinX);
            writer.WriteInt16(SpinY);
            writer.WriteInt16(SpinZ);
            writer.WriteByte(Possession);
            writer.WriteByte(Owner);
            writer.WriteByte(LastTouchPlayer);
            writer.WriteByte(LastKickType);
            writer.WriteByte(LastTouchTeam);
        }

        public void Read(ref NetReader reader)
        {
            PositionX = reader.ReadUInt16();
            PositionY = reader.ReadUInt16();
            PositionZ = reader.ReadUInt16();
            VelocityX = reader.ReadInt16();
            VelocityY = reader.ReadInt16();
            VelocityZ = reader.ReadInt16();
            SpinX = reader.ReadInt16();
            SpinY = reader.ReadInt16();
            SpinZ = reader.ReadInt16();
            Possession = reader.ReadByte();
            Owner = reader.ReadByte();
            LastTouchPlayer = reader.ReadByte();
            LastKickType = reader.ReadByte();
            LastTouchTeam = reader.ReadByte();
        }
    }

    /// <summary>Quantised match-level state replicated in every snapshot: 19 bytes.</summary>
    public struct NetworkMatchState : INetSerializable
    {
        public byte Phase;
        public byte Period;
        public ushort Clock;
        public ushort AddedTime;
        public byte ScoreHome;
        public byte ScoreAway;
        public byte RestartType;
        public byte RestartTeam;
        public byte KickOffTeam;
        public byte PauseReason;
        public byte LastStopReason;
        public byte AttackDirectionHome;
        public byte AttackDirectionAway;
        public bool IsBallInPlay;

        public const int StateBits = 8 * 11 + 16 * 2 + 1; // 11 byte fields, Clock, AddedTime, IsBallInPlay

        public int BitLength => StateBits;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte(Phase);
            writer.WriteByte(Period);
            writer.WriteUInt16(Clock);
            writer.WriteUInt16(AddedTime);
            writer.WriteByte(ScoreHome);
            writer.WriteByte(ScoreAway);
            writer.WriteByte(RestartType);
            writer.WriteByte(RestartTeam);
            writer.WriteByte(KickOffTeam);
            writer.WriteByte(PauseReason);
            writer.WriteByte(LastStopReason);
            writer.WriteByte(AttackDirectionHome);
            writer.WriteByte(AttackDirectionAway);
            writer.WriteBool(IsBallInPlay);
        }

        public void Read(ref NetReader reader)
        {
            Phase = reader.ReadByte();
            Period = reader.ReadByte();
            Clock = reader.ReadUInt16();
            AddedTime = reader.ReadUInt16();
            ScoreHome = reader.ReadByte();
            ScoreAway = reader.ReadByte();
            RestartType = reader.ReadByte();
            RestartTeam = reader.ReadByte();
            KickOffTeam = reader.ReadByte();
            PauseReason = reader.ReadByte();
            LastStopReason = reader.ReadByte();
            AttackDirectionHome = reader.ReadByte();
            AttackDirectionAway = reader.ReadByte();
            IsBallInPlay = reader.ReadBool();
        }
    }

    /// <summary>
    /// Complete authoritative state of the match at one tick. Sent by the host at SnapshotRate.
    /// A class so its 22-player array can be pooled and reused without per-snapshot allocation.
    /// Always carries all 22 footballers (about 580 bytes), comfortably inside MaxSnapshotBytes.
    /// </summary>
    public sealed class NetworkSnapshot : INetSerializable
    {
        public const int HeaderBits = 32 + 16 + 32 + 16 + 16 + 16; // Tick, Sequence, LastProcessedInputTick, HostRttMs, SnapshotRate, TickRate

        /// <summary>Simulation tick this snapshot describes.</summary>
        public uint Tick;

        /// <summary>Snapshot sequence number (increments by one per snapshot) for gap detection.</summary>
        public ushort Sequence;

        /// <summary>Highest input tick from this client that the host had applied when the snapshot was built.</summary>
        public uint LastProcessedInputTick;

        /// <summary>Host's measured round-trip time to this client in milliseconds (guides the client's interpolation delay).</summary>
        public ushort HostRttMs;

        /// <summary>SnapshotRate and TickRate in effect, echoed so the client can validate its clocks.</summary>
        public ushort SnapshotRate;
        public ushort TickRate;

        public NetworkMatchState Match;
        public NetworkBallState Ball;
        public readonly NetworkPlayerState[] Players = new NetworkPlayerState[SimConstants.PlayerCount];

        public int BitLength => HeaderBits + NetworkMatchState.StateBits + NetworkBallState.StateBits + SimConstants.PlayerCount * NetworkPlayerState.StateBits;

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt32(Tick);
            writer.WriteUInt16(Sequence);
            writer.WriteUInt32(LastProcessedInputTick);
            writer.WriteUInt16(HostRttMs);
            writer.WriteUInt16(SnapshotRate);
            writer.WriteUInt16(TickRate);
            Match.Write(ref writer);
            Ball.Write(ref writer);
            for (int i = 0; i < Players.Length; i++)
            {
                Players[i].Write(ref writer);
            }
        }

        public void Read(ref NetReader reader)
        {
            Tick = reader.ReadUInt32();
            Sequence = reader.ReadUInt16();
            LastProcessedInputTick = reader.ReadUInt32();
            HostRttMs = reader.ReadUInt16();
            SnapshotRate = reader.ReadUInt16();
            TickRate = reader.ReadUInt16();
            Match.Read(ref reader);
            Ball.Read(ref reader);
            for (int i = 0; i < Players.Length; i++)
            {
                Players[i].Read(ref reader);
            }
        }
    }

    /// <summary>Reliable, ordered batch of MatchEvents from host to client. Empty batches are never sent.</summary>
    public sealed class MatchEventBatch : INetSerializable
    {
        public const int MaxEvents = 16;

        public int Count;
        public readonly MatchEvent[] Events = new MatchEvent[MaxEvents];

        public const int EventBits = 16 + 32 + 16 + 8 + 8 + 8 + 16 * 3 + 16 + 16;

        public int BitLength => 8 + Count * EventBits;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte((byte)Count);
            for (int i = 0; i < Count; i++)
            {
                WriteEvent(ref writer, ref Events[i]);
            }
        }

        public void Read(ref NetReader reader)
        {
            Count = reader.ReadByte();
            if (Count > MaxEvents)
            {
                throw new NetSerializationException("MatchEventBatch count " + Count + " exceeds " + MaxEvents);
            }

            for (int i = 0; i < Count; i++)
            {
                ReadEvent(ref reader, ref Events[i]);
            }
        }

        public static void WriteEvent(ref NetWriter writer, ref MatchEvent evt)
        {
            writer.WriteUInt16((ushort)evt.Id);
            writer.WriteUInt32(evt.Tick);
            writer.WriteUInt16(evt.Sequence);
            writer.WriteByte(evt.Team.Value);
            writer.WriteByte(evt.Primary.Value);
            writer.WriteByte(evt.Secondary.Value);
            writer.WriteUInt16(Quantization.EncodeUint16(evt.Position.x, Quantization.PositionXMin, Quantization.PositionXMax));
            writer.WriteUInt16(Quantization.EncodeUint16(evt.Position.y, Quantization.PositionYMin, Quantization.PositionYMax));
            writer.WriteUInt16(Quantization.EncodeUint16(evt.Position.z, Quantization.PositionZMin, Quantization.PositionZMax));
            writer.WriteUInt16(unchecked((ushort)Quantization.EncodeInt16(evt.Value, -1000f, 1000f)));
            writer.WriteUInt16(evt.Detail);
        }

        public static void ReadEvent(ref NetReader reader, ref MatchEvent evt)
        {
            evt.Id = (MatchEventId)reader.ReadUInt16();
            evt.Tick = reader.ReadUInt32();
            evt.Sequence = reader.ReadUInt16();
            evt.Team = new TeamId(reader.ReadByte());
            evt.Primary = new PlayerId(reader.ReadByte());
            evt.Secondary = new PlayerId(reader.ReadByte());
            ushort x = reader.ReadUInt16();
            ushort y = reader.ReadUInt16();
            ushort z = reader.ReadUInt16();
            evt.Position = Quantization.DecodePosition(x, y, z);
            evt.Value = Quantization.DecodeInt16(unchecked((short)reader.ReadUInt16()), -1000f, 1000f);
            evt.Detail = reader.ReadUInt16();
        }
    }

    public enum ControllerCommandType : byte
    {
        None = 0,
        SwitchToPlayer = 1,
        SwitchToNearestToBall = 2,
        SwitchToNext = 3,
        SetTactics = 4,
        RequestSubstitution = 5,
    }

    /// <summary>Client -> host request that changes which footballer it controls or its team's tactics.</summary>
    public struct ControllerCommand : INetSerializable
    {
        public ControllerCommandType Type;
        public uint ClientTick;
        public PlayerId TargetPlayer;
        public byte TacticValue;
        public ushort TacticField;

        public int BitLength => 8 + 32 + 8 + 8 + 16;

        public void Write(ref NetWriter writer)
        {
            writer.WriteByte((byte)Type);
            writer.WriteUInt32(ClientTick);
            writer.WriteByte(TargetPlayer.Value);
            writer.WriteByte(TacticValue);
            writer.WriteUInt16(TacticField);
        }

        public void Read(ref NetReader reader)
        {
            Type = (ControllerCommandType)reader.ReadByte();
            ClientTick = reader.ReadUInt32();
            TargetPlayer = new PlayerId(reader.ReadByte());
            TacticValue = reader.ReadByte();
            TacticField = reader.ReadUInt16();
        }
    }

    public struct PingPayload : INetSerializable
    {
        /// <summary>Client's local send time in ms; echoed unchanged in Pong.</summary>
        public uint SendTimeMs;

        /// <summary>Sequence for pairing request and reply.</summary>
        public ushort Sequence;

        public int BitLength => 32 + 16;

        public void Write(ref NetWriter writer)
        {
            writer.WriteUInt32(SendTimeMs);
            writer.WriteUInt16(Sequence);
        }

        public void Read(ref NetReader reader)
        {
            SendTimeMs = reader.ReadUInt32();
            Sequence = reader.ReadUInt16();
        }
    }
}
