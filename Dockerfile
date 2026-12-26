# Zero-egress XRechnung 3.0.2 / ZUGFeRD 2.3 / EN 16931 CLI container (non-root, zero secrets, 0 deps)
FROM node:22-alpine
WORKDIR /app
COPY package.json LICENSE README.md ./
COPY bin/ ./bin/
RUN chmod +x /app/bin/xrechnung-cli.mjs && ln -s /app/bin/xrechnung-cli.mjs /usr/local/bin/xrechnung-cli
USER node
WORKDIR /workspace
ENTRYPOINT ["xrechnung-cli"]
