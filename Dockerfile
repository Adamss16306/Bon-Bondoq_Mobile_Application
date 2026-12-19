FROM node:24-bookworm-slim AS build
WORKDIR /app/mobile
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY mobile/ ./
COPY backend/ /app/backend/
ENV CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1
RUN npm run build:hosted

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/mobile/dist/ ./
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 BB_VOLUME=/data
EXPOSE 8080
CMD ["node", "server.cjs"]
