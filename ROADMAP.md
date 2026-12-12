# Jarvis roadmap

This roadmap translates the requested “full Manus” ambition into milestones. It is not a claim of feature parity; each area needs implementation, testing, and explicit permissions.

## Implemented foundation

- Desktop shell and conversation UI.
- Local Ollama, Anthropic, and Manus task-creation providers.
- OS-backed encrypted key storage.
- Basic system-voice playback and microphone input where supported.

## Next milestones

1. **Agent runtime:** OpenJarvis backend adapter, bounded tool registry, conversation persistence, task status/progress, cancel/retry, and structured results.
2. **Computer use:** user-approved file and application tools with a visible action plan, per-action confirmation for consequential changes, allowlists, audit log, and emergency stop. No unrestricted shell by default.
3. **Research and browser:** web search/browsing with citations, local-document search, file upload/analysis, and exportable reports.
4. **Integrations:** MCP connectors with user-granted scopes, OAuth where appropriate, connector health and revocation controls, and explicit disclosure of data sent to each service.
5. **Creation tools:** document, spreadsheet, slide, image, audio, video, and website workflows through appropriately configured providers/tools.
6. **Projects and memory:** project-specific instructions/files, local memory review/edit/delete, retention controls, and opt-in indexing.
7. **Automation:** scheduled tasks and event-driven triggers with notification, pause/disable, logs, and bounded retries.
8. **Phone companion:** authenticated, end-to-end protected pairing and a mobile UI; permissions must be granted on the phone. Android/iOS APIs differ, and unrestricted phone control is not promised.
9. **Calls:** only via user-visible platform/telephony APIs and with explicit permissions; no hidden recording, interception, or automatic external calls.
10. **Hardening and releases:** threat model, dependency review, tests, signed Windows installer, update strategy, accessibility, and recovery documentation.

## Safety and privacy principles

- Local by default, cloud calls opt-in and labeled.
- Never commit secrets, personal chat data, or device tokens.
- Require confirmation before sending messages, initiating calls, installing software, deleting/overwriting files, changing accounts, spending money, or exposing private data.
- Make device actions visible and reversible where possible; log actions locally and offer a stop button.
- Provide settings to disable microphone, connectors, memory, remote access, and scheduled work independently.
