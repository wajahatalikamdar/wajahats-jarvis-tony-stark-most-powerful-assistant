# Jarvis AI Companion — Architecture & Design

## Design directions considered

1. **Midnight Observatory** (0.61): a calm cinematic control room built from deep indigo, soft cyan light, and restrained glass surfaces.
2. **Quiet Aurora** (0.27): dusk greens and lavender haze for a warmer, more emotional assistant.
3. **Analog Command Atelier** (0.12): charcoal and copper with a crafted instrument feel.

## Chosen direction: Midnight Observatory

The interface is a focused command room rather than a generic dashboard. The main canvas is a breathing companion orb, while secondary information enters as side rails and compact cards so attention stays on the conversation.

**Core principles.** Calm before clever; state should be visible at a glance; every remote action is reversible or clearly gated; responsive layouts should preserve the companion's presence rather than collapse into a form-heavy mobile page.

**Color philosophy.** Deep indigo and graphite create a quiet night-sky foundation. Cyan is reserved for attention, listening, and active links. Lavender marks memory and human context. Warm amber is only for confirmations and caution.

**Layout paradigm.** A split observatory: narrow navigation rail, central persona stage, and a right-side intelligence rail that becomes a bottom sheet on small screens. The remote mode is a focused alternate state, not a separate product.

**Signature elements.** A radial companion orb with concentric orbit rings, hairline constellation dots, and soft glass panels with a 1px cyan edge.

**Interaction philosophy.** Controls use short verbs and immediate state feedback. The assistant does not pretend to have performed OS actions; demo commands show a pending, confirmed, and completed state.

**Animation.** Use slow 8–12 second breathing loops for idle, a brighter halo for listening, a clockwise orbit for thinking, and a compact pulse for speaking. Avoid noisy motion and respect reduced-motion preferences.

**Typography.** Space Grotesk for interface labels and headings, with system sans fallback. Use wide tracking for eyebrow labels and compact numerals for device/status metadata.

**Brand essence.** A peaceful, expressive command companion for people who want their devices to feel attentive. Personality: composed, observant, warm.

**Brand voice.** Headlines are concise and cinematic; microcopy is reassuring and specific. Example lines: “I’m listening.” “Nothing ran without your confirmation.”

**Wordmark.** A small cyan eclipse mark paired with the JARVIS wordmark; the eclipse doubles as the assistant's idle state indicator.

**Signature brand color.** Observatory cyan `#67E8F9`.

## Application architecture

The React client owns the responsive experience, browser speech synthesis/recognition, Web Audio ambient loop, local preference memory, PWA install flow, and safe demo state machine. The Express/tRPC server keeps the starter's OAuth session contract and managed database available for account-backed expansion. Device pairing and memories are represented in the first milestone with local persistence so the preview is immediately interactive; the schema and router can be extended to durable per-user records next.

The phone is not a separate app: it opens the same origin, installs the application-owned PWA manifest, and uses the same account session. A future Windows companion agent will connect to an authenticated server-side command channel. It will be scoped to an allowlist of commands and require confirmations for high-impact actions; the phone UI must never imply that arbitrary desktop control is active before an agent reports an authenticated connection.

The AI Provider Vault is account-scoped and server-backed. It accepts Gemini, OpenRouter, OpenAI-compatible cloud, Claude, Personal AI/custom, Ollama, LM Studio, and custom offline endpoint records. API keys are encrypted before database storage with a server-only key derived from the platform session secret; list and route responses expose only provider metadata and a `hasApiKey` flag. Task routing currently selects the first enabled provider by numeric priority for chat, coding, voice, or video. Provider execution adapters are intentionally separate so a native Gemini or Claude request cannot be mistaken for an OpenAI-compatible request.

The project uses the initialized `web-db-user` React/Express/tRPC/Drizzle stack. `webdev_app_session` remains the application cookie name required by the platform's Preview and OAuth contract. `/manus-routes.json` advertises the root route.
