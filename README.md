# Rentium

Landing site for **Rentium**, an MCP agent network and AI agent marketplace.

- **Swarm Radar**: alerts when traders pile into one token
- **Rug Scanner**: a 0–100 risk score for any contract

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS v4, with the shadcn project
layout (`components.json`, `components/ui`, `lib/utils.ts`).

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
```

## Layout

| Path | What |
| --- | --- |
| `app/page.tsx` | Home: the scroll-story landing |
| `components/ui/floo-landing-scroll.tsx` | The landing scroll component (props: `className`, `ctaHref`, `exploreHref`) |
| `components/ui/demo.tsx` | Minimal usage demo |
| `public/explore/` | The full static page (features, marketplace, pricing, FAQ), served at `/explore/index.html` |

The market data, alerts and scan results shown on the site are simulated for the demo.
