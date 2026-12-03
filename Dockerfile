# Stage 1: build the site into dist/
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve the built site with nginx
# The base image follows nginx's 1.30 alpine line, and the pipeline builds with --pull, so a rebuilt nginx image is picked up on the next build.
FROM nginx:1.30-alpine
# The pipeline passes the day's date as UPGRADE_DAY, so the upgrade below runs again once a day instead of Docker reusing an older result, and package fixes newer than the base image are included.
ARG UPGRADE_DAY
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
