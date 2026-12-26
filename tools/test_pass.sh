#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -f "$out/pass-test" "$out/pilot-test"; rmdir "$out"' EXIT
src=Unreal/Source/Sahyadri
"${CXX:-c++}" -std=c++20 -Wall -Wextra -Werror -pedantic -O2 "$@" -I"$src" "$src/PassFight.cpp" tools/pass_test.cpp -o "$out/pass-test"
"$out/pass-test"
"${CXX:-c++}" -std=c++20 -Wall -Wextra -Werror -pedantic -O2 "$@" -I"$src" "$src/PassFight.cpp" tools/pilot_test.cpp -o "$out/pilot-test"
python3 Unreal/Content/Python/pass_layout.py | "$out/pilot-test"
