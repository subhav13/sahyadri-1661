#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
mkdir -p output
rules=Unreal/Source/Sahyadri/Rules
${CXX:-g++} -std=c++17 -O2 -Wall -Wextra -Werror "$@" -I"$rules" "$rules"/*.cpp tools/field/check.cpp -o output/check
output/check
