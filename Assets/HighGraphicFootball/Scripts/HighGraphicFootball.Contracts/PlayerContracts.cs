// HighGraphicFootball.Contracts - Footballer (player) data contracts.
// NORMATIVE SOURCE. Pure C# (Unity.Mathematics only), no UnityEngine.

using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// Static identity of a footballer for one match. Written once at match start, never during play.
    /// Owned by: Core Match Engine (Layer 2) at match construction; consumed read-only by every layer.
    /// </summary>
    public struct PlayerIdentity
    {
        public PlayerId Id;
        public TeamId Team;
        public PlayerDefinitionId Definition;
        public PlayerRole Role;

        /// <summary>Index into the team's FormationData (0..10). Slot 0 is conventionally the goalkeeper.</summary>
        public byte FormationSlot;

        public byte KitNumber;

        /// <summary>Standing height in metres (affects collider, reach and animation scaling).</summary>
        public float Height;
    }

    /// <summary>
    /// Authoritative dynamic state of one footballer. Written only by the host simulation
    /// (or by the client's prediction of its own controlled footballer). Read by everyone else.
    /// Positions are in world metres, Y-up. Facing yaw is radians: 0 = +Z, +PI/2 = +X.
    /// </summary>
    public struct PlayerState
    {
        public PlayerId Id;
        public float3 Position;
        public float3 Velocity;

        /// <summary>Body facing in radians (0 = +Z, +PI/2 = +X).</summary>
        public float FacingYaw;

        public PlayerActionState Action;

        /// <summary>Identifies the specific action variant (skill move id, pass/shot type, celebration id). 0 = none.</summary>
        public ushort ActionId;

        /// <summary>Normalised progress of the current action, 0..1.</summary>
        public float ActionProgress;

        /// <summary>Seconds remaining in the current action, 0 when idle.</summary>
        public float ActionTimeRemaining;

        public PlayerLocomotionState Locomotion;
        public PlayerControlMode ControlMode;
        public PlayerStateFlags Flags;

        /// <summary>0..1. Depletes with sprinting, recovers when jogging or idle.</summary>
        public float Stamina;

        /// <summary>Planar speed in m/s, cached from Velocity for animation and AI.</summary>
        public float Speed;

        /// <summary>Angle of planar velocity relative to facing, radians in (-PI, PI]. 0 = straight ahead.</summary>
        public float MoveDirectionRelative;
    }

    /// <summary>
    /// One tick of control for one footballer. This is the ONLY control contract: humans and AI
    /// both produce it and the simulation consumes only it. 10 bytes. Sent over the network.
    /// MoveX / MoveY are WORLD-SPACE pitch axes (X = across pitch, Z = along pitch, range -1..1 quantised to sbyte).
    /// Camera-relative conversion is the responsibility of HighGraphicFootball.Controls and happens BEFORE this struct is built.
    /// </summary>
    public struct PlayerInput
    {
        public const byte AimUnsetValue = 255;

        /// <summary>World X component of desired movement direction, -127..127.</summary>
        public sbyte MoveX;

        /// <summary>World Z component of desired movement direction, -127..127.</summary>
        public sbyte MoveY;

        /// <summary>Buttons held during this tick.</summary>
        public InputButtons Held;

        /// <summary>Buttons pressed on this tick (rising edge). Latched so a press between ticks is never lost.</summary>
        public InputButtons Pressed;

        /// <summary>Aim direction yaw, 0..254 mapped to [0, 2*PI). 255 = no explicit aim (use movement / auto-aim).</summary>
        public byte AimYaw;

        /// <summary>Explicit power for aim-based actions, 0..255.</summary>
        public byte AimPower;

        /// <summary>Current hold-to-charge level (0..255) for the charging action.</summary>
        public byte Charge;

        /// <summary>Reserved. Must be 0.</summary>
        public byte Reserved;

        public static PlayerInput Empty => new PlayerInput
        {
            MoveX = 0,
            MoveY = 0,
            Held = InputButtons.None,
            Pressed = InputButtons.None,
            AimYaw = AimUnsetValue,
            AimPower = 0,
            Charge = 0,
            Reserved = 0,
        };

        public bool HasExplicitAim => AimYaw != AimUnsetValue;

        public float2 MoveVector => new float2(MoveX / 127f, MoveY / 127f);
    }

    /// <summary>
    /// Animation-driving state derived from PlayerState each tick by the pure AnimationStateBuilder
    /// (HighGraphicFootball.Simulation). Views (Layer 4) consume it and never re-derive locomotion themselves.
    /// </summary>
    public struct PlayerAnimationState
    {
        public PlayerLocomotionState Locomotion;
        public PlayerActionState Action;
        public ushort ActionId;

        /// <summary>Normalised phase of the action clip, 0..1.</summary>
        public float ActionPhase;

        /// <summary>Planar speed in m/s.</summary>
        public float Speed;

        /// <summary>Velocity direction relative to body facing, radians (-PI, PI].</summary>
        public float MoveDirectionRelative;

        /// <summary>Yaw change rate of the body, radians per second. Drives turn animations.</summary>
        public float TurnRate;

        /// <summary>Lateral component of movement relative to facing, -1..1 (negative = left).</summary>
        public float Strafe;

        /// <summary>Normalised stamina 0..1, used for tired posture blending.</summary>
        public float Stamina;

        public PlayerStateFlags Flags;
    }
}
