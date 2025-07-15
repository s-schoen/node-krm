FROM node:22-alpine as build

# disable githook installation
ENV HUSKY 0

# copy local sources to build env
COPY . /app
WORKDIR /app

# install dependencies, transpile ts to js and remove dev dependencies again
RUN npm ci && npm run build && npm prune --production

FROM node:22-alpine

# install curl for health checks
RUN apk add --no-cache curl

ENV NODE_ENV production

COPY --from=build --chown=node:node /app/node_modules /home/node/app/node_modules
COPY --from=build --chown=node:node /app/build /home/node/app/build

WORKDIR /home/node/app
USER node

# expose and start api server
EXPOSE 3001
HEALTHCHECK --interval=1m --timeout=1s CMD curl -f http://localhost:3001/health || exit 1
ENTRYPOINT ["node", "build/index.js"]