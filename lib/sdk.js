/**
 * Text surgery over the official PTC SDK section.
 *
 * The official registry renders every program binding into one section and
 * exposes no reader for the binding definitions. Disclosure therefore edits the
 * rendered declaration text: the model sees a curated SDK while the retained
 * runtime still binds every tool.
 */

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

function countBraces(line) {
  let delta = 0
  let quote
  let escaped = false
  for (const character of line) {
    if (escaped) { escaped = false; continue }
    if (character === '\\') { escaped = true; continue }
    if (quote !== undefined) { if (character === quote) quote = undefined; continue }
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
  let comment = []
  let current
  for (const line of body.split('\n')) {
    if (current === undefined) {
      if (line.trim().length === 0) { comment = []; continue }
      if (isCommentLine(line)) { comment.push(line); continue }
      const parsed = entryKey(line)
      if (parsed === undefined) { comment = []; continue }
      current = {
        name: parsed.name,
        key: parsed.key,
        description: commentText(comment),
        block: [...comment, line],
        commentCount: comment.length,
        depth: countBraces(line),
      }
      comment = []
      if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
        entries.push(finishEntry(current))
        current = undefined
      }
      continue
    }
    current.block.push(line)
    current.depth += countBraces(line)
    if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
      entries.push(finishEntry(current))
      current = undefined
    }
  }
  if (current !== undefined) entries.push(finishEntry(current))
  return entries
}

function parseOutput(body) {
  const outputs = new Map()
  let current
  for (const line of body.split('\n')) {
    if (current === undefined) {
      const match = /^  ("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[A-Za-z_$][\w$]*): (.*)$/.exec(line)
      if (match === null) continue
      current = {
        key: match[1],
        name: unquoteKey(match[1]),
        lines: [line],
        textLines: [match[2]],
        depth: countBraces(line),
      }
      if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
        outputs.set(current.name, { key: current.key, text: current.textLines.join('\n').replace(/;$/, ''), line: current.lines.join('\n') })
        current = undefined
      }
      continue
    }
    current.lines.push(line)
    current.textLines.push(line)
    current.depth += countBraces(line)
    if (current.depth <= 0 && line.trimEnd().endsWith(';')) {
      outputs.set(current.name, { key: current.key, text: current.textLines.join('\n').replace(/;$/, ''), line: current.lines.join('\n') })
      current = undefined
    }
  }
  if (current !== undefined) {
    outputs.set(current.name, { key: current.key, text: current.textLines.join('\n').replace(/;$/, ''), line: current.lines.join('\n') })
  }
  return outputs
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
  const entries = parseArgs(argsBody)
  const outputs = parseOutput(outBody)

  return {
    before: text.slice(0, argsIndex),
    between: text.slice(argsClose + 2, outIndex),
    after: text.slice(outClose + 2),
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

/**
 * Rebuild one SDK section with selected declarations removed or summarized.
 * @param {object} parsed - result of {@link parseSdk}.
 * @param {ReadonlySet<string>|readonly string[]} hidden - declaration names to omit.
 * @param {ReadonlySet<string>|readonly string[]} [summarized] - names whose JSDoc collapses to one line.
 * @returns {string} the rebuilt section text.
 */
export function renderSdk(parsed, hidden, summarized = []) {
  const blocked = hidden instanceof Set ? hidden : new Set(hidden)
  const compact = summarized instanceof Set ? summarized : new Set(summarized)
  const kept = parsed.entries.filter(entry => !blocked.has(entry.name))
  const args = kept
    .map(entry => compact.has(entry.name) ? summarizeBlock(entry.block, entry.description) : entry.block)
    .join('\n')
  const outputs = kept
    .filter(entry => entry.outputLine !== undefined)
    .map(entry => entry.outputLine)
    .join('\n')
  return parsed.before
    + ARGS_OPEN + (args.length === 0 ? '' : '\n' + args + '\n') + '}'
    + parsed.between
    + OUT_OPEN + (outputs.length === 0 ? '' : '\n' + outputs + '\n') + '}'
    + parsed.after
}
