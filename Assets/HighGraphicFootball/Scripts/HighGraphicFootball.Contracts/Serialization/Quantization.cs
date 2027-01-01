// HighGraphicFootball.Contracts - Quantisation helpers shared by all wire and replay formats.
// NORMATIVE SOURCE. Pure C#, no UnityEngine. Changing a range changes the wire format: follow the
// contract change protocol and bump ProtocolVersion.

using System;
using Unity.Mathematics;

namespace HighGraphicFootball.Contracts.Serialization
{
    public static class Quantization
    {
        /// <summary>Ranges were chosen so that every value the simulation can produce is representable.</summary>
        public const float PositionXMin = -80f;
        public const float PositionXMax = 80f;
        public const float PositionYMin = -5f;
        public const float PositionYMax = 80f;
        public const float PositionZMin = -120f;
        public const float PositionZMax = 120f;

        public const float VelocityMin = -45f;
        public const float VelocityMax = 45f;
        public const float SpinMin = -300f;
        public const float SpinMax = 300f;

        /// <summary>Clock values are stored in tenths of a second.</summary>
        public const float ClockStep = 0.1f;

        public static ushort EncodeUint16(float value, float min, float max)
        {
            float t = (value - min) / (max - min);
            if (t <= 0f)
            {
                return 0;
            }

            if (t >= 1f)
            {
                return ushort.MaxValue;
            }

            return (ushort)(t * 65535f + 0.5f);
        }

        public static float DecodeUint16(ushort raw, float min, float max)
        {
            return min + (max - min) * (raw / 65535f);
        }

        public static short EncodeInt16(float value, float min, float max)
        {
            return unchecked((short)EncodeUint16(value, min, max));
        }

        public static float DecodeInt16(short raw, float min, float max)
        {
            return DecodeUint16(unchecked((ushort)raw), min, max);
        }

        /// <summary>Encodes an angle in radians (any range) to 16 bits over [0, 2*PI).</summary>
        public static ushort EncodeAngle(float radians)
        {
            float wrapped = radians % math.TAU;
            if (wrapped < 0f)
            {
                wrapped += math.TAU;
            }

            return (ushort)(wrapped / math.TAU * 65535f + 0.5f);
        }

        public static float DecodeAngle(ushort raw)
        {
            return raw / 65535f * math.TAU;
        }

        /// <summary>Encodes a signed angle in (-PI, PI] to 8 bits.</summary>
        public static byte EncodeSignedAngle(float radians)
        {
            float wrapped = math.clamp(radians, -math.PI, math.PI);
            return (byte)((wrapped + math.PI) / math.TAU * 255f + 0.5f);
        }

        public static float DecodeSignedAngle(byte raw)
        {
            return raw / 255f * math.TAU - math.PI;
        }

        public static byte EncodeUnit(float value01)
        {
            return (byte)(math.clamp(value01, 0f, 1f) * 255f + 0.5f);
        }

        public static float DecodeUnit(byte raw)
        {
            return raw / 255f;
        }

        public static ushort EncodeClock(float seconds)
        {
            return (ushort)math.clamp(seconds / ClockStep + 0.5f, 0f, ushort.MaxValue);
        }

        public static float DecodeClock(ushort raw)
        {
            return raw * ClockStep;
        }

        public static float3 DecodePosition(ushort x, ushort y, ushort z)
        {
            return new float3(
                DecodeUint16(x, PositionXMin, PositionXMax),
                DecodeUint16(y, PositionYMin, PositionYMax),
                DecodeUint16(z, PositionZMin, PositionZMax));
        }
    }
}
