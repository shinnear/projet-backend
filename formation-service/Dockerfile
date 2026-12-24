FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev --legacy-peer-deps \
    && mkdir -p /app/uploads/formations

COPY . .

ENV NODE_ENV=production

EXPOSE 3003

CMD ["npm", "start"]
