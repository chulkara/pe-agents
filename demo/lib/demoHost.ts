// Where the fictional demo runs: a page served from this computer (the dev server and the tests). Never kalling.co
// or any other deployed address, so demo-only shortcuts (such as the email-only owner sign-in) never reach real users.
export function demoHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(h) || h.endsWith('.localhost') || h.endsWith('.test');
}
