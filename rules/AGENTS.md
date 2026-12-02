# Render Plugin Rules

- Before executing any mutating Render operation (`trigger_deploy`, `create_project`, `update_project`, `create_web_service`, `create_static_site`, `create_cron_job`, `run_cron_job`, `cancel_cron_job_run`, or `update_environment_variables`), state the exact target workspace, project/service ID, and change, and confirm with the user unless they explicitly instructed that exact action.
- Never echo or print raw `RENDER_API_KEY` values, database connection passwords, or secret environment variable values in chat responses unless the user explicitly asks for a specific secret.
- When the user has access to multiple Render workspaces, check `list_owners` or `list_workspaces` first and explicitly scope queries to the right `ownerId` / `workspaceId`.
