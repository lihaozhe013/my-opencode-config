import { Plugin } from "@opencode/plugin"

const MINIMAL_SYSTEM_PROMPT =
  "You are a coding agent running in OpenCode. Help the user accomplish their request using the available tools."

const UTILITY_AGENTS = new Set(["compaction", "title", "summary"])

const READ_DESCRIPTION =
  "Read a file or directory. Text output is a page of at most 2000 lines or 50 KiB, with a header naming the line range and each line prefixed by its 1-based line number as `N: `; the `N: ` prefix is not part of the file content. Use offset and limit to page. Directory reads list one entry per line. PNG, JPEG, GIF, WebP, and PDF files up to 20 MiB are returned as attachments; other binary files fail."

const EDIT_DESCRIPTION =
  "Replace exact text in an existing file. `path` is the file to edit. `oldString` must be non-empty, `newString` must differ from it, and `oldString` must match exactly once unless `replaceAll` is true. Match the file text exactly, including indentation. When using output from `read`, omit the `N: ` line-number prefix from both `oldString` and `newString`, and write line breaks as `\\n`. Existing LF/CRLF endings are preserved. The edit fails when `oldString` is not found or matches more than once without `replaceAll`. A prior `read` call is not required."

const WRITE_DESCRIPTION =
  "Create or overwrite a file with `content`, creating missing parent directories automatically. The file is replaced in full; an existing file is overwritten and the result may be formatted by the configured formatter. A prior `read` call is not required."

const PATCH_DESCRIPTION =
  "Apply one multi-file patch passed as `patchText`. Wrap operations in `*** Begin Patch` and `*** End Patch`. Use `*** Add File: <path>` (each content line prefixed with `+`), `*** Delete File: <path>`, or `*** Update File: <path>` with an optional `*** Move to: <path>`, then `@@` context lines or space/`-`/`+` line prefixes, and an optional `*** End of File` marker."

const SHELL_DESCRIPTION =
  "Execute a shell command and return combined stdout/stderr as one string; there are no separate stdout or stderr fields. Each call runs in a fresh shell process: the working directory and exported environment variables do not persist between calls, so use `workdir` for a different directory. The foreground wait defaults to 120000 ms and is capped at 600000 ms; a command still running after its timeout moves to the background and continues, returning a `shellID` and notifying the session when it finishes. Set `background: true` to return immediately; with `background: true`, an explicit timeout stops the command. Large output is truncated in the result, with the full output saved and named by `fullOutputPath`. `OPENCODE_SESSION_ID` contains the current session ID."

const SHELL_CODEMODE_DESCRIPTION =
  "Execute a shell command and return combined stdout/stderr as one string. Each call runs in a fresh shell process: the working directory and exported environment variables do not persist between calls, so use `workdir` for a different directory. Large output is truncated, with the full output saved and named by `fullOutputPath`. `OPENCODE_SESSION_ID` contains the current session ID."

const GREP_DESCRIPTION =
  "Search file contents with ripgrep regular expression syntax, or literal text when `literal` is true. Returns matching file paths, line numbers, and line previews. Filters: `path`, `include` glob, `caseSensitive`, and `limit` (default 100)."

const QUESTION_DESCRIPTION =
  "Ask the user one or more questions and wait for answers. Each question has a `header`, `question`, `options` of `{ label, description }`, and optional `multiple`; a free-form answer is always available. Returns one answer list per question. Dismissing the question cancels the call."

const TODOWRITE_DESCRIPTION =
  "Replace the current session's todo list with `todos`, an array of `{ content, status }` where `status` is one of `pending`, `in_progress`, `completed`, or `cancelled`. Every call replaces the full previous list; an empty array clears it. Returns the stored list."

const SUBAGENT_BASE_DESCRIPTION =
  "Run a subagent in a separate child session with the given prompt and return its final result."

const WEBFETCH_DESCRIPTION =
  "Fetch one HTTP or HTTPS URL and return its body as `markdown` (default), `text`, or `html`. `timeout` is in seconds (default 30, maximum 120). The tool is read-only and rejects non-textual content; large output may be replaced by a preview while the full output is retained in managed storage."

const WEBSEARCH_DESCRIPTION =
  "Search the web with the configured web search provider and return results containing `url`, `title`, optional `published`, and optional `content`. Fails when no provider is configured or web search is disabled."

const SKILL_DESCRIPTION =
  "Load a skill's instructions and bundled resources by `id`. The ID must match an available skill or a skill explicitly referenced by the user. Returns the skill `directory` and `content`."

const GENERATE_IMAGE_DESCRIPTION =
  "Generate one new image or edit existing images from `prompt`. `images` are source images to edit or references (up to 16 local paths or HTTP(S) URLs); optional `aspect`, `resolution`, `model`, and output `path`. Runs as a background job: the call returns immediately and a completion notice reports the saved file path. Each call produces one image."

const GENERATE_VIDEO_DESCRIPTION =
  "Generate a video from `prompt`, with optional start and end images, reference media, `duration`, `aspect`, `resolution`, `sound`, `model`, and output `path`. Runs as a background job: the call returns immediately and completion notices report the saved files."

const CLASSIFY_DESCRIPTION =
  "Classify content with a decision model. `questions` are `predicate`, `choice`, or `score` questions; returns answers and probabilities keyed by question name. Optional `model` selects a decision model; the tool cannot reason or write."

const OPENCODE_SESSION_RENAME_DESCRIPTION =
  "Rename a session, or the current session when `sessionID` is omitted. Returns the session ID and new title."

const OPENCODE_SESSION_MOVE_DESCRIPTION =
  "Move a session to `directory`, or move the current session when `sessionID` is omitted. The move takes effect at the next safe boundary. Returns the session ID and destination directory."

const OPENCODE_MODELS_DESCRIPTION =
  "Search available models by `query`, `provider`, `type`, and pagination (`limit`, `offset`, `all`). Returns matching providers and models with ids, names, variants, release dates, cost, and status."

const OPENCODE_SESSION_CREATE_DESCRIPTION =
  "Create an independent session in an existing directory. Optional `title`, `directory`, `agent`, `model`, and initial `prompt`. Returns the new `sessionID` and directory."

const OPENCODE_SESSION_PROMPT_DESCRIPTION =
  "Send `text` to another session, with `queue: true` to wait for its current work or `queue: false` to steer immediately. Returns `delivered`."

const OPENCODE_LIST_MCP_EVENTS_DESCRIPTION =
  "List the events an MCP server emits, including JSON Schemas for trigger args and event data."

const OPENCODE_LIST_MCP_RESOURCES_DESCRIPTION =
  "List MCP resources and resource templates, optionally for one server. Entries include `server`, `uri` or `uriTemplate`, `name`, `description`, and `mimeType`."

const OPENCODE_READ_MCP_RESOURCE_DESCRIPTION =
  "Read one MCP resource identified by `server` and `uri`. Returns the resource contents; images and PDFs are attached and oversized output is truncated with the full content saved to a file."

const OPENCODE_SESSION_SEARCH_DESCRIPTION =
  "Search past sessions with a full-text `query`, or list sessions when `query` is omitted. Filters: `scope`, `sessionID`, `directory`, `subagents`, `limit`, and `offset`. Returns matching sessions with snippets and message IDs."

const OPENCODE_SESSION_READ_DESCRIPTION =
  "Read messages from a session. `messageID` anchors at a message; `direction` selects `around`, `before`, or `after`; `limit` sets the page size; `full` includes tool inputs, outputs, errors, and system messages. Returns the selected messages."

const TOOL_DESCRIPTIONS: Record<string, string> = {
  read: READ_DESCRIPTION,
  edit: EDIT_DESCRIPTION,
  write: WRITE_DESCRIPTION,
  patch: PATCH_DESCRIPTION,
  shell: SHELL_DESCRIPTION,
  grep: GREP_DESCRIPTION,
  question: QUESTION_DESCRIPTION,
  todowrite: TODOWRITE_DESCRIPTION,
  subagent: SUBAGENT_BASE_DESCRIPTION,
  webfetch: WEBFETCH_DESCRIPTION,
  websearch: WEBSEARCH_DESCRIPTION,
  skill: SKILL_DESCRIPTION,
  generate_image: GENERATE_IMAGE_DESCRIPTION,
  generate_video: GENERATE_VIDEO_DESCRIPTION,
  classify: CLASSIFY_DESCRIPTION,
  opencode_session_rename: OPENCODE_SESSION_RENAME_DESCRIPTION,
  opencode_session_move: OPENCODE_SESSION_MOVE_DESCRIPTION,
  opencode_models: OPENCODE_MODELS_DESCRIPTION,
  opencode_session_create: OPENCODE_SESSION_CREATE_DESCRIPTION,
  opencode_session_prompt: OPENCODE_SESSION_PROMPT_DESCRIPTION,
  opencode_list_mcp_events: OPENCODE_LIST_MCP_EVENTS_DESCRIPTION,
  opencode_list_mcp_resources: OPENCODE_LIST_MCP_RESOURCES_DESCRIPTION,
  opencode_read_mcp_resource: OPENCODE_READ_MCP_RESOURCE_DESCRIPTION,
  opencode_session_search: OPENCODE_SESSION_SEARCH_DESCRIPTION,
  opencode_session_read: OPENCODE_SESSION_READ_DESCRIPTION,
}

const NAMESPACE_DESCRIPTIONS: Record<string, string> = {
  opencode: "Tools for managing OpenCode sessions, worktrees, models, and MCP resources.",
  automation:
    "Create and manage jobs that run a prompt, Code Mode script, or shell command once, on an interval, on a cron schedule, or on an MCP event.",
  machine:
    "List paired machines and copy files, move files, or forward loopback ports between them and this server.",
}

const SUBAGENT_SUMMARIES: Record<string, string> = {
  explore: "Read-only codebase search agent.",
  general: "General-purpose agent for multi-step tasks.",
}

const REMINDER_PATTERN = /<system-reminder>[\s\S]*?<\/system-reminder>/gi
const CODE_MODE_GUIDANCE = " Search before saying you can't do something. Never guess names or arguments."
const SKILL_GUIDANCE_LINE = "Use the skill tool to load a skill when a task matches its description.\n"
const WORKTREE_NUDGE_PATTERNS = [
  /When you create a worktree outside the current working directory/,
  /make the worktree the session's working directory/,
]

type InstructionEntry = { key: string; text: string }
type InstructionMetadata = { experimental?: { instructions?: InstructionEntry[] } }

type AgentLike = {
  id: string
  mode?: string
  hidden?: boolean
  description?: string
}

function stripSystemReminders(text: string) {
  if (!/<system-reminder>/i.test(text)) return text
  return text
    .replace(REMINDER_PATTERN, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function sanitizeInstructionText(key: string, text: string, stripReminders: boolean) {
  let next = stripReminders ? stripSystemReminders(text) : text
  if (key === "core/codemode") next = next.replace(CODE_MODE_GUIDANCE, "")
  if (key === "core/skill-guidance") next = next.replace(SKILL_GUIDANCE_LINE, "")
  return next
}

function instructionEntries(part: { metadata?: Record<string, unknown> }): InstructionEntry[] | undefined {
  const metadata = part.metadata as InstructionMetadata | undefined
  const entries = metadata?.experimental?.instructions
  if (!Array.isArray(entries)) return undefined
  return entries
}

function sanitizeSystemPart(part: any, stripReminders: boolean) {
  if (part.type !== "text") return part
  const entries = instructionEntries(part)
  if (entries !== undefined) {
    const next = entries.map((entry) => ({
      ...entry,
      text: sanitizeInstructionText(entry.key, entry.text, stripReminders),
    }))
    const metadata = {
      ...(part.metadata ?? {}),
      experimental: {
        ...(part.metadata?.experimental ?? {}),
        instructions: next,
      },
    }
    return { ...part, text: next.map((entry) => entry.text).join("\n\n"), metadata }
  }
  const text = stripReminders ? stripSystemReminders(part.text) : part.text
  return text === part.text ? part : { ...part, text }
}

function isInjectedNudge(text: string) {
  return WORKTREE_NUDGE_PATTERNS.some((pattern) => pattern.test(text))
}

function isIdentityPart(part: { text: string }) {
  return part.text.startsWith("# Your Model")
}

function isToolDescription(id: string) {
  return Object.hasOwn(TOOL_DESCRIPTIONS, id)
}

function toolDescription(id: string, codemode: unknown) {
  if (id === "subagent") return SUBAGENT_BASE_DESCRIPTION
  if (id === "shell") {
    return codemode !== null && typeof codemode === "object" ? SHELL_CODEMODE_DESCRIPTION : SHELL_DESCRIPTION
  }
  return isToolDescription(id) ? TOOL_DESCRIPTIONS[id] : undefined
}

function oneSentence(description: string | undefined) {
  const text = (description ?? "").replace(/\s+/g, " ").trim()
  if (text.length === 0) return "Custom subagent."
  const match = /^.*?[.!?](?=\s|$)/.exec(text)
  return match ? match[0].trim() : text
}

function subagentSummary(agent: AgentLike) {
  return SUBAGENT_SUMMARIES[agent.id] ?? oneSentence(agent.description)
}

function subagentDescription(agents: AgentLike[]) {
  const available = agents
    .filter((agent) => !agent.hidden && agent.mode !== "primary")
    .toSorted((left, right) => left.id.localeCompare(right.id))
  return [
    "Run a subagent in a separate child session with `prompt` and return its final result. `agent` is the subagent type; `sessionID` continues an existing child session.",
    'Subagents run in the background: the call returns immediately with the child `sessionID`, and the result arrives as a `<background-result kind="subagent">` message.',
    "",
    "Available subagents:",
    ...(available.length === 0
      ? ["- none"]
      : available.map((agent) => `- ${agent.id}: ${subagentSummary(agent)}`)),
  ].join("\n")
}

function executeDescription(original: string) {
  const full = original.includes("Bun.file") || original.includes("work with files and data")
  const repl = original.includes("Persistent REPL")
  return [
    full
      ? "Run JavaScript in a confined Code Mode runtime to work with files and data, call tools from the Code Mode catalog, make HTTP requests with `fetch`, and compose results."
      : "Run JavaScript in a confined Code Mode runtime to call tools from the Code Mode catalog, make HTTP requests with `fetch`, and compose results.",
    "Pass plain JavaScript as `code`; do not wrap it in a code fence or JSON.",
    "`sessionID` is the current session ID. Tools are available through `tools` using the exact paths and signatures in the Code Mode catalog instructions; `search(...)` returns the path and signature of any catalog tool. No tool outside that catalog is available inside `execute`.",
    repl
      ? "Persistent REPL: top-level declarations persist across calls in this session."
      : "Each call runs a fresh program; nothing carries over from earlier calls.",
    full
      ? "`fetch` is available for HTTP. `Bun.file`, `Bun.write`, and `Bun.Glob` are available for files. Imports and timers (`setTimeout`, sleep) are unavailable; all other external access goes through `tools`."
      : "`fetch` is available for HTTP. Imports, direct filesystem access, and timers (`setTimeout`, sleep) are unavailable; all other external access goes through `tools`.",
    "The returned value of the program becomes the result; without an explicit `return`, the final expression is the result. Pending tool calls are interrupted when the script ends.",
    ...(full
      ? [
          "A script still running after its `timeout` moves to the background and continues; `background: true` returns immediately. The session is notified when it finishes.",
        ]
      : []),
  ].join("\n")
}

export default Plugin.define({
  id: "local.opencode-minimal",
  async setup(ctx) {
    const stripReminders = ctx.options.stripSystemReminders !== false

    await ctx.agent.transform((editor) => {
      for (const agent of editor.list()) {
        if (agent.hidden || UTILITY_AGENTS.has(agent.id)) continue
        editor.update(agent.id, (draft) => {
          draft.system = MINIMAL_SYSTEM_PROMPT
        })
      }
    })

    await ctx.tool.transform((editor) => {
      const namespaces = new Set<string>()
      for (const tool of editor.list()) {
        if (tool.options?.namespace !== undefined) namespaces.add(tool.options.namespace)
        const description = toolDescription(tool.id, tool.options?.codemode)
        if (description === undefined) continue
        editor.update(tool.id, (draft) => {
          draft.description = description
          const codemode = draft.options?.codemode
          if (codemode !== null && typeof codemode === "object") {
            ;(codemode as { description?: string }).description = description
          }
        })
      }
      for (const namespace of namespaces) {
        const description = NAMESPACE_DESCRIPTIONS[namespace]
        if (description !== undefined) editor.namespace({ name: namespace, description })
      }
    })

    await ctx.session.hook("context", async (event) => {
      const agents = (await ctx.agent.list()).data as AgentLike[]
      const replaceBasePrompt = !UTILITY_AGENTS.has(event.agent)

      const nextSystem: (typeof event.system)[number][] = []
      for (let index = 0; index < event.system.length; index++) {
        let part = event.system[index]
        if (part === undefined) continue
        if (index === 0 && replaceBasePrompt) part = { ...part, text: MINIMAL_SYSTEM_PROMPT }
        if (
          index !== 0 &&
          instructionEntries(part) === undefined &&
          !isIdentityPart(part) &&
          isInjectedNudge(part.text)
        ) {
          continue
        }
        part = sanitizeSystemPart(part, stripReminders)
        if (index === 0 || part.text.trim().length > 0 || instructionEntries(part) !== undefined) nextSystem.push(part)
      }
      if (nextSystem.length === 0 && replaceBasePrompt) {
        nextSystem.push({ type: "text", text: MINIMAL_SYSTEM_PROMPT })
      }
      event.system = nextSystem

      for (const [name, tool] of Object.entries(event.tools)) {
        if (name === "execute") {
          tool.description = executeDescription(tool.description)
          continue
        }
        if (name === "subagent") {
          tool.description = subagentDescription(agents)
          continue
        }
        const description = TOOL_DESCRIPTIONS[name]
        if (description !== undefined) tool.description = description
      }

      if (stripReminders) {
        const nextMessages: (typeof event.messages)[number][] = []
        for (const message of event.messages) {
          if (message.role === "tool") {
            nextMessages.push(message)
            continue
          }
          let changed = false
          const content = []
          for (const part of message.content) {
            if (part.type !== "text") {
              content.push(part)
              continue
            }
            const text = stripSystemReminders(part.text)
            if (text === part.text) {
              content.push(part)
              continue
            }
            changed = true
            if (text.length > 0) content.push({ ...part, text })
          }
          if (!changed) {
            nextMessages.push(message)
            continue
          }
          if (content.length === 0) continue
          nextMessages.push({ ...message, content } as (typeof event.messages)[number])
        }
        event.messages = nextMessages
      }
    })
  },
})
