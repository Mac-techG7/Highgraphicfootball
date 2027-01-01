// HighGraphicFootball.Contracts - Match events and the event bus contract.
// NORMATIVE SOURCE. Pure C#, no UnityEngine.

using System;
using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// A discrete, authoritative occurrence in the match. Raised only by the host simulation,
    /// delivered reliably and in tick order to every subsystem (audio, UI, camera, statistics,
    /// commentary) and to every client. Events never change state; they announce changes already made.
    /// </summary>
    public struct MatchEvent
    {
        public MatchEventId Id;

        /// <summary>Simulation tick at which the event occurred.</summary>
        public uint Tick;

        /// <summary>Per-stream sequence number assigned by the host. Clients use it to detect gaps.</summary>
        public ushort Sequence;

        /// <summary>Team the event concerns (Invalid if none).</summary>
        public TeamId Team;

        /// <summary>Main footballer involved (Invalid if none).</summary>
        public PlayerId Primary;

        /// <summary>Second footballer involved, e.g. the passer on a goal, the fouled player (Invalid if none).</summary>
        public PlayerId Secondary;

        /// <summary>World position where the event happened.</summary>
        public float3 Position;

        /// <summary>Event-specific scalar (shot speed, foul severity, card code, ...).</summary>
        public float Value;

        /// <summary>Event-specific integer detail (restart type, period number, controller slot, ...).</summary>
        public ushort Detail;

        public static MatchEvent Create(MatchEventId id, uint tick, ushort sequence) => new MatchEvent
        {
            Id = id,
            Tick = tick,
            Sequence = sequence,
            Team = TeamId.Invalid,
            Primary = PlayerId.Invalid,
            Secondary = PlayerId.Invalid,
            Position = float3.zero,
            Value = 0f,
            Detail = 0,
        };
    }

    /// <summary>Consumes match events. Implementations must be cheap and must never modify simulation state.</summary>
    public interface IMatchEventHandler
    {
        void OnMatchEvent(in MatchEvent evt);
    }

    /// <summary>
    /// Publish/subscribe channel for MatchEvents. The host publishes; the networking layer relays to
    /// clients, where the same bus raises them again locally. Views subscribe, never poll.
    /// </summary>
    public interface IMatchEventBus
    {
        /// <summary>Host or client-relay use only.</summary>
        void Publish(in MatchEvent evt);

        void Subscribe(IMatchEventHandler handler);

        void Unsubscribe(IMatchEventHandler handler);

        /// <summary>Most recent sequence number raised on this device (0 = none).</summary>
        ushort LastSequence { get; }
    }
}
