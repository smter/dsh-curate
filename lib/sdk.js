/**
 * Text surgery over the official PTC SDK section.
 *
 * The official registry renders every program binding into one section and
 * exposes no reader for the binding definitions. Disclosure therefore edits the
 * rendered declaration text: the model sees a curated SDK while the retained
 * runtime still binds every tool.
 */

export const NAME_ONLY_HEADER = 'Name-only bindings. Call curate_describe for a declaration before using one:'

/** @param {string} name - binding name. @returns {string} one plain-text bullet ending in a newline. */
export function nameOnlyLine(name) {
  return '- ' + name + '\n'
}

const ARGS_OPEN = 'interface ToolArgsMap {'
const OUT_OPEN = 'interface ToolOutputMap {'

function closeBraceAt(text, from) {
  const index = text.indexOf('\n}', from)
  return index === -1 ? -1 : index
}

function unquoteKey(raw) {
  const match = /^["'](.*)["']$/.exec(raw)
  return match === null ? raw : match[1]
}

function countBraces(line, state = { inBlock: false }) {
  let delta = 0
  let quote
  let escaped = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    const next = line[index + 1]
    if (state.inBlock) {
      if (character === '*' && next === '/') { state.inBlock = false; index += 1 }
      continue
    }
    if (escaped) { escaped = false; continue }
    if (character === '\\') { escaped = true; continue }
    if (quote !== undefined) { if (character === quote) quote = undefined; continue }
    if (character === '/' && next === '*') { state.inBlock = true; index += 1; continue }
    if (character === '/' && next === '/') break
    if (character === '"' || character === "'" || character === '`') { quote = character; continue }
    if (character === '{') delta += 1
    else if (character === '}') delta -= 1
  }
  return delta
}

function commentText(lines) {
  return lines
    .map(line => line.replace(/^\s*\/\*\*?/, '').replace(/\*\/\s*$/, '').replace(/^\s*\*\s?/, '').trim())
    .filter(line => line.length > 0)
    .join('\n')
}

export function summarizeBlock(block, description) {
  const firstLine = description.split('\n').find(line => line.trim().length > 0)
  if (firstLine === undefined) return block
  const summary = firstLine.trim()
  const clipped = summary.length > 96 ? summary.slice(0, 95) + '…' : summary
  const lines = block.split('\n')
  const start = lines.findIndex(line => /^\s*\/\*\*/.test(line))
  if (start === -1) return block
  let end = start
  while (end < lines.length && !/\*\/\s*$/.test(lines[end])) end += 1
  if (end >= lines.length) return block
  const indent = /^\s*/.exec(lines[start])[0]
  const replacement = indent + '/** ' + clipped + ' */'
  if (lines[start] === replacement && end === start) return block
  return [...lines.slice(0, start), replacement, ...lines.slice(end + 1)].join('\n')
}

function entryKey(line) {
  const match = /^  ("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[A-Za-z_$][\w$]*): /.exec(line)
  return match === null ? undefined : { key: match[1], name: unquoteKey(match[1]) }
}

function isCommentLine(line) {
  return /^  \/\*\*/.test(line) || /^   \*/.test(line) || /^   \*\//.test(line)
}

function finishEntry(current) {
  return {
    name: current.name,
    key: current.key,
    description: current.description,
    block: current.block.join('\n'),
    args: current.block.slice(current.commentCount).join('\n'),
    output: current.output,
  }
}

function parseArgs(body) {
  const entries = []
  const issues = []
  let comment = []
  let current
  for (const line of body.split('\n')) {
    if (current === undefined) {
      if (line.trim().length === 0) { comment = []; continue }
      if (isCommentLine(line)) { comment.push(line); continue }
      const parsed = entryKey(line)
      if (parsed === undefined) { issues.push('unrecognized argument line: ' + line.trim()); comment = []; continue }
      current = {
        name: parsed.name,
        key: parsed.key,
        description: commentText(comment),
        block: [...comment, line],
        commentCount: comment.length,
        depth: 0,
        braces: { inBlock: false },
      }
      current.depth = countBraces(line, current.braces)
      comment = []
      if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
        entries.push(finishEntry(current))
        current = undefined
      }
      continue
    }
    current.block.push(line)
    current.depth += countBraces(line, current.braces)
    if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
      entries.push(finishEntry(current))
      current = undefined
    }
  }
  if (current !== undefined) {
    issues.push('unterminated argument entry: ' + current.name)
    entries.push(finishEntry(current))
  }
  return { entries, issues }
}

function parseOutput(body) {
  const outputs = new Map()
  const issues = []
  let current
  for (const line of body.split('\n')) {
    if (current === undefined) {
      const match = /^  ("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[A-Za-z_$][\w$]*): (.*)$/.exec(line)
      if (match === null) {
        if (line.trim().length > 0) issues.push('unrecognized output line: ' + line.trim())
        continue
      }
      current = {
        key: match[1],
        name: unquoteKey(match[1]),
        lines: [line],
        textLines: [match[2]],
        depth: 0,
        braces: { inBlock: false },
      }
      current.depth = countBraces(line, current.braces)
      if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
        outputs.set(current.name, { key: current.key, text: current.textLines.join('\n').replace(/;$/, ''), line: current.lines.join('\n') })
        current = undefined
      }
      continue
    }
    current.lines.push(line)
    current.textLines.push(line)
    current.depth += countBraces(line, current.braces)
    if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
      outputs.set(current.name, { key: current.key, text: current.textLines.join('\n').replace(/;$/, ''), line: current.lines.join('\n') })
      current = undefined
    }
  }
  if (current !== undefined) {
    issues.push('unterminated output entry: ' + current.name)
    outputs.set(current.name, { key: current.key, text: current.textLines.join('\n').replace(/;$/, ''), line: current.lines.join('\n') })
  }
  return { outputs, issues }
}

/**
 * Split one rendered SDK section into reusable declaration entries.
 * @param {string} text - the `tools:sdk` section text.
 * @returns {object|undefined} parsed pieces, or undefined when the shape is unknown.
 */
export function parseSdk(text) {
  if (typeof text !== 'string') return undefined
  const argsIndex = text.indexOf(ARGS_OPEN)
  if (argsIndex === -1) return undefined
  const argsClose = closeBraceAt(text, argsIndex + ARGS_OPEN.length)
  if (argsClose === -1) return undefined
  const outIndex = text.indexOf(OUT_OPEN, argsClose)
  if (outIndex === -1) return undefined
  const outClose = closeBraceAt(text, outIndex + OUT_OPEN.length)
  if (outClose === -1) return undefined

  const argsBody = text.slice(argsIndex + ARGS_OPEN.length, argsClose)
  const outBody = text.slice(outIndex + OUT_OPEN.length, outClose)
  const parsedArgs = parseArgs(argsBody)
  const parsedOutputs = parseOutput(outBody)
  const entries = parsedArgs.entries
  const outputs = parsedOutputs.outputs
  const issues = [...parsedArgs.issues, ...parsedOutputs.issues]
  const before = text.slice(0, argsIndex)
  const after = text.slice(outClose + 2)
  for (const marker of ['## Writing code for run_code', 'Program-only SDK bindings:', '```ts']) {
    if (!before.includes(marker)) issues.push('missing SDK preamble marker: ' + marker)
  }
  for (const marker of ['type ToolName = keyof ToolOutputMap', 'declare const tools:', '```']) {
    if (!after.includes(marker)) issues.push('missing SDK tail marker: ' + marker)
  }

  return {
    before,
    between: text.slice(argsClose + 2, outIndex),
    after,
    complete: issues.length === 0,
    issues,
    entries: entries.map(entry => {
      const output = outputs.get(entry.name)
      return {
        name: entry.name,
        key: entry.key,
        description: entry.description,
        block: entry.block,
        args: entry.args,
        output: output === undefined ? 'unknown' : output.text,
        outputLine: output === undefined ? undefined : output.line,
      }
    }),
  }
}

function withoutBashExample(before) {
  const marker = ' When no separate `bash` schema is supplied'
  const start = before.indexOf(marker)
  if (start === -1) return before
  const afterSentence = before.indexOf('\n\n', start)
  if (afterSentence === -1) return before.slice(0, start)
  const codeStart = afterSentence + 2
  if (!before.startsWith('`run_code(', codeStart)) return before.slice(0, start) + before.slice(afterSentence)
  const afterCode = before.indexOf('\n\n', codeStart)
  return afterCode === -1 ? before.slice(0, start) : before.slice(0, start) + before.slice(afterCode)
}

function withoutReadExample(before) {
  const example = "; for example, `inspect(await tools.read({ file_path: 'README.md' }))` prints its line-numbered content."
  return before.includes(example) ? before.replace(example, '.') : before
}

function renderPreamble(before, typed) {
  let text = before
  const typedNames = new Set(typed.map(entry => entry.name))
  if (!typedNames.has('bash')) {
    text = withoutBashExample(text)
    if (text.includes('tools.bash')) throw new Error('SDK preamble still references hidden bash binding')
  }
  if (!typedNames.has('read')) {
    text = withoutReadExample(text)
    if (text.includes('tools.read')) throw new Error('SDK preamble still references hidden read binding')
  }
  return text
}

/**
 * Rebuild one SDK section with selected declarations removed or summarized.
 * @param {object} parsed - result of {@link parseSdk}.
 * @param {ReadonlySet<string>|readonly string[]} hidden - declaration names to omit.
 * @param {ReadonlySet<string>|readonly string[]} [summarized] - names whose JSDoc collapses to one line.
 * @param {ReadonlySet<string>|readonly string[]} [nameOnly] - names listed without a TypeScript declaration.
 * @returns {string} the rebuilt section text.
 */
export function renderSdk(parsed, hidden, summarized = [], nameOnly = []) {
  if (parsed.complete !== true) {
    throw new Error('SDK section format is not fully understood: ' + (parsed.issues?.join('; ') || 'parser did not confirm coverage'))
  }
  const blocked = hidden instanceof Set ? hidden : new Set(hidden)
  const compact = summarized instanceof Set ? summarized : new Set(summarized)
  const named = nameOnly instanceof Set ? nameOnly : new Set(nameOnly)
  const kept = parsed.entries.filter(entry => !blocked.has(entry.name))
  const typed = kept.filter(entry => !named.has(entry.name))
  const namedEntries = kept.filter(entry => named.has(entry.name))
  const args = typed
    .map(entry => compact.has(entry.name) ? summarizeBlock(entry.block, entry.description) : entry.block)
    .join('\n')
  const outputs = typed
    .filter(entry => entry.outputLine !== undefined)
    .map(entry => entry.outputLine)
    .join('\n')
  const before = renderPreamble(parsed.before, typed)
  const listed = namedEntries.length === 0
    ? ''
    : '\n\n' + NAME_ONLY_HEADER + '\n' + namedEntries.map(entry => nameOnlyLine(entry.name)).join('')
  return before
    + ARGS_OPEN + (args.length === 0 ? '' : '\n' + args + '\n') + '}'
    + parsed.between
    + OUT_OPEN + (outputs.length === 0 ? '' : '\n' + outputs + '\n') + '}'
    + parsed.after
    + listed
}
