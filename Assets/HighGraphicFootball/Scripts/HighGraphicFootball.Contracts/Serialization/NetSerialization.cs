// HighGraphicFootball.Contracts - Bit-level network serialization.
// NORMATIVE SOURCE. Pure C#, no UnityEngine. Allocation-free: writers wrap caller-owned buffers.
// Bit order: big-endian within the stream (first bit written is the most significant bit of byte 0).

using System;

namespace HighGraphicFootball.Contracts.Serialization
{
    /// <summary>Thrown when a message exceeds its wire budget or a reader runs past the end of its buffer.</summary>
    public sealed class NetSerializationException : Exception
    {
        public NetSerializationException(string message) : base(message)
        {
        }
    }

    /// <summary>Bit-level writer over a fixed buffer. Reuse with Reset(); never allocates.</summary>
    public sealed class NetWriter
    {
        private byte[] _buffer;
        private int _bitPosition;

        public NetWriter(int capacityBytes)
        {
            if (capacityBytes <= 0)
            {
                throw new ArgumentOutOfRangeException(nameof(capacityBytes));
            }

            _buffer = new byte[capacityBytes];
        }

        /// <summary>Rebinds the writer to a new buffer and resets the position.</summary>
        public void Reset(byte[] buffer)
        {
            _buffer = buffer ?? throw new ArgumentNullException(nameof(buffer));
            _bitPosition = 0;
        }

        public void Reset()
        {
            _bitPosition = 0;
        }

        public int BitPosition => _bitPosition;

        /// <summary>Bytes containing written bits (partial trailing byte included).</summary>
        public int ByteCount => (_bitPosition + 7) >> 3;

        public int BitCapacity => _buffer.Length * 8;

        public ArraySegment<byte> WrittenBytes => new ArraySegment<byte>(_buffer, 0, ByteCount);

        public byte[] Buffer => _buffer;

        public void PadToByteBoundary()
        {
            _bitPosition = ByteCount * 8;
        }

        /// <summary>Writes the low <paramref name="bits"/> bits of <paramref name="value"/>. bits must be 1..32.</summary>
        public void WriteBits(uint value, int bits)
        {
            if (bits < 1 || bits > 32)
            {
                throw new ArgumentOutOfRangeException(nameof(bits), "bits must be 1..32");
            }

            if (_bitPosition + bits > BitCapacity)
            {
                throw new NetSerializationException("NetWriter overflow: capacity " + _buffer.Length + " bytes.");
            }

            if (bits < 32)
            {
                value &= (1u << bits) - 1u;
            }

            int byteIndex = _bitPosition >> 3;
            int bitOffset = _bitPosition & 7;
            int remaining = bits;

            while (remaining > 0)
            {
                int free = 8 - bitOffset;
                int take = free < remaining ? free : remaining;
                int shift = free - take;
                uint mask = (1u << take) - 1u;
                uint chunk = (value >> (remaining - take)) & mask;
                byte current = _buffer[byteIndex];
                current &= (byte)~(mask << shift);
                current |= (byte)(chunk << shift);
                _buffer[byteIndex] = current;
                remaining -= take;
                _bitPosition += take;
                bitOffset = 0;
                byteIndex++;
            }
        }

        public void WriteBool(bool value) => WriteBits(value ? 1u : 0u, 1);

        public void WriteByte(byte value) => WriteBits(value, 8);

        public void WriteSByte(sbyte value) => WriteBits(unchecked((uint)(int)value) & 0xFFu, 8);

        public void WriteUInt16(ushort value) => WriteBits(value, 16);

        public void WriteInt16(short value) => WriteBits(unchecked((ushort)value), 16);

        public void WriteUInt32(uint value) => WriteBits(value, 32);

        public void WriteInt32(int value) => WriteBits(unchecked((uint)value), 32);

        public void WriteUInt64(ulong value)
        {
            WriteBits((uint)(value >> 32), 32);
            WriteBits((uint)value, 32);
        }

        public void WriteBytes(byte[] source, int offset, int count)
        {
            if (source == null)
            {
                throw new ArgumentNullException(nameof(source));
            }

            for (int i = 0; i < count; i++)
            {
                WriteByte(source[offset + i]);
            }
        }
    }

    /// <summary>Bit-level reader mirroring NetWriter. Throws NetSerializationException on overrun.</summary>
    public sealed class NetReader
    {
        private byte[] _buffer;
        private int _bitPosition;
        private int _bitLength;

        public void Reset(byte[] buffer, int byteOffset, int byteCount)
        {
            if (buffer == null)
            {
                throw new ArgumentNullException(nameof(buffer));
            }

            if (byteOffset < 0 || byteCount < 0 || byteOffset + byteCount > buffer.Length)
            {
                throw new ArgumentOutOfRangeException(nameof(byteCount));
            }

            _buffer = buffer;
            _bitPosition = byteOffset * 8;
            _bitLength = (byteOffset + byteCount) * 8;
        }

        public int BitPosition => _bitPosition;

        /// <summary>Bits not yet read.</summary>
        public int BitsRemaining => _bitLength - _bitPosition;

        public bool IsAtEnd => _bitPosition >= _bitLength;

        public void SkipToByteBoundary()
        {
            _bitPosition = ((_bitPosition + 7) >> 3) << 3;
        }

        /// <summary>Reads <paramref name="bits"/> bits as an unsigned integer. bits must be 1..32.</summary>
        public uint ReadBits(int bits)
        {
            if (bits < 1 || bits > 32)
            {
                throw new ArgumentOutOfRangeException(nameof(bits), "bits must be 1..32");
            }

            if (_bitPosition + bits > _bitLength)
            {
                throw new NetSerializationException("NetReader overrun: requested " + bits + " bits, " + BitsRemaining + " remaining.");
            }

            int byteIndex = _bitPosition >> 3;
            int bitOffset = _bitPosition & 7;
            int remaining = bits;
            uint result = 0;

            while (remaining > 0)
            {
                int available = 8 - bitOffset;
                int take = available < remaining ? available : remaining;
                int shift = available - take;
                uint chunk = (uint)((_buffer[byteIndex] >> shift) & ((1 << take) - 1));
                result |= chunk << (remaining - take);
                remaining -= take;
                _bitPosition += take;
                bitOffset = 0;
                byteIndex++;
            }

            return result;
        }

        public bool ReadBool() => ReadBits(1) != 0;

        public byte ReadByte() => (byte)ReadBits(8);

        public sbyte ReadSByte() => unchecked((sbyte)(int)ReadBits(8));

        public ushort ReadUInt16() => (ushort)ReadBits(16);

        public short ReadInt16() => unchecked((short)ReadBits(16));

        public uint ReadUInt32() => ReadBits(32);

        public int ReadInt32() => unchecked((int)ReadBits(32));

        public ulong ReadUInt64()
        {
            ulong high = ReadBits(32);
            ulong low = ReadBits(32);
            return (high << 32) | low;
        }
    }

    /// <summary>Implemented by every structure that travels over the network or into a replay file.</summary>
    public interface INetSerializable
    {
        /// <summary>Exact number of bits this value will write in its current state.</summary>
        int BitLength { get; }

        void Write(ref NetWriter writer);

        /// <summary>Verifies that at least BitLength bits remain before reading.</summary>
        void Read(ref NetReader reader);
    }
}
