#!/bin/bash
# Work on isolated copies because the Blender scripts save beside their source files.
set -euo pipefail
export POSE_TARGETS="$1" MODEL_OUT="$2"
export GLTFPACK="${GLTFPACK:-gltfpack}"
command -v "$GLTFPACK" >/dev/null
dir="$(dirname "$0")/blender"
work="$(mktemp -d "$MODEL_OUT/../blender.XXXXXX")"
cp -R "$dir/." "$work/"
cp "$work/q/"{base.obj,body.py,hand.py,layer.py,portrait.py,sew.py,soft.py} "$work/rooms/q/"
set -- wifi netdev iot mobile ebiz cyber
for k in "$@"; do
case "$k" in
wifi|netdev)
blender -b --factory-startup -t 5 --python-exit-code 1 -P "$work"/rooms/studio.py -- "$k"
blender -b "$work/rooms/$k-studio.blend" --factory-startup -t 5 --python-exit-code 1 -P "$work"/rooms/pack.py -- "$k"
if [ "$k" = wifi ];then f=wifi-cafe;else f=netdev-office;fi
"$GLTFPACK" -i "$work"/rooms/$k-full.glb -kn -kv -vtf -km -vp 16 -o "$work"/$f.glb
node "$work"/flatten.mjs "$work"/$f.glb
cp "$work"/$f.glb "$MODEL_OUT/"
;;
*)
blender -b "$HOME/Blender/$k/$k.blend" -t 5 --python-exit-code 1 -P "$work"/actors.py -- "$k"
blender -b "$work"/$k-people.blend -t 5 --python-exit-code 1 -P "$work"/furnish.py -- "$k"
python3 "$work"/splice.py "$k"
;;
esac
echo "done $k"
done
