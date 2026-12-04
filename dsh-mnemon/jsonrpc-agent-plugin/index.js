/**
 * Host adapter for the dsh-mnemon bundle (see plugin.json "bundle"): a
 * read-only `settings` service, provided inside the plugin's isolated group.
 *
 * dsh-mnemon injects `settings` and uses only `writable`, `configure`,
 * `describe` and `mutate` (dsh-mnemon src/host/config/facade.ts). This runtime
 * has no config editor, so dsh-mnemon already treats settings as read-only and
 * reads its configuration from its own row; the service only has to exist.
 * Change memory settings in plugin.json, not at runtime.
 */

export const name = 'mnemon-host-adapter'
export const provide = ['settings']
export const inject = []

const READ_ONLY_MESSAGE = 'dsh-mnemon: settings are read-only on this Host; change the generated mnemon plugin config instead'

/** The service value; frozen so a caller cannot replace its members. */
export const readOnlySettings = Object.freeze({
  writable: false,
  /** @returns a disposer; there is no settings form to present. */
  configure: () => () => {},
  /** @returns no settings namespaces. */
  describe: () => [],
  /** @throws always, because this Host has no writable settings. */
  async mutate() {
    throw new Error(READ_ONLY_MESSAGE)
  },
})

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - the plugin context.
 */
export function apply(ctx) {
  ctx.provide('settings', readOnlySettings)
}
