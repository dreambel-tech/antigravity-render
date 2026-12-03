---
name: render
description: >-
  Inspect and manage Render.com accounts, workspaces, projects, environments,
  services, deployments, logs, metrics, blueprints, and managed databases. Use
  whenever the user asks about their Render account, projects, services,
  deploys, runtime/build logs, or Render infrastructure.
---

# Render Account & Projects

Use the two bundled MCP servers together to cover the full Render.com surface:

| Server | Best for | Key tools |
| --- | --- | --- |
| **`render-community_projects`** (REST API v1) | Accounts/owners, **Projects**, **Environments**, Environment Groups, and Blueprints (`render.yaml`) | `list_owners`, `get_owner`, `list_projects`, `get_project`, `create_project`, `update_project`, `list_environments`, `get_environment`, `list_services_by_environment`, `list_env_groups`, `list_blueprints`, `get_blueprint` |
| **`render-community_mcp`** (Hosted `mcp.render.com`) | Workspaces, services, deploys, events, logs, metrics, cron jobs, env vars, Postgres (read-only SQL), and Key Value (Redis) | `list_workspaces`, `list_services`, `get_service`, `list_deploys`, `get_deploy`, `trigger_deploy`, `list_events`, `list_logs`, `get_metrics`, `update_environment_variables`, `query_render_postgres` |

## Workflows

### 1. Account & project inventory
1. Call `list_owners` (or `list_workspaces`) to identify all accessible user accounts and team workspaces (`own-...` / `tea-...`).
2. Call `list_projects` (optionally scoped by `ownerId`) to see all Render Projects and their environment IDs.
3. For a specific project, call `get_project` or `list_environments` (`projectId: ["prj-..."]`), then `list_services_by_environment` (`environmentId: ["evm-..."]`) to map every service inside each environment.
4. For services not assigned to a project, call `list_services` on `render-community_mcp`.

### 2. Deployment & incident triage
1. Locate the target `serviceId` (`srv-...`) via `list_services` or `list_services_by_environment`.
2. Call `list_deploys` and `list_events` to check the latest deploy status, restarts, OOM kills, or failed health checks.
3. Call `list_logs` with appropriate time/level filters to pull build or runtime errors.
4. Call `get_metrics` if performance, CPU, memory, or HTTP latency is suspected.

### 3. Blueprints & environment configuration
1. Call `list_blueprints` / `get_blueprint` to inspect `render.yaml` IaC syncs.
2. Call `list_env_groups` to inspect shared environment groups (values and secret files are redacted by default unless the user explicitly asks to view a specific variable).

## Safety & Troubleshooting
- **Confirm before mutating**: Ask for explicit confirmation before calling `trigger_deploy`, `create_project`, `update_project`, `create_web_service`, `create_static_site`, `create_cron_job`, `run_cron_job`, or `update_environment_variables`.
- **Auth errors (401 / missing `RENDER_API_KEY`)**: Tell the user to open **Customizations → Installed → Render (Community)**, enter their Render API key (created at `https://dashboard.render.com/u/settings#api-keys`), and ensure the plugin is enabled.
- **Multi-workspace accounts**: Always clarify or pass `ownerId` / `workspaceId` when multiple workspaces exist so actions target the intended workspace.
