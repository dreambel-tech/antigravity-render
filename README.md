# Render Plugin for Antigravity

> **Unofficial, community-maintained plugin** by [GuenoleK](https://github.com/GuenoleK) ([Dreambel Tech](https://github.com/dreambel-tech)). Not affiliated with or endorsed by Render Services, Inc.

Connect [Google Antigravity](https://antigravity.google) to your [Render.com](https://render.com) accounts, workspaces, projects, environments, services, deployments, logs, metrics, blueprints, and managed databases.

## Install

```bash
agy plugin install https://github.com/dreambel-tech/antigravity-render
```

After installation:

1. Generate a Render API key at **Render Dashboard → Account Settings → API Keys** (`https://dashboard.render.com/u/settings#api-keys`).
2. In Antigravity, open **Customizations → Installed → Render (Community)** *(restart Antigravity App if the newly installed plugin does not appear immediately)*, toggle the plugin on, and paste your `RENDER_API_KEY` when prompted.
   - **Note**: Because this plugin bundles two MCP servers (`render-community_mcp` for services/deploys/logs/DB and `render-community_projects` for projects/environments), Antigravity will prompt for `RENDER_API_KEY` **twice** (`1/2` and `2/2`) — simply paste the same API key into both prompts.

> Uses the `render-community` plugin ID so it will never collide with any future official Render plugin.

## What's Included

| Component | Description |
| --- | --- |
| **MCP Server (`render-community_mcp`)** | Connects to Render's official hosted Streamable HTTP MCP server (`https://mcp.render.com/mcp`) for workspaces, services, deploys, events, logs, metrics, cron jobs, environment variables, Render Postgres (read-only SQL), and Key Value (Redis). |
| **MCP Server (`render-community_projects`)** | Zero-dependency local Node.js stdio MCP server (`scripts/render-projects-mcp.mjs`) wrapping Render REST API v1 for endpoints not yet exposed by the hosted MCP server: accounts/owners (`list_owners`, `get_owner`), **projects** (`list_projects`, `get_project`, `create_project`, `update_project`), **environments** (`list_environments`, `get_environment`, `list_services_by_environment`), shared environment groups (`list_env_groups`, redacted by default), and blueprints (`list_blueprints`, `get_blueprint`). |
| **Skill (`/render`)** | Guides account/project inventory, deployment & incident triage, log/metric checks, and blueprint inspection. |
| **Rules (`rules/AGENTS.md`)** | Requires explicit confirmation before mutating infrastructure and prevents printing secrets or API keys. |

## Requirements

- [Antigravity](https://antigravity.google) (App, CLI, or IDE)
- [Node.js](https://nodejs.org) 18+ (for the zero-dependency `render_projects` stdio server)
- A Render.com account and personal API key

## Example Prompts

- *"List my Render workspaces, projects, and services"*
- *"Check recent deployments, metrics, and error logs for my backend service"*
- *"Inspect environments and blueprints for a Render project"*

## Security

See [SECURITY.md](./SECURITY.md) for credential handling, outbound endpoints, redaction defaults, and vulnerability reporting.

## License & Legal Disclaimer

Licensed under the [MIT License](./LICENSE).

- **Trademarks**: "Render" and the Render platform are trademarks of Render Services, Inc. "Antigravity" is a trademark of Google LLC. All trademarks, service marks, and product names are the property of their respective owners.
- **No Affiliation**: This repository is an independent open-source project and is not affiliated with, endorsed by, sponsored by, or officially supported by Render Services, Inc. or Google LLC.
- **Icon**: The bundled `assets/logo.svg` is an original geometric icon created for this plugin under the MIT License and is not an official Render trademark.
- **Third-Party Terms**: Your use of Render's hosted MCP server and public REST API is subject to Render's own Terms of Service and Privacy Policy.
