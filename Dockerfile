FROM python:3.12-alpine AS render
WORKDIR /source
COPY index.html ./
COPY components/portfolio/ ./components/portfolio/
COPY assets/portfolio-reader.css assets/stack-showcase.css assets/space-themes.css assets/portfolio-reader.js assets/tiger-menu.js ./assets/
COPY assets/projects/internship-work/internship-work.css ./assets/projects/internship-work/internship-work.css
COPY assets/projects/mustherd-systemflow/systemflow.css ./assets/projects/mustherd-systemflow/systemflow.css
COPY assets/projects/ootdwithu/roster-links.css ./assets/projects/ootdwithu/roster-links.css
COPY assets/projects/system-design/links.css ./assets/projects/system-design/links.css
COPY assets/projects/system-design/index.json ./assets/projects/system-design/index.json
COPY tools/render_portfolio.py ./tools/render_portfolio.py
RUN python tools/render_portfolio.py /output/index.html

FROM caddy:2-alpine
WORKDIR /srv
COPY Caddyfile /etc/caddy/Caddyfile
COPY assets/*.png assets/*.ico assets/*.svg assets/*.webmanifest assets/portfolio-reader.css assets/stack-showcase.css assets/space-themes.css assets/portfolio-reader.js assets/tiger-menu.js ./assets/
COPY assets/hero/ ./assets/hero/
COPY assets/icons/ ./assets/icons/
COPY assets/live/ ./assets/live/
COPY assets/story/ ./assets/story/
COPY assets/projects/ ./assets/projects/
COPY assets/certs/ ./assets/certs/
COPY ["portfolio.html", "robots.txt", "sitemap.xml", "favicon.ico", "Maythas-site-logo.png", "Maythas Bodkennari My Picture.png", "Maythas_Bodkennari_Portfolio_2026.pdf", "./"]
COPY --from=render /output/index.html ./index.html
