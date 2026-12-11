# Production image for the existing Express API.
FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:24-alpine AS runtime
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./package.json
COPY --chown=node:node src/app.js src/server.js ./src/
COPY --chown=node:node src/config ./src/config
COPY --chown=node:node src/controllers ./src/controllers
COPY --chown=node:node src/middlewares ./src/middlewares
COPY --chown=node:node src/models ./src/models
COPY --chown=node:node src/routes ./src/routes
COPY --chown=node:node src/sockets ./src/sockets
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
