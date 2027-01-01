// HighGraphicFootball.Contracts - Cross-layer interfaces.
// NORMATIVE SOURCE. Pure C#, no UnityEngine. Each interface is implemented by exactly one assembly
// (see the owner comment) and consumed through this contract only. Adding members is a contract change.

using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// Read-only view of the match as presented for rendering, audio, UI and AI. On the host it wraps
    /// the authoritative world; on a client it wraps the predicted/interpolated presentation world.
    /// Views never know which one they are talking to. Structs are returned by value: cheap and safe.
    /// Owner: HighGraphicFootball.Simulation (host), HighGraphicFootball.Networking (client).
    /// </summary>
    public interface IPresentationWorld
    {
        /// <summary>True when this device's simulation is authoritative (host or single player).</summary>
        bool IsAuthoritative { get; }

        /// <summary>Simulation tick of the most recently presented state.</summary>
        uint Tick { get; }

        /// <summary>0..1 interpolation factor between the previous and current presented ticks.</summary>
        float InterpolationAlpha { get; }

        void GetPlayer(PlayerId id, out PlayerState state);

        /// <summary>Number of footballers (always SimConstants.PlayerCount for 11v11).</summary>
        int PlayerCount { get; }

        BallState Ball { get; }
        MatchState Match { get; }

        void GetTeam(TeamId team, out TeamState state);

        /// <summary>Footballer a human controller has selected (Invalid if none).</summary>
        PlayerId GetSelectedPlayer(ControllerId controller);

        /// <summary>Controller currently responsible for a footballer (AI when none).</summary>
        ControllerId GetController(PlayerId player);

        MatchConfiguration Configuration { get; }
    }

    /// <summary>
    /// Supplies PlayerInput for the footballers controlled by one controller. Humans implement it via
    /// HighGraphicFootball.Controls (Layer 6); the tactical AI implements it via HighGraphicFootball.FootballAI (Layer 7).
    /// The simulation calls SampleInput once per tick per controller and never asks who is behind it.
    /// Owner: Controls (human) / FootballAI (AI). Consumer: Simulation.
    /// </summary>
    public interface IInputSource
    {
        ControllerId Controller { get; }

        /// <summary>Footballer this source is currently controlling. Invalid when the source has no footballer.</summary>
        PlayerId SelectedPlayer { get; }

        void SampleInput(uint tick, in IPresentationWorld world, out PlayerInput input);
    }

    /// <summary>
    /// Ball physics step. Implemented by HighGraphicFootball.BallPhysics (Layer 5), called by the simulation core
    /// BallSubstepsPerTick times per tick. Pure: identical (state, input, environment, dt) yields identical results
    /// on the same platform, which is what allows client prediction to re-run it.
    /// </summary>
    public interface IBallPhysics
    {
        /// <summary>Applies a kick / freeze / teleport stimulus. No-op for BallInputType.None.</summary>
        void ApplyInput(ref BallState ball, in BallInput input);

        /// <summary>Advances the ball by dt seconds, resolving collisions with the ground, goal frame and footballers.</summary>
        void Step(ref BallState ball, in BallEnvironment environment, IBallCollisionWorld world, float dt);

        /// <summary>True when the ball centre is inside the goal mouth behind the goal line (between posts, under the bar).</summary>
        bool IsGoal(in BallState ball, in GoalGeometry goal);
    }

    /// <summary>
    /// Collision geometry the simulation exposes to ball physics for one step. Owner: Simulation.
    /// Implementations must return data for the current step only and must not allocate.
    /// </summary>
    public interface IBallCollisionWorld
    {
        int ColliderCount { get; }

        void GetCollider(int index, out BallCollider collider);

        void GetGoal(TeamId defendingTeam, out GoalGeometry goal);

        /// <summary>True when the ball should be treated as out of play or dead (rules layer decision).</summary>
        bool IsBallDead { get; }
    }

    /// <summary>What a footballer's AI decided to do. Converted into PlayerInput by the AI's own steering layer.</summary>
    public enum AiAction : byte
    {
        HoldPosition = 0,
        MoveTo = 1,
        ChaseBall = 2,
        PressCarrier = 3,
        MarkPlayer = 4,
        SupportCarrier = 5,
        ReturnToFormationPosition = 6,
        AttemptPass = 7,
        AttemptShot = 8,
        AttemptTackle = 9,
        GoalkeeperPositioning = 10,
        GoalkeeperDistribute = 11,
        TakeSetPiece = 12,
        None = 255,
    }

    public struct AiDecision
    {
        public AiAction Action;
        public float3 TargetPosition;
        public PlayerId TargetPlayer;

        /// <summary>0..1. How urgently to move (sprint threshold).</summary>
        public float Urgency;

        /// <summary>Intended kick type for AttemptPass / AttemptShot.</summary>
        public KickType KickType;
    }

    /// <summary>
    /// Team-level tactical brain. Implemented by HighGraphicFootball.FootballAI (Layer 7). The simulation asks for
    /// decisions at AiDecisionRate per player (staggered) and for formation positions at TacticsRate.
    /// The brain may read the whole world but may write nothing; its only output is AiDecision.
    /// </summary>
    public interface IAiBrain
    {
        TeamId Team { get; }

        void Initialize(TeamId team, in TacticalInstructions tactics, in FormationData formation, AiDifficulty difficulty);

        /// <summary>World-space position a footballer should hold when not involved in play.</summary>
        void GetFormationPosition(PlayerId player, in IPresentationWorld world, out float3 position);

        void Decide(PlayerId player, uint tick, in IPresentationWorld world, out AiDecision decision);
    }

    /// <summary>
    /// Quality tier reported by the platform layer (Layer 11) and consumed by graphics (Layer 3),
    /// animation (Layer 4) and the simulation budget (Layer 2). Tiers never change gameplay rules.
    /// </summary>
    public enum DeviceTier : byte
    {
        Unknown = 0,

        /// <summary>Target 30 FPS, reduced crowd, no soft shadows beyond the player bubble.</summary>
        Low = 1,

        /// <summary>Target 30-60 FPS, standard preset.</summary>
        Medium = 2,

        /// <summary>Target 60 FPS, high preset.</summary>
        High = 3,
    }

    /// <summary>
    /// Read-only device status for adaptive quality. Owner: HighGraphicFootball.Platform. Consumers: Graphics, Game.
    /// </summary>
    public interface IDeviceStatus
    {
        DeviceTier Tier { get; }

        /// <summary>Thermal status as reported by the OS (0 = nominal, 1 = light, 2 = moderate, 3 = severe, 4 = critical, 255 = unknown).</summary>
        byte ThermalStatus { get; }

        /// <summary>Smoothed frame time of the last second in milliseconds.</summary>
        float AverageFrameMs { get; }

        /// <summary>Current render scale multiplier, 0.5..1.0.</summary>
        float RenderScale { get; }
    }
}

namespace HighGraphicFootball.Contracts
{
    /// <summary>State of the device hotspot used for local multiplayer.</summary>
    public enum HotspotState : byte
    {
        /// <summary>The device or OS version cannot start a hotspot from the app; manual tethering only.</summary>
        Unsupported = 0,

        Idle = 1,
        Starting = 2,
        Active = 3,
        Stopping = 4,
        Failed = 5,
    }

    /// <summary>Device-provided connection details. Strings are allowed here because they are platform text, never simulation or wire data.</summary>
    public struct HotspotInfo
    {
        public string Ssid;
        public string Password;

        /// <summary>IPv4 address the host expects clients to connect to. May be empty until detected.</summary>
        public string LocalIPv4;

        /// <summary>Platform error code when State is Failed; 0 otherwise.</summary>
        public byte ErrorCode;
    }

    /// <summary>
    /// Controls the local Wi-Fi hotspot. Owner: HighGraphicFootball.Platform (Layer 11). Consumer: HighGraphicFootball.Networking (Layer 8)
    /// through GameServices. Networking never talks to Android APIs directly, so the dependency stays Platform → Networking-free.
    /// </summary>
    public interface IHotspotController
    {
        bool IsSupported { get; }

        HotspotState State { get; }

        HotspotInfo Current { get; }

        /// <summary>Requests an app-managed local-only hotspot. Terminal states: Active or Failed.</summary>
        void StartAutomatic();

        void Stop();

        /// <summary>Opens the system tethering settings so the user can enable the manual hotspot path.</summary>
        void OpenSystemTetheringSettings();
    }
}
