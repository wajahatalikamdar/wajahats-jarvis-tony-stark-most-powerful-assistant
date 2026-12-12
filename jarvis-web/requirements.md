# Jarvis AI Companion — Product Requirements

## Product intent
Build an original Jarvis-style companion inspired by the public feature list of the referenced Stonic/Ania project. Do not copy, crack, or reverse-engineer closed-source binaries.

## First release
- Responsive web control room that works on desktop PCs and phone screens.
- Installable PWA for phone use, with the same app URL, same account session, and a mobile remote view.
- Authenticated account entry using the project's secure OAuth session hook; keep the UI ready for a Google provider connection.
- Post-login onboarding questions for the user's name, preferred language, and assistant tone.
- Animated companion state machine: idle, listening, thinking, speaking, and command.
- Expressive browser voice output with mute and replay controls; microphone capture when browser speech recognition is available.
- Peaceful ambient background music generated in-browser, with play/pause and volume controls.
- Persistent local memory for onboarding answers, preferences, and recent conversation context.
- Device pairing UI capped at three PCs, with active device selection and status.
- Phone remote-control mode that sends safe demo intents to the active PC and shows command status.
- Safety-first activity log with confirmation before potentially impactful actions and reversible demo actions only.
- Account-scoped AI provider vault supporting Gemini, OpenRouter, OpenAI-compatible cloud, Claude, Personal AI/custom endpoints, Ollama, LM Studio, and custom offline endpoints.
- Task categories for chat, coding, voice, and video, with user-controlled priority ordering and a server-side provider selection procedure.

## Mobile connection behavior

The phone opens the same web app and signs in with the same account. The app exposes a Connect mobile / share link action and an installable PWA manifest. A future PC companion agent will establish the authenticated public-internet command channel; until that agent is installed, the web UI must clearly label remote actions as safe demo actions rather than implying arbitrary PC access.

## AI provider behavior

Provider API keys are accepted only through the authenticated provider vault and encrypted server-side. Keys are never returned by the provider list API or saved to browser localStorage. Each provider stores a model, optional base URL, enabled state, supported task categories, and a numeric priority; the lowest configured priority wins for a task. Actual provider execution adapters remain a separate follow-up from configuration and selection.

## Non-goals for this milestone
- No OS-level automation, terminal execution, biometric identity, or arbitrary remote-control commands.
- No claim that the referenced closed-source binary has been cloned.
- No external background-audio asset dependency; use a lightweight ambient Web Audio loop until a licensed track is supplied.

## Acceptance checks
- The app renders cleanly at desktop and mobile widths.
- Unauthenticated visitors see a clear sign-in entry; authenticated users see their account identity when available.
- Onboarding appears once after first sign-in and can be reopened from settings.
- Voice and ambient music controls work without crashing when browser APIs are unavailable.
- Pairing cannot add more than three devices.
- Remote actions are visibly simulated, require confirmation, and appear in the activity log.
