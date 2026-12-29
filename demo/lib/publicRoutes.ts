export const projectPagesRoot = '/pe-agents';

export function siteBase({hostname, pathname}: Pick<Location, 'hostname' | 'pathname'>) {
  return hostname === 'chulkara.github.io' &&
    (pathname === projectPagesRoot || pathname.startsWith(projectPagesRoot + '/')) ? projectPagesRoot : '';
}

export function parsePublicRoute(url: URL) {
  const parts = url.pathname.slice(siteBase(url).length).split('/').filter(Boolean);
  return {
    path: '/' + parts.join('/'),
    parts,
    query: new URLSearchParams(url.search),
    token: new URLSearchParams(url.hash.slice(1)).get('token') || '',
  };
}

export type Route = ReturnType<typeof parsePublicRoute>;

export const fixedPublicPages = ['sell', 'maximize', 'buy', 'plans', 'guide', 'resources', 'press', 'license-check', 'value', 'listings', 'account', 'stories', 'customers', 'how-kalling-works'] as const;
const publicPages = new Set([...fixedPublicPages, 'unsubscribe', 'deal-invite', 'deal-room', 'professional']);

export function legacyPublicTarget(url: URL) {
  if (parsePublicRoute(url).path !== '/') return null;
  if (url.hash === '#sample') return siteBase(url) + '/sample' + url.search;
  if (!url.hash.startsWith('#/')) return null;
  const fragment = url.hash.slice(1);
  const queryStart = fragment.indexOf('?');
  const path = queryStart < 0 ? fragment : fragment.slice(0, queryStart);
  if (path !== '/' && !publicPages.has(path.split('/')[1])) return null;
  const params = new URLSearchParams(url.search);
  const oldParams = new URLSearchParams(queryStart < 0 ? '' : fragment.slice(queryStart + 1));
  const token = oldParams.get('token');
  oldParams.delete('token');
  for (const [key, value] of oldParams) params.set(key, value);
  // Invitation and opt-out tokens stay in the fragment so page requests don't carry them.
  return siteBase(url) + path + (params.size ? '?' + params : '') + (token ? '#token=' + encodeURIComponent(token) : '');
}

export function href(path: string) {
  if (!path.startsWith('/') || /^\/[\\/]/.test(path)) return siteBase(location) + '/';
  return siteBase(location) + path;
}

export function privateHref(hash: string) {
  return href('/') + hash;
}

export function portalApp(url: URL) {
  const {path} = parsePublicRoute(url);
  if (path === '/sample') return 'sample';
  if (path !== '/') return null;
  const hash = url.hash;
  if (/^#sample(?:[/?]|$)/.test(hash)) return 'sample';
  if (/^#(?:owner(?:[/?]|$)|portal=)/.test(hash)) return 'owner';
  if (/^#helper(?:[/?]|$)/.test(hash)) return 'helper';
  if (/^#\/?advisor(?:[/?]|$)/.test(hash)) return 'advisor';
  return null;
}
