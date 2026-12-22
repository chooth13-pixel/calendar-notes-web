#!/usr/bin/env bash
# Use it as: npm run media:gif
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

trap 'exit 130' INT

readonly image="calendar-notes-ffmpeg:local"
readonly filter="fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse"

fail() {
  local message=$1
  echo "ERROR: $message" >&2
  return 1
}

check_inputs_exist() {
  [ -f media/demo.webm ] || fail "media/demo.webm is missing. Make it first with \"npm run media\"." || return 1
  docker image inspect "$image" > /dev/null 2>&1 || fail "the image $image is missing. Build it first: docker build --pull --no-cache -t $image - < media/ffmpeg.Dockerfile"
}

make_gif() {
  # Reason: running as this user, not the container's root, leaves the GIF owned by this user on a Linux host.
  docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/media:/media" "$image" -y -i /media/demo.webm -vf "$filter" /media/demo.gif
}

check_inputs_exist && make_gif
