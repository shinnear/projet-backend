FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev --legacy-peer-deps

COPY . .

ENV NODE_ENV=production

EXPOSE 3001

CMD ["npm", "start"]
