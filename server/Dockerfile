FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit
COPY src/ src/
COPY preview/creators.json preview/muscles.json preview/splits.json preview/face.json preview/presets.js preview/history.js preview/
USER node
CMD ["node", "src/index.js"]
