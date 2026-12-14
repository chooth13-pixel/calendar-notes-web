# Stage 1: build the site into dist/
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve the built site with nginx
# The base is Alpine with Alpine's own nginx package rather than nginx's image, because Alpine also packages nginx's Brotli module, which nginx's image lacks. It follows Alpine's 3.25 line, whose nginx is 1.30, and the pipeline builds with --pull, so a rebuilt Alpine image is picked up on the next build.
FROM alpine:3.25
# The pipeline passes the day's date as UPGRADE_DAY, so the upgrade below runs again once a day instead of Docker reusing an older result, and package fixes newer than the base image are included.
ARG UPGRADE_DAY
# Alpine's package leaves creating nginx's process-id folder to its service script, which a container never runs. The logs are linked to the console, where the cluster's log collector reads them.
RUN apk upgrade --no-cache \
    && apk add --no-cache nginx nginx-mod-http-brotli \
    && mkdir -p /run/nginx \
    && ln -sf /dev/stdout /var/log/nginx/access.log \
    && ln -sf /dev/stderr /var/log/nginx/error.log
COPY nginx.conf /etc/nginx/http.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
# SIGQUIT lets nginx finish the requests it is serving before it stops.
STOPSIGNAL SIGQUIT
# nginx stays in the foreground, as a container's main process must.
CMD ["nginx", "-g", "daemon off;"]
