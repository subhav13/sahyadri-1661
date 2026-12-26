#!/bin/sh
# Link a prebuilt godot-cpp 4.5 template_release library to the shared combat core.
set -eu
cd "$(dirname "$0")"
sdk="${1:?Pass path to godot-cpp checkout with compiled static library}"
out="${2:-game}/bin"
mkdir -p "$out"
src=../Unreal/Source/Sahyadri
case "${3:-linux}" in
    linux) extra=""; suffix=linux; name=libpass.so ;;
    windows) extra="-static"; suffix=windows; name=pass.dll ;;
    *) echo 'Expected linux or windows' >&2; exit 1;;
esac
"${CXX:-g++}" -std=c++20 -O2 $extra -fPIC -shared -fvisibility=hidden \
    -I"$sdk"/include -I"$sdk"/gen/include -I"$sdk"/gdextension -I"$src" \
    bridge.cpp "$src"/PassFight.cpp "$sdk"/bin/libgodot-cpp."$suffix".template_release.x86_64.a \
    -o "$out/$name"
