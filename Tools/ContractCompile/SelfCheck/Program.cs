// Contract self-check: exercises every wire format and the bit writer/reader outside Unity.
// Exit code 0 = all checks passed. Any failure throws and prints the failing check.

using System;
using System.Collections.Generic;
using Unity.Mathematics;
using HighGraphicFootball.Contracts;
using HighGraphicFootball.Contracts.Serialization;

internal static class Program
{
    private static int _passed;

    private static void Check(bool condition, string name, string detail = "")
    {
        if (!condition)
        {
            throw new Exception("FAILED: " + name + (detail.Length > 0 ? " (" + detail + ")" : string.Empty));
        }

        _passed++;
        Console.WriteLine("  ok   " + name + (detail.Length > 0 ? "  " + detail : string.Empty));
    }

    private static int Main()
    {
        Console.WriteLine("HighGraphicFootball.Contracts self-check");
        Console.WriteLine("Runtime: " + System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription);

        Console.WriteLine("\n[1] Wire sizes against budgets");
        int snapshotBits = new NetworkSnapshot().BitLength;
        int snapshotBytes = (snapshotBits + 7) / 8;
        var batch = new InputBatch { Player = new PlayerId(3), RecordCount = SimConstants.InputRedundancy };
        int batchBytes = (batch.BitLength + 7) / 8;
        Console.WriteLine("       snapshot bits=" + snapshotBits + " bytes=" + snapshotBytes +
                          "  (players=" + SimConstants.PlayerCount * NetworkPlayerState.StateBits / 8 +
                          "B ball=" + NetworkBallState.StateBits / 8 +
                          "B match=" + (NetworkMatchState.StateBits + 7) / 8 +
                          "B header=" + NetworkSnapshot.HeaderBits / 8 + "B)");
        Console.WriteLine("       input batch bytes=" + batchBytes + "  player input bytes=" + InputRecord.InputBits / 8);
        Check(snapshotBytes <= SimConstants.MaxSnapshotBytes, "snapshot within MaxSnapshotBytes", snapshotBytes + " <= " + SimConstants.MaxSnapshotBytes);
        Check(batchBytes <= SimConstants.MaxInputBatchBytes, "input batch within MaxInputBatchBytes", batchBytes + " <= " + SimConstants.MaxInputBatchBytes);
        Check(NetworkPlayerState.StateBits % 8 == 0, "NetworkPlayerState is byte aligned", NetworkPlayerState.StateBits / 8 + " bytes");
        Check(NetworkBallState.StateBits % 8 == 0, "NetworkBallState is byte aligned", NetworkBallState.StateBits / 8 + " bytes");

        Console.WriteLine("\n[2] Bit writer / reader round trip (seeded, 20,000 values)");
        var rng = new System.Random(1234);
        var buffer = new byte[64 * 1024]; // capacity reference only
        var writer = new NetWriter(buffer.Length);
        var expected = new List<uint>();
        var widths = new List<int>();
        for (int i = 0; i < 20000; i++)
        {
            int bits = rng.Next(1, 33);
            uint mask = bits == 32 ? uint.MaxValue : (1u << bits) - 1u;
            uint value = (uint)rng.NextInt64(0, 1L << 32) & mask;
            writer.WriteBits(value, bits);
            expected.Add(value);
            widths.Add(bits);
        }

        var reader = new NetReader();
        reader.Reset(writer.Buffer, 0, writer.ByteCount);
        bool allEqual = true;
        for (int i = 0; i < expected.Count; i++)
        {
            uint got = reader.ReadBits(widths[i]);
            if (got != expected[i])
            {
                Console.WriteLine("       first mismatch at value " + i + ": width=" + widths[i] + " expected=0x" + expected[i].ToString("X8") + " got=0x" + got.ToString("X8") + " readerBitPos=" + reader.BitPosition);
                allEqual = false;
                break;
            }
        }

        Check(allEqual, "all bit values round trip");
        Check(reader.BitPosition == writer.BitPosition && reader.BitsRemaining < 8, "reader consumed exactly what was written (only byte padding remains)", reader.BitsRemaining + " padding bits");

        Console.WriteLine("\n[3] PlayerInput round trip and size");
        var input = new PlayerInput
        {
            MoveX = 100,
            MoveY = -127,
            Held = InputButtons.Sprint | InputButtons.Pressure,
            Pressed = InputButtons.Shoot,
            AimYaw = 200,
            AimPower = 180,
            Charge = 64,
        };
        var w2 = new NetWriter(64);
        InputRecord.WriteInput(ref w2, input);
        var r2 = new NetReader();
        r2.Reset(w2.Buffer, 0, w2.ByteCount);
        PlayerInput input2 = InputRecord.ReadInput(ref r2);
        Check(input2.MoveX == input.MoveX && input2.MoveY == input.MoveY && input2.Held == input.Held &&
              input2.Pressed == input.Pressed && input2.AimYaw == input.AimYaw && input2.AimPower == input.AimPower &&
              input2.Charge == input.Charge, "PlayerInput fields survive serialisation");
        Check(w2.ByteCount == 10, "PlayerInput is exactly 10 bytes", w2.ByteCount + " bytes");

        Console.WriteLine("\n[4] PlayerState quantisation round trip");
        var state = new PlayerState
        {
            Id = new PlayerId(7),
            Position = new float3(12.34f, 0.9f, -48.21f),
            Velocity = new float3(-3.1f, 0.2f, 6.7f),
            FacingYaw = 2.4f,
            Action = PlayerActionState.PrepareShot,
            ActionId = 512,
            ActionProgress = 0.75f,
            ActionTimeRemaining = 0.3f,
            Locomotion = PlayerLocomotionState.Run,
            ControlMode = PlayerControlMode.Human,
            Flags = PlayerStateFlags.IsOnPitch | PlayerStateFlags.IsSelected | PlayerStateFlags.IsBallCarrier,
            Stamina = 0.62f,
            Speed = 7.4f,
            MoveDirectionRelative = -1.2f,
        };
        NetworkPlayerState wire = NetworkPlayerState.FromPlayerState(state);
        var w4 = new NetWriter(64);
        wire.Write(ref w4);
        var r4 = new NetReader();
        r4.Reset(w4.Buffer, 0, w4.ByteCount);
        NetworkPlayerState wire2 = default;
        wire2.Read(ref r4);
        PlayerState decoded = wire2.ToPlayerState(state.Id);
        float posError = math.distance(decoded.Position, state.Position);
        float velError = math.distance(decoded.Velocity, state.Velocity);
        float yawDelta = decoded.FacingYaw - state.FacingYaw;
        float yawError = math.abs(math.atan2(math.sin(yawDelta), math.cos(yawDelta)));
        Check(w4.ByteCount == NetworkPlayerState.StateBits / 8, "NetworkPlayerState serialises to its declared size", w4.ByteCount + " bytes");
        Check(posError < 0.01f, "position error < 1 cm", posError * 1000f + " mm");
        Check(velError < 0.05f, "velocity error < 0.05 m/s", velError.ToString("F4") + " m/s");
        Check(yawError < 0.02f, "facing error < 0.02 rad", yawError.ToString("F4") + " rad");
        Check(decoded.Action == state.Action && decoded.ActionId == state.ActionId && decoded.Flags == state.Flags &&
              decoded.Locomotion == state.Locomotion && decoded.ControlMode == state.ControlMode, "enums and flags survive");
        Check(math.abs(decoded.Stamina - state.Stamina) < 0.003f, "stamina error < 0.3%");

        Console.WriteLine("\n[5] BallState quantisation round trip");
        var ball = new BallState
        {
            Position = new float3(0f, 0.11f, 52.3f),
            Velocity = new float3(0.5f, 8.1f, -31f),
            Spin = new float3(12f, -5f, 95f),
            Possession = BallPossessionState.Loose,
            Owner = PlayerId.Invalid,
            LastTouchPlayerId = new PlayerId(11),
            LastTouchTeamId = new TeamId(TeamSide.Away),
            LastKickType = KickType.Shot,
            LastTouchTick = 1234,
        };
        NetworkBallState ballWire = NetworkBallState.FromBallState(ball);
        var w5 = new NetWriter(64);
        ballWire.Write(ref w5);
        var r5 = new NetReader();
        r5.Reset(w5.Buffer, 0, w5.ByteCount);
        NetworkBallState ballWire2 = default;
        ballWire2.Read(ref r5);
        BallState ball2 = ballWire2.ToBallState();
        Check(w5.ByteCount == NetworkBallState.StateBits / 8, "NetworkBallState serialises to its declared size", w5.ByteCount + " bytes");
        Check(math.distance(ball2.Position, ball.Position) < 0.01f, "ball position error < 1 cm");
        Check(math.distance(ball2.Velocity, ball.Velocity) < 0.05f, "ball velocity error < 0.05 m/s");
        Check(math.distance(ball2.Spin, ball.Spin) < 0.5f, "ball spin error < 0.5 rad/s");
        Check(ball2.LastTouchPlayerId == ball.LastTouchPlayerId && ball2.LastKickType == ball.LastKickType && ball2.Owner == PlayerId.Invalid, "ball ids survive");

        Console.WriteLine("\n[6] Full NetworkSnapshot round trip");
        var snapshot = new NetworkSnapshot
        {
            Tick = 98765u,
            Sequence = 4321,
            LastProcessedInputTick = 98740u,
            HostRttMs = 37,
            SnapshotRate = SimConstants.DefaultSnapshotRate,
            TickRate = SimConstants.TickRate,
            Match = new NetworkMatchState
            {
                Phase = (byte)MatchPhase.InPlay,
                Period = (byte)MatchPeriod.SecondHalf,
                Clock = Quantization.EncodeClock(123.4f),
                ScoreHome = 1,
                ScoreAway = 2,
                AttackDirectionHome = 255,
                AttackDirectionAway = 1,
                IsBallInPlay = true,
            },
            Ball = NetworkBallState.FromBallState(ball),
        };
        for (int i = 0; i < SimConstants.PlayerCount; i++)
        {
            state.Id = new PlayerId((byte)i);
            state.Position = new float3(i * 2f - 20f, 0f, i * 3f - 30f);
            snapshot.Players[i] = NetworkPlayerState.FromPlayerState(state);
        }

        var w6 = new NetWriter(SimConstants.MaxSnapshotBytes);
        snapshot.Write(ref w6);
        var r6 = new NetReader();
        r6.Reset(w6.Buffer, 0, w6.ByteCount);
        var snapshot2 = new NetworkSnapshot();
        snapshot2.Read(ref r6);
        Check(snapshot2.Tick == snapshot.Tick && snapshot2.Sequence == snapshot.Sequence && snapshot2.HostRttMs == snapshot.HostRttMs, "snapshot header survives");
        Check(snapshot2.Match.ScoreHome == 1 && snapshot2.Match.ScoreAway == 2 && snapshot2.Match.IsBallInPlay, "match state survives");
        Check(math.abs(Quantization.DecodeClock(snapshot2.Match.Clock) - 123.4f) < 0.1f, "clock error < 0.1 s");
        bool playersOk = true;
        for (int i = 0; i < SimConstants.PlayerCount; i++)
        {
            if (math.distance(snapshot2.Players[i].ToPlayerState(new PlayerId((byte)i)).Position, snapshot.Players[i].ToPlayerState(new PlayerId((byte)i)).Position) > 0.0001f)
            {
                playersOk = false;
            }
        }

        Check(playersOk, "all 22 player states survive");
        Check(r6.BitsRemaining < 8, "snapshot consumed exactly (only byte padding remains)", r6.BitsRemaining + " padding bits");
        Check(w6.ByteCount == snapshotBytes, "written size equals BitLength", w6.ByteCount + " bytes");

        Console.WriteLine("\n[7] Overrun protection");
        bool threw = false;
        try
        {
            var small = new NetWriter(4);
            small.WriteUInt64(1);
        }
        catch (NetSerializationException)
        {
            threw = true;
        }

        Check(threw, "writer throws on overflow instead of silently truncating");
        threw = false;
        try
        {
            var r7 = new NetReader();
            r7.Reset(new byte[] { 1, 2, 3 }, 0, 3);
            r7.ReadUInt32();
        }
        catch (NetSerializationException)
        {
            threw = true;
        }

        Check(threw, "reader throws on overrun");

        Console.WriteLine("\n[8] MatchEvent batch round trip");
        var events = new MatchEventBatch { Count = 2 };
        events.Events[0] = MatchEvent.Create(MatchEventId.GoalScored, 1000, 55);
        events.Events[0].Team = new TeamId(TeamSide.Home);
        events.Events[0].Primary = new PlayerId(9);
        events.Events[0].Secondary = new PlayerId(4);
        events.Events[0].Position = new float3(0f, 1f, 52f);
        events.Events[0].Value = 28.5f;
        events.Events[1] = MatchEvent.Create(MatchEventId.YellowCard, 1010, 56);
        events.Events[1].Primary = new PlayerId(15);
        events.Events[1].Detail = 1;
        var w8 = new NetWriter(128);
        events.Write(ref w8);
        var r8 = new NetReader();
        r8.Reset(w8.Buffer, 0, w8.ByteCount);
        var events2 = new MatchEventBatch();
        events2.Read(ref r8);
        Check(events2.Count == 2 && events2.Events[0].Id == MatchEventId.GoalScored && events2.Events[0].Secondary == new PlayerId(4) &&
              math.abs(events2.Events[0].Value - 28.5f) < 0.05f && events2.Events[1].Detail == 1, "events survive", w8.ByteCount + " bytes");

        Console.WriteLine("\n[9] Identifier invariants");
        bool homeOk = new PlayerId(0).TeamIndex == 0 && new PlayerId(10).TeamIndex == 10 && new PlayerId(11).TeamIndex == 0 && new PlayerId(21).TeamIndex == 10;
        Check(homeOk, "PlayerId 0..10 home, 11..21 away");
        Check(new TeamId(TeamSide.Home).Opponent == new TeamId(TeamSide.Away), "TeamId.Opponent");
        threw = false;
        try
        {
            var bad = new PlayerId(22);
        }
        catch (ArgumentOutOfRangeException)
        {
            threw = true;
        }

        Check(threw, "PlayerId rejects 22");

        Console.WriteLine("\n[10] Match clock");
        var matchState = new MatchState { ClockSeconds = 300f };
        float minutes = matchState.DisplayMinutes(MatchRules.Friendly);
        Check(math.abs(minutes - 45f) < 0.01f, "300 s real time displays 45:00 at default clock scale", minutes.ToString("F2") + " min");

        Console.WriteLine("\n[11] Quantisation resolution");
        Console.WriteLine("       X: " + (Quantization.PositionXMax - Quantization.PositionXMin) / 65535f * 1000f + " mm   " +
                          "Y: " + (Quantization.PositionYMax - Quantization.PositionYMin) / 65535f * 1000f + " mm   " +
                          "Z: " + (Quantization.PositionZMax - Quantization.PositionZMin) / 65535f * 1000f + " mm");
        Console.WriteLine("       velocity: " + (Quantization.VelocityMax - Quantization.VelocityMin) / 65535f * 1000f + " mm/s   " +
                          "yaw: " + 360f / 65535f + " deg");

        Console.WriteLine("\nALL " + _passed + " CHECKS PASSED");
        return 0;
    }
}
