# Etapa de construccion
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# URL publica de la API (en produccion via Nginx: /api)
ARG NEXT_PUBLIC_API_URL=/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

ENV NODE_OPTIONS="--max-old-space-size=1024"

RUN npm run build

# Etapa de produccion
FROM node:22-alpine

WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.ts ./

EXPOSE 3005

ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3005

CMD ["sh", "-c", "exec npx next start --hostname 0.0.0.0 -p ${PORT:-3005}"]
