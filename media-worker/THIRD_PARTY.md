# Third-party media engine

The container installs `ffmpeg-skill@4.40.16` from the npm registry, pinned in `package-lock.json` with its integrity hash. The upstream package is published under the MIT License by kajisho5: <https://github.com/kajisho5/ffmpeg-skill>.

The upstream MCP server runs over stdio inside this isolated service, once per job; the preflight `probe` and selected edit reuse that job-scoped session to avoid repeated Python/MCP startup. This project invokes only `probe`, `cut`, `export`, and `loudness` with server-generated absolute paths and validated arguments. It does not expose the upstream CLI installer, raw `argv`, arbitrary MCP tool names, or a shell endpoint.
