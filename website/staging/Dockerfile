FROM node:24.22.3-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/* && install -d -o node -g node /app
WORKDIR /app
USER node
COPY --chown=node:node . .
RUN --mount=type=secret,id=npm_ca,uid=1000 if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; npm ci && npm cache clean --force
CMD ["node", "staging/start.mjs"]
