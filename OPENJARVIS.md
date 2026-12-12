# OpenJarvis integration note

[OpenJarvis](https://github.com/open-jarvis/OpenJarvis) is a separate local-first personal-AI framework distributed under Apache-2.0. Jarvis tracks it as a Git submodule at `vendor/OpenJarvis`, pinned to an upstream commit; this retains source provenance and the upstream license rather than copying selected files into the Ania-derived showcase repository.

Initialize its source after cloning:

```bash
git submodule update --init --recursive
```

The current desktop app does **not** launch or call OpenJarvis yet. Integration should be implemented through a documented local adapter with a restricted tool interface, bounded permissions, timeout/cancellation, and explicit user consent. Never assume a skill or tool inherited from OpenJarvis is safe to run merely because it is present.

Upstream README and license: https://github.com/open-jarvis/OpenJarvis
