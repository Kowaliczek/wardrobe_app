# syntax=docker/dockerfile:1.6

# ---- Build stage ----
FROM node:20-alpine AS build
WORKDIR /app

# Cache zależności osobno od źródeł
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---- Runtime stage ----
FROM nginx:1.27-alpine AS runtime

# Staticzny config dla PWA — haszowane assety (assets/*) mają być cache'owane
# na długo, reszta (index.html, manifest.json, sw.js) bez cache, żeby aktualizacje
# PWA po odświeżeniu od razu działały.
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]