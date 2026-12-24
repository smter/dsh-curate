/**
 * Test helper: render a `tools:sdk` section in the DSH 0.4.0-alpha.1 shape.
 * Mirrors renderToolsSdk from @deepseek-ai/dsh-tool-registry-ptc for fixtures the
 * real renderer does not conveniently produce (exotic names, empty descriptions,
 * REPL/script program formats, nested types).
 */

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

const PROGRAM_DESCRIPTION = {
  'function-body': 'the body of an async TypeScript function (erasable syntax only — no `enum` or namespaces; type annotations are advisory, the code runs type-stripped)',
  repl: 'the program to execute',
  script: 'the program to execute',
  'scoped-repl': 'the program to execute',
}

export const PREAMBLE_FENCE_BODY = [
  'type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }',
  'declare class Image { private constructor(); readonly attachmentId: string; readonly path: string; readonly width: number; readonly height: number; }',
  'declare function inspect(...values: unknown[]): void;',
  ['declare class ToolCallError extends Error {', '  readonly name: "ToolCallError";', '  readonly toolName: string;', '}'].join('\n'),
].join('\n\n')

const BASH_EXAMPLE = " When no separate `bash` schema is supplied, invoke a declared `bash` binding inside `run_code`:\n\n`run_code({ code: \"inspect(await tools.bash({ description: 'Show current directory', command: 'pwd' }))\", description: \"Show current directory\" })`"

const PROGRAM_INSTRUCTIONS = [
  'Inside the program:',
  '',
  '- Call tools as `await tools.name(args)` — quoted access for exotic names: `tools["my-tool"](args)`. Every call resolves to its declared value, which may be an Image. Tool arguments must be lossless JSON.',
  '- A FAILED tool call rejects with `ToolCallError`, whose `toolName` identifies the failed tool and whose `message` is human-readable — `try/catch` it to handle and continue.',
  '- Independent read-only calls MAY overlap under `Promise.all` (safe calls run concurrently; mutating calls run alone, in submission order). Sequence dependent work with `await`.',
  '- Show selected values and images with `inspect(...values)`; every other intermediate result stays out of the conversation, so extract just what you need.',
  "- Inspecting a tool result directly shows the text that tool call returns; for example, `inspect(await tools.read({ file_path: 'README.md' }))` prints its line-numbered content.",
  '',
  'Program-only SDK bindings:',
].join('\n')

function collapseProse(text) {
  return text.replace(/\s+/g, ' ').trim()
}

export function buildSdkText({ tools = [], programFormat = 'function-body', bashExample = false } = {}) {
  const programDescription = PROGRAM_DESCRIPTION[programFormat] ?? PROGRAM_DESCRIPTION['function-body']
  const instructions = [
    '## Writing code for run_code',
    '',
    `\`run_code\` takes two required arguments: \`code\`, ${programDescription}, and \`description\`, a short summary of what the program does. The declarations below are SDK bindings for this program. A declaration does not make its name a directly callable tool; only names supplied as separate tool schemas may be called directly.`,
  ].join('\n')
  const sorted = [...tools].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  const blocks = ['```ts\n' + PREAMBLE_FENCE_BODY + '\n```', ...sorted.map(tool => {
    const name = tool.name
    const binding = tool.binding ?? (IDENTIFIER.test(name) ? 'tools.' + name : 'tools[' + JSON.stringify(name) + ']')
    const heading = `Available \`run_code\` tool \`${collapseProse(name).replaceAll('`', '\\`')}\`:`
    const description = collapseProse(tool.description ?? '').replace(/^(?:#|```)/, '\\$&')
    const signature = '```ts\n' + binding + ': (args: ' + tool.args + ') => Promise<' + tool.output + '>\n```'
    return description.length > 0 ? `${heading}\n\n${description}\n${signature}` : `${heading}\n${signature}`
  })]
  return `${instructions}${bashExample ? BASH_EXAMPLE : ''}\n\n${PROGRAM_INSTRUCTIONS}\n\n${blocks.join('\n\n')}`
}
