# MetaMate frontend

MetaThon 1.0 prototype: "MetaMate, your demo's best teammate". This is the web app the prospect and the teammate use
to join the live demo call. The token API and the voice agent are in the **agent-backend** repo.

## What it does
- `/`: landing form (name, email, company, what they want to see) → `POST /api/session` → joins the call straight away.
- `/call/[room]`: the live call. MetaMate's screen share (the real product), participant tiles, live transcript,
  text input, mic/camera toggles, "Talk to a person", toasts when a teammate is alerted or a meeting is booked.
- `/call/[room]?role=teammate&name=<owner>`: the link sent to the teammate in the Slack alert. The teammate joins the
  same call, can type instructions to MetaMate and can click "Hand back to MetaMate".

## Stack
Next.js 15 (App Router), React 19, Tailwind CSS v4, LiveKit React components + livekit-client.

## Setup
```
npm install
copy .env.local.example .env.local   # NEXT_PUBLIC_BACKEND_URL, default http://localhost:8000
npm run dev
```
Start the backend (token API + agent) first, then open http://localhost:3000 → Start demo.

Admin Login on the home page and on the teammate login page opens http://localhost:3000/admin/login. After an administrator signs in, the portal covers the dashboard, URL onboarding, support-person onboarding, and URL management. Teammate accounts cannot open those pages.

Support login is http://localhost:3000/support/login. A support person sees assigned products, sets Available / Busy / Away / Offline, accepts or declines a live handoff, joins the customer's existing call, and can reopen the saved transcript. The workspace can be installed from the browser (manifest at `/manifest.json`). Invitations refresh while the page is open. A closed browser does not receive a push.
Chrome and a headset are recommended (avoids echo).

### Teammate on another device
Run a free Cloudflare quick tunnel for this app (`cloudflared tunnel --url http://localhost:3000`) and for the backend
(`cloudflared tunnel --url http://localhost:8000`). Put the backend tunnel URL in `.env.local`
`NEXT_PUBLIC_BACKEND_URL`, and the frontend tunnel URL in the backend's `FRONTEND_URL`.

## Disclosure: AI-generated components and external dependencies
- Code scaffolded with Claude Code (AI coding assistant) and reviewed by the team.
- Libraries / services: Next.js, React, Tailwind CSS, LiveKit Cloud, @livekit/components-react, livekit-client.
