FROM nginx@sha256:54f2a904c251d5a34adf545a72d32515a15e08418dae0266e23be2e18c66fefa

COPY index.html login.html gate.js view.mjs film.mjs updates.mjs room.css app.js tower.svg sw.js manifest.webmanifest icon.svg faranlms.cmd /usr/share/nginx/html/
COPY shell/ /usr/share/nginx/html/shell/
COPY start/ /usr/share/nginx/html/start/
COPY report/ /usr/share/nginx/html/report/
COPY pictures/ /usr/share/nginx/html/pictures/
COPY desk/ /usr/share/nginx/html/desk/
COPY campus/ /usr/share/nginx/html/campus/
COPY docs/ /usr/share/nginx/html/docs/
COPY university/ /usr/share/nginx/html/university/
COPY topology/ /usr/share/nginx/html/topology/

EXPOSE 80
