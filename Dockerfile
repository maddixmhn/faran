FROM node:22-bookworm-slim
WORKDIR /app
COPY paperclip.mjs tower.svg film.mjs index.html view.mjs updates.mjs room.css room.mjs ./
COPY campus/administration.mjs campus/room.mjs campus/sim.mjs campus/university.mjs campus/
COPY api/project-status.js api/
COPY docs/seminar-results.json docs/registration-trace.json docs/
COPY topology/brand/Vazirmatn.woff2 topology/brand/
ENV CONTAINER=yes
USER node
CMD ["node","room.mjs"]
