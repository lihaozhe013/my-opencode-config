# Repository Scope

This repository stores only the custom OpenCode prompt and tool configuration.

It intentionally does not store model or LLM provider configuration, credentials, MCP servers, or other machine-specific settings. The files here are a portable prompt/tool overlay: apply them on top of each machine's existing `~/.config/opencode/` configuration instead of replacing the whole local config.

## Included

- `opencode.json`
  - `experimental.todo`: enables the built-in `todowrite` tool so the tool set is not reduced.
  - `plugins`: loads the local minimal prompt/tool plugin and exposes `stripSystemReminders`.
- `local-plugins/opencode-minimal/index.ts`
  - Replaces the heavy built-in system prompt for primary agents and subagents with a minimal prompt.
  - Keeps environment facts (`cwd`, platform, git status), model identity, and `AGENTS.md` / `CLAUDE.md` instructions.
  - Rewrites built-in tool descriptions into interface contracts without disabling tools or changing parameter JSON Schemas.
  - Strips `<system-reminder>` blocks from system text and non-tool message text when `stripSystemReminders` is enabled. It never touches `tool` role messages or tool-result parts.
  - Keeps generated prompt text and tool descriptions deterministic for prompt cache stability.

## Explicitly Excluded

Do not add any of the following to this repository:

- Model or LLM provider configuration (`providers`, model IDs, base URLs, model limits/capabilities, API keys, tokens, or credentials).
- MCP server configuration (`mcp`), including local commands, remote URLs, headers, and OAuth settings.
- Permission or policy rules (`permissions`, `policies`); each machine keeps its own security settings.
- Shell selection (`shell`) and other machine-specific environment settings.
- CLI/TUI settings (`cli.json`, theme, animations) and service configuration (`service.json`).
- Global or project instruction files (the user's `~/.config/opencode/AGENTS.md`, `CLAUDE.md`, and workspace instructions), skills, secrets, environment directories, backups, or logs.
- Any third-party plugin or npm dependency. The plugin uses only the host-provided `@opencode/plugin` and `effect` runtime modules.

## Applying on a Machine

1. Copy `local-plugins/opencode-minimal/` to `~/.config/opencode/local-plugins/opencode-minimal/`.
2. Merge only the `experimental.todo` and `plugins` keys from this repository's `opencode.json` into the machine's `~/.config/opencode/opencode.json`.
3. Do not replace an existing local `opencode.json` wholesale, because it may contain excluded provider, MCP, permission, and shell settings.
4. Restart or reload the OpenCode service after applying changes.

To disable reminder stripping without removing the plugin, set:

```json
"options": { "stripSystemReminders": false }
```

## Rules for Agents

- Only change prompt and tool behavior. Do not remove or disable tools, and do not alter any tool's `parameters` or JSON Schema.
- Keep all generated prompts, tool descriptions, and ordering deterministic. Do not concatenate timestamps, random values, or other per-request changing text into plugin-generated prompts or descriptions.
- Never strip tool result or tool error text. Any `<system-reminder>` filtering must stay limited to system text and non-tool message text.
- Keep the plugin self-contained in a single TypeScript file with no third-party community plugin dependencies.
- Write repository-facing code, comments, and documentation in English, without emojis.
- Validate `opencode.json` as JSON and typecheck the plugin against the official `@opencode/plugin` types matching the installed OpenCode V2 release before committing.
- Do not commit credentials, local paths, or machine-specific configuration.
