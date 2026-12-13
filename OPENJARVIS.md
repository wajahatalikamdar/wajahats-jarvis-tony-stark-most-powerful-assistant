# OpenJarvis integration note

[OpenJarvis](https://github.com/open-jarvis/OpenJarvis) is a separate local-first personal-AI framework distributed under Apache-2.0. Jarvis tracks it as a Git submodule at `vendor/OpenJarvis`, pinned to an upstream commit; this retains source provenance and the upstream license rather than copying selected files into the Ania-derived showcase repository.

Initialize its source after cloning:

```bash
git submodule update --init --recursive
```

The desktop app now has an optional **OpenJarvis · local API** provider. It calls OpenJarvis's documented OpenAI-compatible `/v1/chat/completions` endpoint and discovers a model from `/v1/models` when the model field is left blank. Jarvis sends its existing short identity prompt, and can dispatch the same app-side tools as the Ollama and Anthropic providers. The selected API model must support function calling to invoke those tools.

OpenJarvis is **not bundled** in the Jarvis Electron installer and Jarvis does not start or install its Python server. Install OpenJarvis and its server dependencies separately, then run `jarvis serve --host 127.0.0.1 --port 8000`; configure that local address under Assistant settings. The upstream API server requires the `[server]` extra (FastAPI and uvicorn), while its installation guide provides the supported Windows setup. Keeping the bind address on loopback makes the API available only to the same computer by default.

Jarvis's built-in web search follows the keyless You.com endpoint and response format used by OpenJarvis's `web_search` tool, but makes a small direct HTTP request from the Electron main process instead of importing OpenJarvis's Python package. The no-key search tier may be rate-limited. This does not mean all OpenJarvis agents, skills, memory, speech, or integrations are automatically available through Jarvis; only the documented chat API and the local search endpoint behavior are connected here.

References: [OpenJarvis API server](https://open-jarvis.github.io/OpenJarvis/deployment/api-server/), [OpenJarvis installation guide](https://open-jarvis.github.io/OpenJarvis/getting-started/install/), and [OpenJarvis web-search implementation](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/tools/web_search.py).

Upstream README and license: https://github.com/open-jarvis/OpenJarvis
