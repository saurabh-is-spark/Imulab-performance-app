// Shared by Expo build configuration and runtime provider selection.
// Validate raw configuration before any device/Metro URL rewriting.

/** @typedef {'demo' | 'production'} RuntimeMode */
/** @typedef {'http' | 'mock' | 'hybrid'} BackendMode */
/**
 * @param {string | undefined} raw
 * @param {RuntimeMode} mode
 * @returns {string}
 */
function validateOrigin(raw, mode) {
  const value = raw?.trim() ?? '';
  const invalid = () => new Error('IMULAB requires a valid API origin for the selected backend.');
  if (!/^https?:\/\/[^/]/.test(value) || /[\\\s]/.test(value)) throw invalid();
  let url;
  try { url = new URL(value); } catch { throw invalid(); }
  if (!url.hostname || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw invalid();
  if (mode === 'production') {
    const host = url.hostname.toLowerCase();
    const loopback = host === 'localhost' || host.endsWith('.localhost') ||
      /^(127\.|0\.)/.test(host) || host === '[::1]' || host === '[::]' ||
      /^\[::ffff:(7f[0-9a-f]{2}:|0:)/.test(host);
    if (url.protocol !== 'https:' || loopback) {
      throw new Error('Production requires a non-loopback HTTPS API origin.');
    }
  }
  return url.origin;
}

/**
 * @param {{runtimeMode?: string, backendMode?: string, apiBaseUrl?: string,
 * garminBaseUrl?: string, buildProfile?: string}} input
 * @returns {{runtimeMode: RuntimeMode, backendMode: BackendMode, baseUrl: string}}
 */
function validateClientBackend(input) {
  const mode = input.runtimeMode?.trim();
  const backend = input.backendMode?.trim();
  if (mode !== 'demo' && mode !== 'production') {
    throw new Error('EXPO_PUBLIC_IMULAB_RUNTIME_MODE must be explicitly set to demo or production.');
  }
  if (backend !== 'http' && backend !== 'mock' && backend !== 'hybrid') {
    throw new Error('EXPO_PUBLIC_IMULAB_BACKEND must be explicitly set to http, mock or hybrid.');
  }
  if (input.buildProfile === 'production' && mode !== 'production') {
    throw new Error('The production build profile cannot use demo mode.');
  }
  if (mode === 'production' && backend !== 'http') {
    throw new Error('Production requires the HTTP backend; demo providers are unavailable.');
  }
  const baseUrl = backend === 'mock' ? '' : validateOrigin(
    backend === 'http' ? input.apiBaseUrl : input.garminBaseUrl, mode
  );
  return Object.freeze({ runtimeMode: mode, backendMode: backend, baseUrl });
}

module.exports = { validateClientBackend };
