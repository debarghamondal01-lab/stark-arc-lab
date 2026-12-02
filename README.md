# Stark Arc Lab

Interactive 3D WebGL Arc Reactor Workbench and Hall of Armor built with Node.js, Vite, React 18, Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`), Web Audio foley synthesis, and Vercel serverless security.

## Core Architecture

- **Framework:** Node.js + Vite + React 18 + React Router + Three.js with real-time HDR Bloom postprocessing and studio environment reflections.
- **Arc Reactor Bay (`/`):** 6 interactive 3D cores (Mark I, Mark III, Mark VI, Mark L, MK-X Cryo-Pulse, MK-Omega Solar Forge) with 6-layer exploded internal structure, ignition, power overdrive throttle, X-Ray CAD wireframe, and British neural J.A.R.V.I.S. boot voice.
- **Hall of Armor (`/suits`):** Loads real high-detail Mark VII, Mark L, and Mark XLII 3D models (`.glb`, `.fbx`, `.obj`) with direct cursor posing, 3D part dragging with hologram tethers, holographic explode disassembly, palm repulsors, chest unibeam, and flight hover thrusters.
- **Security & SEO:** Strict HTTP headers in `vercel.json` (HSTS, CSP, X-Frame-Options, Referrer-Policy), serverless `/api/contact` endpoint with honeypot + timing + math challenge + per-IP rate limiting, synced GA4 analytics, sitemap, robots.txt, Open Graph preview image, and custom 404 page.

## License

MIT License. Created by Debargha Mondal (@debarghamondal01-lab).