/** The bridge tools Curate itself serves; they must stay visible and are never policy targets. */

export const BRIDGE_NAMES = Object.freeze(['curate_search', 'curate_describe', 'curate_prompt', 'curate_snapshot'])

/** @param {string} name - tool name. @returns {boolean} whether Curate owns this binding. */
export function isBridgeTool(name) {
  return BRIDGE_NAMES.includes(name)
}
