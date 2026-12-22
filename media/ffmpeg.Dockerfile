FROM alpine:3.25
# Reason: upgrading first brings in package fixes newer than the base image.
RUN apk upgrade --no-cache && apk add --no-cache ffmpeg
ENTRYPOINT ["ffmpeg"]
