#!/usr/bin/env bash
# Turns media/demo.webm, which "npm run media" records, into media/demo.gif for the README, with ffmpeg run from the local image calendar-notes-ffmpeg:local. Build that image first from media/ffmpeg.Dockerfile, as the README's "README pictures" section shows. Needs Docker.
# Use it as: npm run media:gif
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

# Reason: "trap ... INT" ends the run on Ctrl-C as soon as the command running then returns, with 130.
trap 'exit 130' INT

readonly image="calendar-notes-ffmpeg:local"
# Reason: a palette made from the recording itself keeps the GIF's colours close to the screen's, and 10 frames a second at 960 pixels wide keeps the file small.
readonly filter="fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse"

# fail: prints the message as an error and fails.
fail() {
  local message=$1
  echo "ERROR: $message" >&2
  return 1
}

# check_ready: fails, saying what to do first, when the recording or the image is missing.
check_ready() {
  [ -f media/demo.webm ] || fail "media/demo.webm is missing. Make it first with \"npm run media\"." || return 1
  docker image inspect "$image" > /dev/null 2>&1 || fail "the image $image is missing. Build it first: docker build --pull --no-cache -t $image - < media/ffmpeg.Dockerfile"
}

# make_gif: turns the recording into the GIF.
# Reason: running as this user, not the container's root, leaves the GIF owned by this user on a Linux host.
make_gif() {
  docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/media:/media" "$image" -y -i /media/demo.webm -vf "$filter" /media/demo.gif
}

check_ready && make_gif
