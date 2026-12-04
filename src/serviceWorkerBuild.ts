import { transformWithOxc } from 'vite'

/**
 * Turns src/service-worker.ts into the plain script that is served as sw.js: the type-only
 * header is removed, the placeholders are replaced and the types are stripped. Shared by the
 * build (vite.config.ts) and the service worker tests so that both run the same preparation.
 */
export const prepareServiceWorker = async (
  source: string,
  { appVersion, baseUrl }: { appVersion: string; baseUrl: string },
) => {
  const prepared = source
    .replace(/^.*<reference lib="webworker".*$/m, '')
    .replace(/^export {}\n/m, '')
    .replaceAll('__APP_VERSION__', appVersion)
    .replaceAll('__BASE_URL__', baseUrl)
  const result = await transformWithOxc(prepared, 'service-worker.ts', {})
  return result.code
}
