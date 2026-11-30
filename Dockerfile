FROM caddy:2-alpine
WORKDIR /srv
COPY Caddyfile /etc/caddy/Caddyfile
COPY assets/ ./assets/
COPY ["index.html", "portfolio.html", "favicon.ico", "Maythas-site-logo.png", "Maythas Bodkennari My Picture.png", "Maythas_Bodkennari_Portfolio_2026.pdf", "./"]
