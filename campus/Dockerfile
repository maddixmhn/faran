# The university alone. start.mjs builds it; the base can come from another registry.
ARG BASE=node:24-alpine
FROM ${BASE}
WORKDIR /app
COPY campus/ campus/
COPY index.html login.html gate.js view.mjs film.mjs updates.mjs room.css app.js tower.svg icon.svg manifest.webmanifest faranlms.cmd ./
COPY shell/ shell/
COPY start/ start/
COPY report/ report/
COPY pictures/ pictures/
COPY university/ university/
COPY desk/ desk/
COPY topology/ topology/
COPY docs/ docs/
RUN mkdir -p campus/data && chown -R node:node campus/data
ENV CAMPUS_HOST=0.0.0.0
USER node
EXPOSE 4600
CMD ["node","campus/server.mjs"]
