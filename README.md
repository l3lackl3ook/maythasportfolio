# Maythas Bodkennari — Portfolio (`maythas.tech`)

Production portfolio website running on Railway at [maythas.tech](https://maythas.tech).

## Overview

Book Maythas builds web applications and marketing data systems. The bilingual project directory includes company work, individual experiments, team projects and university submissions.

- At Growfox the company owner provided the briefs. Book researched the approach and built the systems from scratch, including Marketing.Growfox and AI Chat, Mustherd, DenCRM, Leave.Growfox, Cloudbar and Tiger MALA.
- SnoopLens is an unreleased research prototype. The portfolio shows its design and sample screens.
- The services page (`#services`) offers website design, back-office development or an end-to-end build. AI assistants are scoped to the team’s workflows and existing tools. The example links to the internal AI chat app. The page includes dashboards, LINE booking, automation, AI consulting, SEO and a link to [Book on Fastwork](https://fastwork.com/user/yiakcr).

## Local verification

The renderer composes the source HTML with reviewed fragments and versioned assets. Write its output outside the source tree. The browser test serves the rendered page on localhost.

```sh
python3 tools/render_portfolio.py /tmp/maythas-preview.html
python3 -m pip install playwright==1.56.0
python3 -m playwright install chromium
python3 tests/studio_smoke.py
```

## Search Engine Favicon & Site Icon Configuration

Configured according to [Google Search Favicon Guidelines](https://developers.google.com/search/docs/appearance/favicon-in-search):
- **Design:** 3D WebGL Sculpted Gradient Ribbon (`M`) matching the Luminous Emerald & Sky Cyan theme (`#0b130f`, `#34d399`, `#10b981`, `#38bdf8`).
- **Google Search Multiples of 48px & Root ICO:** `/favicon.ico` (multi-resolution 16×16, 32×32, 48×48), `/assets/favicon-48.png` (48×48), `/assets/favicon-96.png` (96×96), `/assets/icon-192.png` (192×192), `/assets/icon-512.png` (512×512), `/assets/favicon.svg` (vector), `/assets/apple-touch-icon.png` (180×180), and `/Maythas-site-logo.png` (512×512).
- **Structured Data:** Includes `WebSite` and `Person` JSON-LD schemas with canonical `url`, `logo`, and `image` properties for Google Search rich results.

## Tech Stack & Architecture

- **Frontend:** Semantic HTML5 / Modern CSS (responsive EN/TH project index, product screenshots and expandable implementation notes)
- **Web Server:** Caddy Server (`Caddyfile` with auto port binding, gzip compression, static file server on Railway)

## Brand assets

The header uses the original Afterglow lettering in `assets/afterglow.svg`. Run `python3 tools/render_icons.py` with the same Playwright setup to regenerate site icons and the social image. Bump icon URLs together in `index.html` and `assets/site.webmanifest` when the artwork changes.
