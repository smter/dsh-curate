/**
 * Text surgery over the official PTC SDK section.
 *
 * The official registry renders the SDK bindings into one prompt section and
 * exposes no reader for the binding definitions. Disclosure therefore edits the
 * rendered declaration text: the model sees a curated SDK while the retained
 * runtime still binds every tool.
 *
 * DSH 0.4 renders the section as a shared preamble code block followed by one
 * subsection per tool:
 *
 *   Available `run_code` tool `<name>`:
 *
 *   <one-line description>
 *   ```ts
 *   tools.<name>: (args: <params>) => Promise<<output>>
 *   ```
 *
 * The parser accounts for every preamble declaration and every tool subsection
 * before it returns `complete: true`; an unknown or partial shape is reported
 * and never rendered over the official text.
 */

export const NAME_ONLY_HEADER = 'Name-only bindings. Call curate_describe for a declaration before using one:'

/** @param {string} name - binding name. @returns {string} one plain-text bullet ending in a newline. */
export function nameOnlyLine(name) {
  return '- ' + name + '\n'
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const PROGRAM_MARKER = 'Program-only SDK bindings:'
const PREAMBLE_MARKERS = [
  '## Writing code for run_code',
  'Program-only SDK bindings:',
  'type JsonValue',
  'declare class Image',
  'declare function inspect',
  'declare class ToolCallError',
]
const LEGACY_MARKERS = ['interface ToolArgsMap', 'interface ToolOutputMap', 'declare const tools:']
const HEADING_PREFIX = 'Available `run_code` tool `'
const HEADING_SUFFIX = '`:'
const ARGS_PREFIX = ': (args: '
const PROMISE_PREFIX = ') => Promise<'
const FENCE_OPEN = '```ts'
const FENCE_CLOSE = '```'

/** @param {string} name - tool name. @returns {string} the `tools` binding expression for it. */
export function bindingFor(name) {
  return IDENTIFIER.test(name) ? 'tools.' + name : 'tools[' + JSON.stringify(name) + ']'
}

function collapseProse(text) {
  return text.replace(/\s+/g, ' ').trim()
}

function unescapeBackticks(text) {
  return text.replaceAll('\\`', '`')
}

/** @param {string} line @returns {string|undefined} the unescaped tool name of a section heading. */
function headingNameOf(line) {
  if (!line.startsWith(HEADING_PREFIX) || !line.endsWith(HEADING_SUFFIX)) return undefined
  const end = line.length - HEADING_SUFFIX.length
  if (end < HEADING_PREFIX.length) return undefined
  return unescapeBackticks(line.slice(HEADING_PREFIX.length, end))
}

function unescapeDescription(text) {
  return text.replace(/^\\(?=#|```)/, '')
}

function escapeDescription(text) {
  return text.replace(/^(?:#|```)/, '\\$&')
}

function clipSummary(description) {
  const firstLine = description.split('\n').find(line => line.trim().length > 0)
  if (firstLine === undefined) return description
  const summary = firstLine.trim()
  return summary.length > 96 ? summary.slice(0, 95) + '…' : summary
}

function descriptionLineIndex(lines) {
  if (lines.length < 2) return -1
  if (lines[1] === FENCE_OPEN) return -1
  if (lines[1] === '') {
    const third = lines[2]
    if (third === undefined || third === FENCE_OPEN || third.startsWith(FENCE_CLOSE)) return -1
    return 2
  }
  if (lines[1].startsWith(FENCE_CLOSE)) return -1
  return 1
}

/**
 * Replace one tool subsection's description paragraph with a clipped single
 * line while keeping its heading and TypeScript signature intact.
 * @param {object} entry - parsed SDK entry.
 * @returns {string} the summarized subsection.
 */
export function summarizeEntry(entry) {
  const block = typeof entry?.block === 'string' ? entry.block : ''
  if (block.length === 0) return block
  const description = typeof entry?.description === 'string' ? entry.description : ''
  if (description.trim().length === 0) return block
  const rendered = escapeDescription(clipSummary(description))
  const lines = block.split('\n')
  const index = descriptionLineIndex(lines)
  if (index === -1 || lines[index] === rendered) return block
  return [...lines.slice(0, index), rendered, ...lines.slice(index + 1)].join('\n')
}

/**
 * Compatibility wrapper around {@link summarizeEntry} for callers that only
 * hold a raw subsection block and its description text.
 * @param {string} block - raw tool subsection.
 * @param {string} description - tool description.
 * @returns {string} the summarized subsection.
 */
export function summarizeBlock(block, description) {
  return summarizeEntry({ block, description })
}

function splitLinesWithOffsets(text) {
  const lines = []
  let start = 0
  for (;;) {
    const newline = text.indexOf('\n', start)
    if (newline === -1) {
      lines.push({ text: text.slice(start), start })
      return lines
    }
    lines.push({ text: text.slice(start, newline), start })
    start = newline + 1
  }
}

function skipQuoted(text, start) {
  const quote = text[start]
  let index = start + 1
  while (index < text.length) {
    const character = text[index]
    if (character === '\\') { index += 2; continue }
    if (character === quote) return index + 1
    index += 1
  }
  return -1
}

/** Find the top-level `) => Promise<` that separates parameters from the return type. */
function findSignatureSeparator(body, start) {
  let depth = 0
  let index = start
  while (index < body.length) {
    const character = body[index]
    if (character === '/' && body[index + 1] === '*') {
      const end = body.indexOf('*/', index + 2)
      if (end === -1) return -1
      index = end + 2
      continue
    }
    if (character === '/' && body[index + 1] === '/') {
      const newline = body.indexOf('\n', index + 2)
      index = newline === -1 ? body.length : newline + 1
      continue
    }
    if (character === '"' || character === "'" || character === '`') {
      const next = skipQuoted(body, index)
      if (next === -1) return -1
      index = next
      continue
    }
    if (character === '{' || character === '(' || character === '[') { depth += 1; index += 1; continue }
    if (character === '}' || character === ']') {
      if (depth === 0) return -1
      depth -= 1
      index += 1
      continue
    }
    if (character === ')') {
      if (depth === 0) return body.startsWith(PROMISE_PREFIX, index) ? index : -1
      depth -= 1
      index += 1
      continue
    }
    index += 1
  }
  return -1
}

function parseBinding(body) {
  if (body.startsWith('tools.')) {
    const match = /^tools\.([A-Za-z_$][A-Za-z0-9_$]*)/.exec(body)
    if (match === null) return undefined
    return { binding: match[0], name: match[1], end: match[0].length }
  }
  if (body.startsWith('tools[')) {
    const quoteIndex = 'tools['.length
    if (body[quoteIndex] !== '"') return undefined
    const after = skipQuoted(body, quoteIndex)
    if (after === -1 || body[after] !== ']') return undefined
    let name
    try {
      name = JSON.parse(body.slice(quoteIndex, after))
    } catch {
      return undefined
    }
    if (typeof name !== 'string') return undefined
    return { binding: body.slice(0, after + 1), name, end: after + 1 }
  }
  return undefined
}

function parseSignature(rawBody, headingName) {
  const body = rawBody.trimEnd()
  const parsedBinding = parseBinding(body)
  if (parsedBinding === undefined) {
    return {
      issues: ['unrecognized SDK signature binding for ' + headingName],
      name: headingName,
      binding: bindingFor(headingName),
      args: '',
      output: 'unknown',
    }
  }
  const { binding, name, end } = parsedBinding
  const issues = []
  if (name !== headingName && collapseProse(name) !== headingName) {
    issues.push('SDK tool heading does not match its binding: ' + headingName + ' vs ' + name)
  }
  if (!body.startsWith(ARGS_PREFIX, end)) {
    issues.push('missing `(args: ...) => Promise<...>` signature for ' + name)
    return { issues, name, binding, args: '', output: 'unknown' }
  }
  const paramsStart = end + ARGS_PREFIX.length
  const split = findSignatureSeparator(body, paramsStart)
  if (split === -1 || !body.endsWith('>')) {
    issues.push('cannot split arguments and return type for ' + name)
    return { issues, name, binding, args: body.slice(paramsStart), output: 'unknown' }
  }
  const outStart = split + PROMISE_PREFIX.length
  if (outStart >= body.length - 1) {
    issues.push('empty return type for ' + name)
    return { issues, name, binding, args: body.slice(paramsStart, split), output: 'unknown' }
  }
  return {
    issues,
    name,
    binding,
    args: body.slice(paramsStart, split),
    output: body.slice(outStart, body.length - 1),
  }
}

function findHeadingLine(lines, from) {
  for (let index = from; index < lines.length; index += 1) {
    if (headingNameOf(lines[index].text) !== undefined) return index
  }
  return -1
}

function findNextNonBlank(lines, from) {
  for (let index = from; index < lines.length; index += 1) {
    if (lines[index].text.trim().length > 0) return index
  }
  return -1
}

function entryFromSection({ headingName, description, block, body }) {
  const signature = parseSignature(body, headingName)
  return {
    entry: {
      name: signature.name,
      binding: signature.binding,
      description,
      args: signature.args,
      output: signature.output,
      block,
      section: block,
    },
    issues: signature.issues,
  }
}

/**
 * Split one rendered SDK section into reusable per-tool entries.
 * @param {string} text - the `tools:sdk` section text.
 * @returns {object|undefined} parsed pieces, or undefined when the shape is unknown.
 */
export function parseSdk(text) {
  if (typeof text !== 'string') return undefined
  const programIndex = text.indexOf(PROGRAM_MARKER)
  if (programIndex === -1) return undefined
  const afterMarker = text.slice(programIndex + PROGRAM_MARKER.length)
  const openMatch = /^\s*```ts\n/.exec(afterMarker)
  if (openMatch === null) return undefined
  const bodyStart = programIndex + PROGRAM_MARKER.length + openMatch.index + openMatch[0].length
  const closeMatch = /\n```(?=\n|$)/.exec(text.slice(bodyStart))
  if (closeMatch === null) {
    return {
      format: 'sectioned',
      before: text,
      after: '',
      complete: false,
      issues: ['unterminated SDK preamble fence'],
      entries: [],
    }
  }
  const preambleEnd = bodyStart + closeMatch.index
  const fenceEnd = preambleEnd + 1 + FENCE_CLOSE.length
  const preambleBody = text.slice(bodyStart, preambleEnd)
  if (LEGACY_MARKERS.some(marker => preambleBody.includes(marker))) return undefined

  const issues = []
  const before = text.slice(0, fenceEnd)
  // A valid preamble never contains a tool heading. If one appears before the
  // closing fence, the preamble fence was not delimited correctly and the
  // shape is unknown; refusing it prevents swallowing the first tool section.
  if (before.includes(HEADING_PREFIX)) return undefined
  for (const marker of PREAMBLE_MARKERS) {
    if (!before.includes(marker)) issues.push('missing SDK preamble marker: ' + marker)
  }

  const rest = text.slice(fenceEnd)
  const entries = []
  let after = ''
  if (rest.trim().length === 0) {
    after = rest
  } else {
    const lines = splitLinesWithOffsets(rest)
    let leading = 0
    while (leading < lines.length && lines[leading].text.trim() === '') leading += 1
    if (leading !== 2) issues.push('unexpected text between the SDK preamble and the first tool section')
    let index = leading
    let lastBlockEnd = 0
    while (index < lines.length) {
      if (lines[index].text.trim() === '') {
        const next = findNextNonBlank(lines, index)
        if (next === -1) { after = rest.slice(lastBlockEnd); break }
        issues.push('unexpected blank line inside the SDK tool list')
        index = next
        continue
      }
      const headingName = headingNameOf(lines[index].text)
      if (headingName === undefined) {
        issues.push('unrecognized text after the SDK preamble: ' + lines[index].text.trim())
        const next = findHeadingLine(lines, index + 1)
        if (next === -1) { after = rest.slice(lines[index].start); break }
        index = next
        continue
      }
      const headingIndex = index
      let cursor = headingIndex + 1
      let description = ''
      let fenceOpenIndex = -1
      if (cursor >= lines.length) {
        issues.push('SDK tool section is missing a signature fence: ' + headingName)
        lastBlockEnd = rest.length
        break
      }
      if (lines[cursor].text === FENCE_OPEN) {
        fenceOpenIndex = cursor
      } else if (lines[cursor].text === '') {
        const descIndex = cursor + 1
        if (descIndex >= lines.length) {
          issues.push('SDK tool section is missing a signature fence: ' + headingName)
          lastBlockEnd = rest.length
          break
        }
        if (lines[descIndex].text === FENCE_OPEN) {
          fenceOpenIndex = descIndex
        } else if (lines[descIndex].text.startsWith(FENCE_CLOSE)) {
          issues.push('unexpected code fence after SDK tool heading: ' + headingName)
        } else {
          description = unescapeDescription(lines[descIndex].text)
          if (descIndex + 1 < lines.length && lines[descIndex + 1].text === FENCE_OPEN) {
            fenceOpenIndex = descIndex + 1
          } else {
            issues.push('SDK tool description is not followed by a signature fence: ' + headingName)
          }
        }
      } else if (lines[cursor].text.startsWith(FENCE_CLOSE)) {
        issues.push('unexpected code fence after SDK tool heading: ' + headingName)
      } else {
        issues.push('missing blank line after SDK tool heading: ' + headingName)
        description = unescapeDescription(lines[cursor].text)
        if (cursor + 1 < lines.length && lines[cursor + 1].text === FENCE_OPEN) fenceOpenIndex = cursor + 1
        else issues.push('SDK tool description is not followed by a signature fence: ' + headingName)
      }
      if (fenceOpenIndex === -1) {
        const next = findHeadingLine(lines, cursor + 1)
        if (next === -1) { after = rest.slice(lines[headingIndex].start); lastBlockEnd = rest.length; break }
        index = next
        continue
      }
      let closeIndex = fenceOpenIndex + 1
      while (closeIndex < lines.length && lines[closeIndex].text !== FENCE_CLOSE) closeIndex += 1
      if (closeIndex >= lines.length) {
        issues.push('unterminated SDK signature fence: ' + headingName)
        const block = rest.slice(lines[headingIndex].start)
        const body = lines.slice(fenceOpenIndex + 1).map(line => line.text).join('\n')
        const built = entryFromSection({ headingName, description, block, body })
        issues.push(...built.issues)
        entries.push(built.entry)
        lastBlockEnd = rest.length
        break
      }
      const blockEnd = lines[closeIndex].start + lines[closeIndex].text.length
      const block = rest.slice(lines[headingIndex].start, blockEnd)
      const body = lines.slice(fenceOpenIndex + 1, closeIndex).map(line => line.text).join('\n')
      const built = entryFromSection({ headingName, description, block, body })
      issues.push(...built.issues)
      entries.push(built.entry)
      lastBlockEnd = blockEnd
      index = closeIndex + 1
      if (index < lines.length) {
        const next = findNextNonBlank(lines, index)
        if (next === -1) { after = rest.slice(lastBlockEnd); break }
        if (lines[index].text.trim() === '') {
          if (next !== index + 1) issues.push('unexpected blank lines between SDK tool sections')
          index = next
        } else {
          issues.push('missing blank line between SDK tool sections')
        }
      }
    }
  }

  return {
    format: 'sectioned',
    before,
    after,
    complete: issues.length === 0,
    issues,
    entries,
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

function toNameSet(value) {
  return value instanceof Set ? value : new Set(value ?? [])
}

/**
 * Rebuild one SDK section with selected tool subsections removed, summarized,
 * or reduced to a name-only list.
 * @param {object} parsed - result of {@link parseSdk}.
 * @param {ReadonlySet<string>|readonly string[]} hidden - tool names to omit.
 * @param {ReadonlySet<string>|readonly string[]} [summarized] - names whose description collapses to one line.
 * @param {ReadonlySet<string>|readonly string[]} [nameOnly] - names listed without a declaration subsection.
 * @returns {string} the rebuilt section text.
 */
export function renderSdk(parsed, hidden, summarized = [], nameOnly = []) {
  if (parsed?.complete !== true) {
    throw new Error('SDK section format is not fully understood: ' + (parsed?.issues?.join('; ') || 'parser did not confirm coverage'))
  }
  const blocked = toNameSet(hidden)
  const compact = toNameSet(summarized)
  const named = toNameSet(nameOnly)
  const kept = parsed.entries.filter(entry => !blocked.has(entry.name))
  const typed = kept.filter(entry => !named.has(entry.name))
  const namedEntries = kept.filter(entry => named.has(entry.name))
  const preamble = renderPreamble(parsed.before, typed)
  const blocks = typed.map(entry => compact.has(entry.name) ? summarizeEntry(entry) : entry.block)
  const listed = namedEntries.length === 0
    ? ''
    : '\n\n' + NAME_ONLY_HEADER + '\n' + namedEntries.map(entry => nameOnlyLine(entry.name)).join('')
  return preamble
    + (blocks.length === 0 ? '' : '\n\n' + blocks.join('\n\n'))
    + listed
    + (typeof parsed.after === 'string' ? parsed.after : '')
}
