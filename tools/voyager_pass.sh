#!/usr/bin/env bash
# Run *inside* an existing Linux Unreal box. This script never leases or resumes a GPU.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $# != 1 || "$1" != /* ]]; then
    echo "Usage: tools/voyager_pass.sh /absolute/new/output-directory" >&2
    exit 2
fi
out=$1
if [[ -e "$out" || -L "$out" ]]; then
    echo "Choose a new output path." >&2
    exit 2
fi
: "${UE_ROOT:?Use the Voyager Unreal image with UE_ROOT configured}"
if [[ $(id -u) == 0 ]]; then
    echo 'Run as the unprivileged editor user with write access to the output parent.' >&2
    exit 2
fi
# Voyager's editor wrapper keeps an exclusive project lock. Keep the lock
# with the parent so editor helper processes cannot hold it across stages.
export UE_SESSION_DIR="${UE_SESSION_DIR:-${XDG_RUNTIME_DIR:-$HOME}}"
for tool in ue python3 ffmpeg ffprobe git nvidia-smi timeout; do
    command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 2; }
done
# Limit the entire capture pipeline, not each job independently.
exec timeout --kill-after=30s 3h python3 tools/capture_pass.py \
    --ue "$UE_ROOT" --voyager-beta --out "$out"
