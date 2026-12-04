export const UPSTREAM_OPEN = "<upstream-results>";
export const UPSTREAM_CLOSE = "</upstream-results>";
export const UPSTREAM_MAX_CHARS = 4000;

const MEMORY_OPEN = "<memory-context>";
const MEMORY_CLOSE = "</memory-context>";

// Line-anchored so prose mentions of the tag in prompts or agent docs do not suppress injection.
const UPSTREAM_LINE = /^<upstream-results>[ \t]*$/m;

export interface UpstreamEntry {
  task_id: string;
  agent: string | null;
  status: string;
  result?: string | null;
  output?: string | null;
}

export function hasUpstreamResults(prompt: string): boolean {
  return typeof prompt === "string" && UPSTREAM_LINE.test(prompt);
}

export function truncateHead(text: string, max = UPSTREAM_MAX_CHARS): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n[truncated: first ${max} of ${text.length} characters shown]`;
}

export function truncateTail(text: string, max = UPSTREAM_MAX_CHARS): string {
  if (text.length <= max) return text;
  return `[truncated: last ${max} of ${text.length} characters shown]\n${text.slice(-max)}`;
}

const BLOCK_TAG_LINE = /^([ \t]*)<(\/?(?:upstream-results|memory-context)[ \t]*)>([ \t]*)$/gm;

// Entry text is untrusted agent output; a bare tag line would close or open a block early.
export function escapeBlockTags(text: string): string {
  return text.replace(BLOCK_TAG_LINE, "$1&lt;$2&gt;$3");
}

function renderEntry(entry: UpstreamEntry): string {
  const header = `### task_id: ${entry.task_id} | agent: ${entry.agent ?? "unknown"} | status: ${entry.status}`;
  if (entry.result) {
    return `${header}\nresult:\n${escapeBlockTags(truncateHead(entry.result))}`;
  }
  if (entry.output) {
    return `${header}\nresult (tool-output tail, no final result recorded):\n${escapeBlockTags(truncateTail(entry.output))}`;
  }
  return `${header}\nresult: (no result recorded)`;
}

export function buildUpstreamBlock(entries: UpstreamEntry[]): string {
  if (entries.length === 0) return "";
  return [UPSTREAM_OPEN, entries.map(renderEntry).join("\n\n"), UPSTREAM_CLOSE].join("\n");
}

export function insertUpstreamBlock(prompt: string, block: string): string {
  if (!block) return prompt;
  if (prompt.startsWith(MEMORY_OPEN)) {
    const end = prompt.indexOf(MEMORY_CLOSE);
    if (end !== -1) {
      const head = prompt.slice(0, end + MEMORY_CLOSE.length);
      const rest = prompt.slice(end + MEMORY_CLOSE.length).replace(/^\n+/, "");
      return `${head}\n\n${block}\n\n${rest}`;
    }
  }
  return `${block}\n\n${prompt}`;
}
