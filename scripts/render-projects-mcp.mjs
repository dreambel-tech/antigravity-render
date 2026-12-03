#!/usr/bin/env node
/**
 * Render Projects & Account MCP Server (stdio, zero dependencies)
 *
 * Complements Render's official hosted MCP server (https://mcp.render.com/mcp)
 * by exposing Render REST API v1 endpoints for accounts/owners, projects,
 * environments, environment groups, and blueprints.
 *
 * Security properties:
 * - Zero third-party runtime dependencies (Node.js built-ins only).
 * - Outbound HTTPS strictly pinned to https://api.render.com/v1.
 * - No filesystem writes and no shell execution.
 * - Strict ID validation, 30s request timeout, and env-var value redaction by default.
 */

import readline from 'node:readline';

const API_BASE = 'https://api.render.com/v1';
const REQUEST_TIMEOUT_MS = 30_000;
const ID_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;

const SERVER_INFO = {
  name: 'render-projects',
  version: '1.0.1',
};
const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'list_owners',
    description:
      'List Render user accounts and team workspaces accessible to the API key (GET /v1/owners).',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional workspace/owner name filters.',
        },
        email: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional owner email filters.',
        },
        cursor: { type: 'string', description: 'Pagination cursor.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Results per page (1-100, default 20).',
        },
      },
    },
  },
  {
    name: 'get_owner',
    description:
      'Retrieve details for a specific Render user account or workspace by ID (own-... or tea-...).',
    inputSchema: {
      type: 'object',
      required: ['ownerId'],
      properties: {
        ownerId: {
          type: 'string',
          description: 'Owner or workspace ID (e.g., tea-... or own-...).',
        },
      },
    },
  },
  {
    name: 'list_projects',
    description:
      'List Render projects accessible to the API key, optionally filtered by ownerId or name (GET /v1/projects).',
    inputSchema: {
      type: 'object',
      properties: {
        ownerId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by workspace/owner IDs.',
        },
        name: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by project names.',
        },
        cursor: { type: 'string', description: 'Pagination cursor.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Results per page (1-100, default 20).',
        },
      },
    },
  },
  {
    name: 'get_project',
    description:
      'Retrieve a single Render project by ID, including its environments (GET /v1/projects/{projectId}).',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        projectId: {
          type: 'string',
          description: 'Render project ID (e.g., prj-...).',
        },
      },
    },
  },
  {
    name: 'create_project',
    description:
      'Create a new Render project with one or more environments (POST /v1/projects). Confirm with the user before calling.',
    inputSchema: {
      type: 'object',
      required: ['name', 'ownerId', 'environments'],
      properties: {
        name: { type: 'string', description: 'Project name.' },
        ownerId: {
          type: 'string',
          description: 'Workspace/owner ID (tea-... or own-...).',
        },
        environments: {
          type: 'array',
          description: 'Initial environments to create inside the project.',
          items: {
            type: 'object',
            required: ['name'],
            properties: {
              name: {
                type: 'string',
                description: 'Environment name (e.g., production, staging).',
              },
              protectedStatus: {
                type: 'string',
                enum: ['unprotected', 'protected'],
                description: 'Optional environment protection status.',
              },
              networkIsolationEnabled: {
                type: 'boolean',
                description: 'Whether to enable private network isolation.',
              },
            },
          },
        },
      },
    },
  },
  {
    name: 'update_project',
    description:
      'Rename an existing Render project (PATCH /v1/projects/{projectId}). Confirm with the user before calling.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'name'],
      properties: {
        projectId: { type: 'string', description: 'Render project ID.' },
        name: { type: 'string', description: 'New project name.' },
      },
    },
  },
  {
    name: 'list_environments',
    description:
      'List environments within a Render project (GET /v1/environments).',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        projectId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Project ID(s) to list environments for.',
        },
        name: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional environment name filters.',
        },
        ownerId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional owner/workspace ID filters.',
        },
        cursor: { type: 'string', description: 'Pagination cursor.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Results per page (1-100, default 20).',
        },
      },
    },
  },
  {
    name: 'get_environment',
    description:
      'Retrieve details for a specific Render project environment, including attached resource IDs (GET /v1/environments/{environmentId}).',
    inputSchema: {
      type: 'object',
      required: ['environmentId'],
      properties: {
        environmentId: {
          type: 'string',
          description: 'Environment ID (e.g., evm-...).',
        },
      },
    },
  },
  {
    name: 'list_services_by_environment',
    description:
      'List Render services filtered by environmentId, ownerId, name, or type (GET /v1/services).',
    inputSchema: {
      type: 'object',
      properties: {
        environmentId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Environment ID(s) to filter services by.',
        },
        ownerId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Workspace/owner ID(s) to filter services by.',
        },
        name: {
          type: 'array',
          items: { type: 'string' },
          description: 'Service name filter(s).',
        },
        type: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Service type(s): web_service, static_site, private_service, background_worker, cron_job.',
        },
        includePreviews: {
          type: 'boolean',
          description: 'Whether to include PR preview services.',
        },
        cursor: { type: 'string', description: 'Pagination cursor.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Results per page (1-100, default 20).',
        },
      },
    },
  },
  {
    name: 'list_env_groups',
    description:
      'List Render environment groups (GET /v1/env-groups). Secret values and secret file contents are redacted unless includeValues is explicitly true.',
    inputSchema: {
      type: 'object',
      properties: {
        ownerId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by workspace/owner IDs.',
        },
        environmentId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by project environment IDs.',
        },
        name: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by env group name.',
        },
        includeValues: {
          type: 'boolean',
          description:
            'If true, include raw environment variable values. Defaults to false (redacted).',
        },
        cursor: { type: 'string', description: 'Pagination cursor.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Results per page (1-100, default 20).',
        },
      },
    },
  },
  {
    name: 'list_blueprints',
    description:
      'List Render Blueprints (render.yaml IaC definitions) across workspaces (GET /v1/blueprints).',
    inputSchema: {
      type: 'object',
      properties: {
        ownerId: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by workspace/owner IDs.',
        },
        cursor: { type: 'string', description: 'Pagination cursor.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Results per page (1-100, default 20).',
        },
      },
    },
  },
  {
    name: 'get_blueprint',
    description:
      'Retrieve details for a specific Render Blueprint by ID (GET /v1/blueprints/{blueprintId}).',
    inputSchema: {
      type: 'object',
      required: ['blueprintId'],
      properties: {
        blueprintId: {
          type: 'string',
          description: 'Blueprint ID (e.g., exs-...).',
        },
      },
    },
  },
];

function getApiKey() {
  const key = process.env.RENDER_API_KEY?.trim();
  if (!key || key === '${RENDER_API_KEY}') {
    throw new Error(
      'RENDER_API_KEY is not configured. Open Customizations > Installed > Render (Community) and provide your Render API key from https://dashboard.render.com/u/settings#api-keys.'
    );
  }
  return key;
}

function assertId(value, fieldName) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value.trim())) {
    throw new Error(`Invalid or missing "${fieldName}": expected a Render resource ID.`);
  }
  return value.trim();
}

function assertNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid or missing "${fieldName}": expected a non-empty string.`);
  }
  return value.trim();
}

function clampLimit(limit) {
  if (limit === undefined || limit === null) return undefined;
  const n = Number(limit);
  if (!Number.isInteger(n) || n < 1 || n > 100) {
    throw new Error('Invalid "limit": must be an integer between 1 and 100.');
  }
  return n;
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && String(item).length > 0) {
          qs.append(key, String(item));
        }
      }
    } else if (typeof value === 'boolean') {
      qs.set(key, value ? 'true' : 'false');
    } else if (String(value).length > 0) {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function renderRequest(path, { method = 'GET', query, body } = {}) {
  const apiKey = getApiKey();
  const url = `${API_BASE}${path}${buildQuery(query)}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
  };
  const init = {
    method,
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, init);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Network error calling Render API ${method} ${path}: ${reason}`);
  }

  const text = await res.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!res.ok) {
    const detail =
      typeof parsed === 'object' && parsed !== null
        ? JSON.stringify(parsed)
        : String(parsed || res.statusText);
    throw new Error(`Render API ${method} ${path} failed (${res.status}): ${detail}`);
  }
  return parsed;
}

function redactEnvGroups(data) {
  if (!Array.isArray(data)) return data;
  return data.map((entry) => {
    const group = entry?.envGroup ?? entry;
    if (!group || typeof group !== 'object') return entry;
    const redactedGroup = { ...group };
    if (Array.isArray(group.envVars)) {
      redactedGroup.envVars = group.envVars.map((v) => ({
        key: v.key,
        value: '[REDACTED]',
      }));
    }
    if (Array.isArray(group.secretFiles)) {
      redactedGroup.secretFiles = group.secretFiles.map((f) => ({
        name: f.name,
        content: '[REDACTED]',
      }));
    }
    return entry?.envGroup ? { ...entry, envGroup: redactedGroup } : redactedGroup;
  });
}

async function callTool(name, args = {}) {
  switch (name) {
    case 'list_owners':
      return renderRequest('/owners', {
        query: {
          name: args.name,
          email: args.email,
          cursor: args.cursor,
          limit: clampLimit(args.limit),
        },
      });
    case 'get_owner': {
      const ownerId = assertId(args.ownerId, 'ownerId');
      return renderRequest(`/owners/${encodeURIComponent(ownerId)}`);
    }
    case 'list_projects':
      return renderRequest('/projects', {
        query: {
          ownerId: args.ownerId,
          name: args.name,
          cursor: args.cursor,
          limit: clampLimit(args.limit),
        },
      });
    case 'get_project': {
      const projectId = assertId(args.projectId, 'projectId');
      return renderRequest(`/projects/${encodeURIComponent(projectId)}`);
    }
    case 'create_project': {
      const projectName = assertNonEmptyString(args.name, 'name');
      const ownerId = assertId(args.ownerId, 'ownerId');
      if (!Array.isArray(args.environments) || args.environments.length === 0) {
        throw new Error('Invalid or missing "environments": expected a non-empty array.');
      }
      return renderRequest('/projects', {
        method: 'POST',
        body: {
          name: projectName,
          ownerId,
          environments: args.environments,
        },
      });
    }
    case 'update_project': {
      const projectId = assertId(args.projectId, 'projectId');
      const projectName = assertNonEmptyString(args.name, 'name');
      return renderRequest(`/projects/${encodeURIComponent(projectId)}`, {
        method: 'PATCH',
        body: { name: projectName },
      });
    }
    case 'list_environments': {
      if (!Array.isArray(args.projectId) || args.projectId.length === 0) {
        throw new Error('Invalid or missing "projectId": expected a non-empty array of project IDs.');
      }
      return renderRequest('/environments', {
        query: {
          projectId: args.projectId.map((id) => assertId(id, 'projectId')),
          name: args.name,
          ownerId: args.ownerId,
          cursor: args.cursor,
          limit: clampLimit(args.limit),
        },
      });
    }
    case 'get_environment': {
      const environmentId = assertId(args.environmentId, 'environmentId');
      return renderRequest(`/environments/${encodeURIComponent(environmentId)}`);
    }
    case 'list_services_by_environment':
      return renderRequest('/services', {
        query: {
          environmentId: args.environmentId,
          ownerId: args.ownerId,
          name: args.name,
          type: args.type,
          includePreviews: args.includePreviews,
          cursor: args.cursor,
          limit: clampLimit(args.limit),
        },
      });
    case 'list_env_groups': {
      const data = await renderRequest('/env-groups', {
        query: {
          ownerId: args.ownerId,
          environmentId: args.environmentId,
          name: args.name,
          cursor: args.cursor,
          limit: clampLimit(args.limit),
        },
      });
      return args.includeValues === true ? data : redactEnvGroups(data);
    }
    case 'list_blueprints':
      return renderRequest('/blueprints', {
        query: {
          ownerId: args.ownerId,
          cursor: args.cursor,
          limit: clampLimit(args.limit),
        },
      });
    case 'get_blueprint': {
      const blueprintId = assertId(args.blueprintId, 'blueprintId');
      return renderRequest(`/blueprints/${encodeURIComponent(blueprintId)}`);
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function sendError(id, code, message) {
  send({
    jsonrpc: '2.0',
    id,
    error: { code, message },
  });
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === 'initialize') {
      const clientVersion = params?.protocolVersion;
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: clientVersion || PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
      return;
    }

    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      send({
        jsonrpc: '2.0',
        id,
        result: { tools: TOOLS },
      });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments ?? {};
      try {
        const data = await callTool(toolName, toolArgs);
        send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(data, null, 2),
              },
            ],
          },
        });
      } catch (err) {
        send({
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: err instanceof Error ? err.message : String(err),
              },
            ],
          },
        });
      }
      return;
    }

    sendError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    sendError(
      id,
      -32603,
      err instanceof Error ? err.message : String(err)
    );
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    process.stderr.write(`Failed to parse JSON-RPC message: ${err.message}\n`);
    return;
  }
  handleMessage(parsed).catch((err) => {
    process.stderr.write(`Unhandled error: ${err.message}\n`);
  });
});
