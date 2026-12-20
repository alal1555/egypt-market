/**
 * Next.js 16.2 can ignore router.push() query changes in production when the
 * search page was opened with existing search params. Updating history and
 * notifying the client router keeps the URL and results in sync.
 */
export function navigateSearchQuery(href: string) {
  const next = href.startsWith("/search") ? href : `/search${href}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === next) return;
  window.history.pushState(window.history.state, "", next);
  window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
}
