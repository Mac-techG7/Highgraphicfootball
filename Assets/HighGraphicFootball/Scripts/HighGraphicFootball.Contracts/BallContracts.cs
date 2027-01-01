// HighGraphicFootball.Contracts - Ball data contracts.
// NORMATIVE SOURCE. Pure C# (Unity.Mathematics only), no UnityEngine.

using Unity.Mathematics;

namespace HighGraphicFootball.Contracts
{
    /// <summary>
    /// Authoritative ball state. Written only by the host's BallPhysics (Layer 5) via the simulation
    /// core, or predicted locally for the client's own controlled footballer. Units: metres, m/s, rad/s.
    /// </summary>
    public struct BallState
    {
        /// <summary>Centre of the ball. Ground contact at y = BallRadius.</summary>
        public float3 Position;
        public float3 Velocity;

        /// <summary>Angular velocity (spin) in radians per second. Drives Magnus lift and visual rotation.</summary>
        public float3 Spin;

        public BallPossessionState Possession;

        /// <summary>Footballer in control when Possession is Controlled or GoalkeeperHeld; otherwise Invalid.</summary>
        public PlayerId Owner;

        public PlayerId LastTouchPlayerId;
        public TeamId LastTouchTeamId;
        public KickType LastKickType;

        /// <summary>Simulation tick of the last touch by any footballer. Used for offside and possession statistics.</summary>
        public uint LastTouchTick;
    }

    public enum BallInputType : byte
    {
        None = 0,

        /// <summary>A footballer struck the ball: apply Velocity / Spin at ContactPoint.</summary>
        Kick = 1,

        /// <summary>Ball is out of play or frozen by rules: zero velocity and spin.</summary>
        Freeze = 2,

        /// <summary>Ball placed for a restart: teleport to Position.</summary>
        Teleport = 3,
    }

    /// <summary>
    /// Stimulus applied to the ball by the simulation before a physics step.
    /// Named BallInput in the architecture brief; it is the only way anything other than physics
    /// (gravity, drag, Magnus, collisions) may change the ball's motion.
    /// </summary>
    public struct BallInput
    {
        public BallInputType Type;
        public PlayerId SourcePlayer;
        public KickType KickType;

        /// <summary>Kick: resulting velocity (m/s). Teleport: unused.</summary>
        public float3 Velocity;

        /// <summary>Kick: resulting spin (rad/s).</summary>
        public float3 Spin;

        /// <summary>Kick: world-space contact point on the ball (for visual/audio effects). Teleport: target position.</summary>
        public float3 ContactPoint;

        public static BallInput None => new BallInput { Type = BallInputType.None };

        public static BallInput Kick(PlayerId source, KickType type, float3 velocity, float3 spin, float3 contactPoint)
        {
            return new BallInput
            {
                Type = BallInputType.Kick,
                SourcePlayer = source,
                KickType = type,
                Velocity = velocity,
                Spin = spin,
                ContactPoint = contactPoint,
            };
        }

        public static BallInput Freeze => new BallInput { Type = BallInputType.Freeze };

        public static BallInput Teleport(float3 position)
        {
            return new BallInput { Type = BallInputType.Teleport, ContactPoint = position };
        }
    }

    /// <summary>
    /// Environmental parameters for ball physics. Supplied by the simulation from MatchConfiguration
    /// (weather) and tunable data. Pure data so physics tests can pin it.
    /// </summary>
    public struct BallEnvironment
    {
        public float Gravity;
        public float AirDensity;

        /// <summary>Wind vector in m/s. Zero for indoor / calm conditions.</summary>
        public float3 Wind;

        /// <summary>Coefficient of restitution for the pitch surface, 0..1.</summary>
        public float GroundRestitution;

        /// <summary>Rolling resistance coefficient of the pitch surface.</summary>
        public float GroundRollingResistance;

        /// <summary>Surface friction coupling between spin and horizontal velocity at bounce.</summary>
        public float GroundFriction;

        public static BallEnvironment Default => new BallEnvironment
        {
            Gravity = 9.81f,
            AirDensity = 1.225f,
            Wind = float3.zero,
            GroundRestitution = 0.6f,
            GroundRollingResistance = 0.06f,
            GroundFriction = 0.4f,
        };
    }

    /// <summary>Axis-aligned collision capsule approximation of a footballer used by ball physics.</summary>
    public struct BallCollider
    {
        public PlayerId Player;

        /// <summary>Feet position on the ground plane.</summary>
        public float3 Feet;

        /// <summary>Radius in metres.</summary>
        public float Radius;

        /// <summary>Standing height in metres (capsule from Feet to Feet + up * Height).</summary>
        public float Height;

        /// <summary>Height offset of the lowest point (0 when standing, positive when sliding).</summary>
        public float MinHeight;
    }

    /// <summary>Goal frame geometry for ball collision. Posts and crossbar are cylinders.</summary>
    public struct GoalGeometry
    {
        /// <summary>Centre of the goal line on the pitch (x = 0).</summary>
        public float3 GoalLineCentre;

        /// <summary>+1 if the goal opens toward +Z, -1 toward -Z (direction from goal line into the pitch).</summary>
        public sbyte OpensToward;

        public float HalfWidth;
        public float CrossbarHeight;
        public float PostRadius;

        /// <summary>Net depth in metres behind the goal line.</summary>
        public float NetDepth;
    }
}
