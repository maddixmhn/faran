# The university alone. start.mjs builds it; the base can come from another registry.
ARG BASE=node:24-alpine
FROM ${BASE}
WORKDIR /app
COPY campus/ campus/
RUN mkdir -p campus/data && chown -R node:node campus/data
ENV CAMPUS_HOST=0.0.0.0
USER node
EXPOSE 4600
CMD ["node","campus/server.mjs"]
