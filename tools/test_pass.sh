#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -f "$out/pass-test"; rmdir "$out"' EXIT
src=Unreal/Source/Sahyadri
"${CXX:-c++}" -std=c++20 -Wall -Wextra -Werror -pedantic -O2 "$@" -I"$src" "$src/PassFight.cpp" tools/pass_test.cpp -o "$out/pass-test"
"$out/pass-test"
