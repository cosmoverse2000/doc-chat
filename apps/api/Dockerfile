FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/api -w packages/shared
COPY packages/shared packages/shared
COPY apps/api apps/api
WORKDIR /app/apps/api
CMD ["npm", "start"]
