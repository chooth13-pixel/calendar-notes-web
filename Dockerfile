FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Reason: Alpine packages nginx's Brotli module, which nginx's own image lacks, so the base is Alpine with Alpine's nginx package.
FROM alpine:3.25
# Reason: the pipeline passes the day's date as UPGRADE_DAY, so the upgrade below runs again once a day instead of Docker reusing an older result, and package fixes newer than the base image are included.
ARG UPGRADE_DAY
# Reason: Alpine's package leaves creating nginx's process-id folder to its service script, which a container never runs, and the cluster's log collector reads the logs from the console.
RUN apk upgrade --no-cache \
    && apk add --no-cache nginx nginx-mod-http-brotli \
    && mkdir -p /run/nginx \
    && ln -sf /dev/stdout /var/log/nginx/access.log \
    && ln -sf /dev/stderr /var/log/nginx/error.log
COPY nginx.conf /etc/nginx/http.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
# Reason: SIGQUIT lets nginx finish the requests it is serving before it stops.
STOPSIGNAL SIGQUIT
CMD ["nginx", "-g", "daemon off;"]
