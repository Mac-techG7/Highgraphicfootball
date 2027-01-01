#!/usr/bin/env bash
# Compiles HighGraphicFootball.Contracts exactly as Unity would (netstandard2.1, C# 9) and runs the contract self-check.
# Requirements: .NET SDK 8 or later on PATH or in $DOTNET_ROOT. Network is needed once to fetch Unity.Mathematics sources.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOTNET="${DOTNET:-dotnet}"
[ -x "${DOTNET_ROOT:-}/dotnet" ] && DOTNET="$DOTNET_ROOT/dotnet"
MATH_DIR="$HERE/lib/Unity.Mathematics-1.3.3"
MATH_VERSION="1.3.3"

if [ ! -f "$MATH_DIR/float3.gen.cs" ]; then
  echo "Fetching com.unity.mathematics ${MATH_VERSION} sources from the Unity registry..."
  TMP="$(mktemp -d)"
  curl -sSL "https://packages.unity.com/com.unity.mathematics/-/com.unity.mathematics-${MATH_VERSION}.tgz" -o "$TMP/m.tgz"
  mkdir -p "$MATH_DIR"
  tar -xzf "$TMP/m.tgz" -C "$TMP"
  # Only engine-free sources are kept; the two UnityEngine-dependent files are excluded.
  for f in "$TMP"/package/Unity.Mathematics/*.cs; do
    base="$(basename "$f")"
    if [ "$base" != "math_unity_conversion.cs" ] && [ "$base" != "PropertyAttributes.cs" ]; then
      cp "$f" "$MATH_DIR/"
    fi
  done
  rm -rf "$TMP"
fi

cd "$HERE"
"$DOTNET" build HighGraphicFootball.Contracts.Check.csproj -c Release -nologo -v q
"$DOTNET" run --project SelfCheck/SelfCheck.csproj -c Release -nologo
