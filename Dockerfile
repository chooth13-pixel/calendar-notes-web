# Stage 1: build the site into dist/
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve the built site with nginx
# The base image follows nginx's 1.30 alpine line, so a rebuilt nginx image is picked up once it is pulled, and the upgrade below then runs again.
FROM nginx:1.30-alpine
# Update the system packages, so fixes newer than the base image are included.
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
