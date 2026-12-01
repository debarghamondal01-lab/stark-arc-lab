# Stark Arc Lab

Interactive 3D WebGL Arc Reactor Workbench and Hall of Armor Suit Simulator built with Three.js, procedural 3D meshes, Web Audio synthesis, and Vercel serverless security.

## Features

- **J.A.R.V.I.S. 3D Boot Sequence:** Animated holographic calibration intro with direct core deployment chooser.
- **Interactive 3D Arc Reactor Bay (`index.html`):**
  - 6 selectable cores: Mark I, Mark III, Mark VI, Mark L, MK-X Cryo-Pulse (custom), and MK-Omega Solar Forge (custom).
  - Real-time 360-degree 3D orbit and zoom, Exploded 6-layer Internal Structure slider, Power Ignition toggle, 10% to 120% Overdrive throttle, X-Ray CAD wireframe scan, and Web Audio reactor hum.
- **Hall of Armor Suit Simulator (`suits.html`):**
  - 5 articulated procedural 3D suits: Mark III, Mark VII, Mark XLII, Mark L, and MK-S Nighthawk (custom stealth build).
  - Game-style controls (HUD buttons and keyboard keys `F`, `R`, `U`, `T`, `A`, `1-5`) for hinged faceplate toggle, palm repulsor beams, chest unibeam, flight hover thrusters, and suit-up assembly.
- **Production SEO & Server-Side Security:**
  - Unique page titles, meta descriptions, SVG/PNG favicons, 1200x630 Open Graph preview image, `sitemap.xml`, `robots.txt`, and custom `404.html`.
  - Strict HTTP security headers in `vercel.json` (HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy).
  - Server-side validated `/api/contact` endpoint with honeypot trap, fill-time check, math verification, per-IP rate limiting, and `/thank-you.html` confirmation redirect.
  - Centralized Google Analytics 4 module (`js/analytics.js`) synced across every page.

## Configuration

1. **Google Analytics 4:** Open `js/analytics.js` and replace `G-XXXXXXXXXX` with your GA4 Measurement ID.
2. **Contact Email Delivery (Optional):** Add an environment variable named `WEB3FORMS_ACCESS_KEY` in your Vercel project settings to receive contact submissions in your inbox.

## License

MIT License. Created by Debargha Mondal (@debarghamondal01-lab).