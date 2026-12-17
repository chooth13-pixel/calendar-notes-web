# An ffmpeg image for the README's GIF, built on the web image's own base, so it carries Alpine's current fixes rather than an older public ffmpeg image's. "npm run media:gif" runs it.
# Use it as: docker build --pull --no-cache -t calendar-notes-ffmpeg:local - < media/ffmpeg.Dockerfile
FROM alpine:3.25
# Reason: upgrading first brings in package fixes newer than the base image.
RUN apk upgrade --no-cache && apk add --no-cache ffmpeg
ENTRYPOINT ["ffmpeg"]
