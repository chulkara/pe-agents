// Where the fictional demo runs: a page served from this computer (the dev server and the tests). Never kalling.co
// or any other deployed address, so demo-only shortcuts (such as the email-only owner sign-in) never reach real users.
export function demoHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(h) || h.endsWith('.localhost') || h.endsWith('.test');
}

/** The invitation an owner route should act on. A browser-local demo invitation means nothing to the real portal, so on
 *  a deployed address it is dropped, whether it came from the link or from an earlier visit, and can never stand in
 *  the way of the owner's own portals. */
export function ownerInviteToken(token: string, onDemoHost: boolean, isLocalInvite: (t: string) => boolean): string {
  return token && !onDemoHost && isLocalInvite(token) ? '' : token;
}
