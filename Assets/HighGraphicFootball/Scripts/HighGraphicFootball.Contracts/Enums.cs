// HighGraphicFootball.Contracts - Enumerations.
// NORMATIVE SOURCE. Every enum value here is part of the wire protocol or the
// simulation contract. Append new values at the end; never renumber.

namespace HighGraphicFootball.Contracts
{
    /// <summary>High-level match phase owned by the host's rules system.</summary>
    public enum MatchPhase : byte
    {
        None = 0,

        /// <summary>Teams lined up, clock not running. Awaiting kick-off.</summary>
        PreMatch = 1,

        /// <summary>Players moving into kick-off positions.</summary>
        KickOffSetup = 2,

        /// <summary>Ball placed at centre, waiting for the kick.</summary>
        KickOff = 3,

        /// <summary>Ball in play and clock running.</summary>
        InPlay = 4,

        /// <summary>Ball out of play or foul/offside whistled; players moving to restart positions.</summary>
        RestartSetup = 5,

        /// <summary>Set piece ready; waiting for the taker (human or AI delay).</summary>
        RestartReady = 6,

        /// <summary>Goal scored; celebration in progress.</summary>
        GoalCelebration = 7,

        /// <summary>Half-time interval.</summary>
        HalfTime = 8,

        /// <summary>Full-time interval (including extra-time break).</summary>
        FullTime = 9,

        /// <summary>Penalty shootout.</summary>
        PenaltyShootout = 10,

        /// <summary>Match paused (user pause or agreed reconnect pause). Clock stopped.</summary>
        Paused = 11,

        /// <summary>Match ended without a result (abandoned).</summary>
        Abandoned = 12,
    }

    /// <summary>Kind of restart. Valid while MatchPhase is RestartSetup or RestartReady.</summary>
    public enum RestartType : byte
    {
        None = 0,
        KickOff = 1,
        ThrowIn = 2,
        GoalKick = 3,
        Corner = 4,
        FreeKick = 5,
        Penalty = 6,
        DroppedBall = 7,
    }

    /// <summary>Why play stopped. Used by rules tests, presentation and statistics.</summary>
    public enum StopReason : byte
    {
        None = 0,
        Goal = 1,
        BallOverTouchline = 2,
        BallOverGoalLineAttacker = 3,
        BallOverGoalLineDefender = 4,
        Foul = 5,
        Offside = 6,
        HalfTime = 7,
        FullTime = 8,
        UserPause = 9,
        ReconnectPause = 10,
        PeriodEnd = 11,
    }

    public enum MatchPeriod : byte
    {
        None = 0,
        FirstHalf = 1,
        SecondHalf = 2,
        ExtraTimeFirstHalf = 3,
        ExtraTimeSecondHalf = 4,
        PenaltyShootout = 5,
    }

    public enum MatchPauseReason : byte
    {
        None = 0,

        /// <summary>Paused by a human. In a networked match both humans must agree.</summary>
        User = 1,

        /// <summary>Paused by host rules while a human reconnects (friendly matches only).</summary>
        Reconnect = 2,
    }

    /// <summary>Who is issuing inputs for a footballer.</summary>
    public enum PlayerControlMode : byte
    {
        /// <summary>Tactical AI controls this footballer.</summary>
        Ai = 0,

        /// <summary>A human controller selects and controls this footballer.</summary>
        Human = 1,

        /// <summary>The controlling human disconnected; the slot is reserved and AI is covering.</summary>
        Disconnected = 2,

        /// <summary>Footballer is not on the pitch (sent off or substituted out).</summary>
        Unavailable = 3,
    }

    /// <summary>Discrete action a footballer is performing. Drives both simulation and animation selection.</summary>
    public enum PlayerActionState : byte
    {
        /// <summary>Free locomotion (includes dribbling with the ball at feet).</summary>
        None = 0,

        PreparePass = 1,
        PassFollowThrough = 2,
        PrepareShot = 3,
        ShotFollowThrough = 4,
        Header = 5,
        StandingTackle = 6,
        SlidingTackle = 7,
        SlideRecover = 8,

        /// <summary>Knocked off balance by a tackle; brief loss of control.</summary>
        Tackled = 9,
        Fallen = 10,
        GettingUp = 11,

        /// <summary>Skill move window (step-over, feint, etc.). ActionId selects the move.</summary>
        SkillMove = 12,

        /// <summary>Goalkeeper save dive.</summary>
        GoalkeeperDive = 13,

        /// <summary>Goalkeeper holding the ball (dead ball, distribution pending).</summary>
        GoalkeeperHold = 14,

        /// <summary>Goalkeeper throw, punt or kick.</summary>
        GoalkeeperDistribution = 15,

        /// <summary>Celebration clip after a goal.</summary>
        Celebrate = 16,

        /// <summary>Reaction to being fouled.</summary>
        Stunned = 17,
    }

    /// <summary>Locomotion classification for animation blend selection. Derived from velocity, never authored.</summary>
    public enum PlayerLocomotionState : byte
    {
        Idle = 0,
        Walk = 1,
        Jog = 2,
        Run = 3,
        Sprint = 4,
        StrafeLeft = 5,
        StrafeRight = 6,
        Backpedal = 7,
        Turn = 8,
        Jump = 9,
        Fall = 10,
        Slide = 11,
        Dive = 12,
    }

    /// <summary>Ball possession classification (authoritative on host).</summary>
    public enum BallPossessionState : byte
    {
        /// <summary>No footballer in control.</summary>
        Loose = 0,

        /// <summary>A footballer is dribbling / shielding the ball.</summary>
        Controlled = 1,

        /// <summary>Goalkeeper is holding it in hands.</summary>
        GoalkeeperHeld = 2,

        /// <summary>Out of play or awaiting a restart; physics frozen or constrained.</summary>
        Dead = 3,
    }

    /// <summary>Type of kick or touch that last struck the ball. Used by rules (offside, last touch), audio and animation.</summary>
    public enum KickType : byte
    {
        None = 0,
        ShortPass = 1,
        ThroughPass = 2,
        LoftedPass = 3,
        Shot = 4,
        Header = 5,
        Clearance = 6,
        DribbleTouch = 7,
        StandingTackleTouch = 8,
        SlidingTackleTouch = 9,
        GoalkeeperSave = 10,
        GoalkeeperDistribution = 11,
        ThrowIn = 12,
        GoalKick = 13,
        Corner = 14,
        FreeKick = 15,
        Penalty = 16,
        KickOff = 17,
    }

    /// <summary>Button/trigger bits for PlayerInput. Held and Pressed are both carried so tick sampling cannot drop a press.</summary>
    [System.Flags]
    public enum InputButtons : ushort
    {
        None = 0,
        Sprint = 1 << 0,
        ShortPass = 1 << 1,
        ThroughPass = 1 << 2,
        LoftedPass = 1 << 3,
        Shoot = 1 << 4,
        SkillMove = 1 << 5,
        SwitchPlayer = 1 << 6,
        StandingTackle = 1 << 7,
        SlidingTackle = 1 << 8,
        Pressure = 1 << 9,

        /// <summary>Secondary modifier (e.g., " finesse / low pass" or "call for support"), meaning defined by control scheme.</summary>
        Modifier = 1 << 10,
    }

    /// <summary>Per-footballer boolean state. Sent in NetworkPlayerState.Flags.</summary>
    [System.Flags]
    public enum PlayerStateFlags : ushort
    {
        None = 0,
        IsGoalkeeper = 1 << 0,
        IsBallCarrier = 1 << 1,
        IsHumanControlled = 1 << 2,
        IsSelected = 1 << 3,
        HasYellowCard = 1 << 4,
        IsSentOff = 1 << 5,
        IsSubstituted = 1 << 6,
        IsInOffsidePosition = 1 << 7,

        /// <summary>Footballer is physically on the pitch and simulated.</summary>
        IsOnPitch = 1 << 8,
        IsCaptain = 1 << 9,
    }

    /// <summary>Disciplinary state. Sent inside PlayerStateFlags (HasYellowCard, IsSentOff) and expanded here for logic.</summary>
    [System.Flags]
    public enum CardState : byte
    {
        None = 0,
        Yellow = 1 << 0,
        SecondYellow = 1 << 1,
        Red = 1 << 2,
    }

    /// <summary>Tactical role within a formation. Ordering groups by defensive-to-attacking lines.</summary>
    public enum PlayerRole : byte
    {
        Goalkeeper = 0,
        CentreBack = 1,
        FullBack = 2,
        WingBack = 3,
        DefensiveMidfielder = 4,
        CentralMidfielder = 5,
        AttackingMidfielder = 6,
        WideMidfielder = 7,
        Striker = 8,
    }

    public enum Mentality : byte
    {
        VeryDefensive = 0,
        Defensive = 1,
        Balanced = 2,
        Attacking = 3,
        VeryAttacking = 4,
    }

    public enum PressingIntensity : byte
    {
        Low = 0,
        Medium = 1,
        High = 2,
        Relentless = 3,
    }

    public enum BuildUpStyle : byte
    {
        Direct = 0,
        Balanced = 1,
        Possession = 2,
    }

    public enum DefensiveLine : byte
    {
        Deep = 0,
        Balanced = 1,
        High = 2,
    }

    public enum TeamWidth : byte
    {
        Narrow = 0,
        Balanced = 1,
        Wide = 2,
    }

    public enum AiDifficulty : byte
    {
        Amateur = 0,
        SemiProfessional = 1,
        Professional = 2,
        WorldClass = 3,
        Legendary = 4,
    }

    public enum WeatherCondition : byte
    {
        Clear = 0,
        Overcast = 1,
        LightRain = 2,
        HeavyRain = 3,
    }

    public enum TimeOfDay : byte
    {
        Day = 1,
        Dusk = 2,
        Night = 3,
    }

    public enum CameraMode : byte
    {
        Broadcast = 0,
        Dynamic = 1,
        Tele = 2,
        EndToEnd = 3,
        Custom = 4,
    }

    /// <summary>
    /// Discrete match events raised by the host simulation. Delivered reliably and in order.
    /// Values are wire identifiers: append at the end, never renumber.
    /// </summary>
    public enum MatchEventId : ushort
    {
        None = 0,
        MatchStarted = 1,
        PeriodStarted = 2,
        KickOffTaken = 3,
        GoalScored = 4,
        ShotTaken = 5,
        ShotSaved = 6,
        ShotOffTarget = 7,
        ShotBlocked = 8,
        PassCompleted = 9,
        PassIntercepted = 10,
        PossessionChanged = 11,
        TackleWon = 12,
        TackleLost = 13,
        FoulCommitted = 14,
        YellowCard = 15,
        RedCard = 16,
        Offside = 17,
        CornerAwarded = 18,
        GoalKickAwarded = 19,
        ThrowInAwarded = 20,
        FreeKickAwarded = 21,
        PenaltyAwarded = 22,
        RestartTaken = 23,
        HalfTime = 24,
        FullTime = 25,
        PenaltyShootoutStarted = 26,
        PauseRequested = 27,
        PauseStarted = 28,
        PauseEnded = 29,
        ControllerConnected = 30,
        ControllerDisconnected = 31,
        ControllerReconnected = 32,
        ControllerSlotExpired = 33,
        ControlledPlayerChanged = 34,
        GoalkeeperSave = 35,
        BallHitPost = 36,
        Substitution = 37,
        MatchAbandoned = 38,
    }
}
