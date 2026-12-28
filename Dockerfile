# syntax=docker/dockerfile:1

# Etapa 1: compila o portal, o desktop (web/) e o celular (mobile/).
FROM node:22-alpine AS build
WORKDIR /app

# Valores usados pelo Vite no momento do build.
# Para trocar a API, passe --build-arg no docker build.
ARG VITE_API_URL=https://apicaico.caicodistribuidora.com
ARG VITE_API_BASE_URL=https://apicaico.caicodistribuidora.com/
ARG VITE_PORTAL_URL=/
ENV VITE_API_URL=$VITE_API_URL \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_PORTAL_URL=$VITE_PORTAL_URL

# Manifestos primeiro para aproveitar o cache do Docker.
COPY package.json ./
COPY scripts/build.mjs ./scripts/build.mjs
COPY web/package.json web/package-lock.json ./web/
COPY mobile/package.json mobile/package-lock.json ./mobile/

RUN npm ci --prefix web && npm ci --prefix mobile

# Código das três partes. O .dockerignore deixa node_modules, dist e .env de fora.
COPY portal ./portal
COPY web ./web
COPY mobile ./mobile

# Compila web e mobile e monta /app/dist (portal na raiz, /web e /mobile).
RUN npm run build

# Etapa 2: serve os arquivos estáticos com Nginx.
FROM nginx:alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
