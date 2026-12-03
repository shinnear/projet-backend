FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
    && mkdir -p /app/uploads/formations \
    && chown -R node:node /app/uploads

COPY . .

USER node
EXPOSE 3000
CMD ["node", "server.js"]
