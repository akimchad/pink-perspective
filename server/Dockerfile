# Pink Perspective API — deploy anywhere that runs containers (Render, Railway, Fly.io, Cloud Run).
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY tsconfig.json ./
EXPOSE 8787
CMD ["npx", "tsx", "src/index.ts"]
