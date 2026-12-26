#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
mkdir -p output
rules=Unreal/Source/Sahyadri/Rules
em++ -std=c++17 -O2 -I"$rules" "$rules"/*.cpp tools/field/bridge.cpp \
    -sMODULARIZE -sEXPORT_NAME=FirstLight -sSINGLE_FILE -sENVIRONMENT=web,node \
    -sEXPORTED_RUNTIME_METHODS=UTF8ToString -o output/engine.cjs
python3 tools/field/pack.py
