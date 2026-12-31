/**
 * Cross-origin access for the copy of these pages served from GitHub Pages.
 *
 * The teacher's link is https://engmariamnabil06-bit.github.io/ashraf-demo/..., so that page
 * calls this deployment from another origin. Only that origin is allowed; this deployment's
 * own pages are same-origin and need no header. The API reads no cookies and holds no
 * session, so no credentials are allowed or needed.
 */
const ALLOWED = ["https://engmariamnabil06-bit.github.io"];

export function applyCors(req, res) {
  const origin = String(req.headers.origin || "");
  if (ALLOWED.indexOf(origin) !== -1) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  return req.method === "OPTIONS";
}
