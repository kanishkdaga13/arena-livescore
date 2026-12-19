/** Where browsers receive push messages: Chrome, Edge, Firefox and Safari each use their maker's service. */
const SERVICES = ["googleapis.com", "google.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"];

/**
 * The server later sends messages to whatever address a browser registers here, so accept only
 * real push services. Otherwise anyone could make the server call an address of their choice.
 */
export function isPushEndpoint(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port, username } = new URL(endpoint);
  return protocol === "https:" && !port && !username && SERVICES.some((s) => hostname === s || hostname.endsWith(`.${s}`));
}
