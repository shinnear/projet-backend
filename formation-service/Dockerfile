FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install --omit=dev --legacy-peer-deps \
    && mkdir -p /app/uploads/formations

COPY . .

EXPOSE 3003

CMD ["node", "src/server.js"]
