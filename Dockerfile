FROM node:22-bookworm-slim
WORKDIR /app
COPY paperclip.mjs room.mjs index.html login.html gate.js view.mjs film.mjs updates.mjs room.css app.js tower.svg icon.svg manifest.webmanifest faranlms.cmd ./
COPY campus/ campus/
COPY shell/ shell/
COPY start/ start/
COPY report/ report/
COPY pictures/ pictures/
COPY university/ university/
COPY desk/ desk/
COPY topology/ topology/
COPY docs/ docs/
COPY api/project-status.js api/
ENV CONTAINER=yes
USER node
CMD ["node","room.mjs"]
