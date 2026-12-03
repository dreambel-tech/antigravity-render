# Security Policy

## Architecture & Network Scope

This plugin connects strictly to official Render.com HTTPS endpoints:

1. **`https://mcp.render.com/mcp`** — Render's official hosted MCP server, configured directly via Antigravity's native Streamable HTTP MCP transport.
2. **`https://api.render.com/v1`** — Called by `scripts/render-projects-mcp.mjs`, a zero-dependency Node.js stdio MCP server using only Node's built-in `node:readline` and `fetch`.

`scripts/render-projects-mcp.mjs` performs **no filesystem reads/writes**, spawns **no shell commands**, sends **no telemetry**, and bundles **zero third-party npm packages**.

## Credential Handling

- No API keys, tokens, or secrets are stored in this repository.
- Your `RENDER_API_KEY` is collected and injected at runtime by Antigravity's plugin `variables` mechanism.
- In `render-community_projects`, `list_env_groups` redacts both environment variable values and secret file contents by default unless `includeValues: true` is explicitly requested.
- `rules/AGENTS.md` instructs the agent to never print raw API keys, passwords, or secret values and to ask for confirmation before any mutating Render operation.
- **Least-privilege tip**: Restrict your Render API key to the specific workspace(s) you want Antigravity to access, and revoke/rotate it immediately in Render Dashboard if compromised.

## Reporting a Vulnerability

If you discover a security issue in this plugin, please report it privately via [GitHub Security Advisories](https://github.com/dreambel-tech/antigravity-render/security/advisories/new) instead of opening a public issue.
