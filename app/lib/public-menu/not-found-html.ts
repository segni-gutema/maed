import {
  MISSING_BODY,
  MISSING_TITLE,
  POWERED_BY,
  UNAVAILABLE_BODY,
  UNAVAILABLE_TITLE,
} from "./copy";

export type MenuNotFoundKind = "unavailable" | "missing";

const MARK = `<svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="5" y="5" width="38" height="38" rx="12" fill="#FDEDE8"/><path d="M12 19h24M15 19v14c0 3 2 5 5 5h8c3 0 5-2 5-5V19" stroke="#B93A1D" stroke-width="3" stroke-linecap="round"/><path d="M19 11c1.5 2 3 3 5 3s3.5-1 5-3" stroke="#B93A1D" stroke-width="3" stroke-linecap="round"/></svg>`;

/**
 * Proxy serves these responses so a 404 status is set before streaming starts.
 * Next.js `notFound()` after a dynamic param streams a 200 in Cache Components.
 */
export function menuNotFoundDocument(kind: MenuNotFoundKind): string {
  const title = kind === "unavailable" ? UNAVAILABLE_TITLE : MISSING_TITLE;
  const body = kind === "unavailable" ? UNAVAILABLE_BODY : MISSING_BODY;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${title} | maed</title>
<style>
:root{color-scheme:light}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#fffbf5;color:#1f1a17}
main{max-width:34rem;min-height:100svh;margin:0 auto;padding:3rem 1.25rem 1.5rem;display:flex;flex-direction:column;justify-content:center;gap:1.25rem}
.mark{display:flex;align-items:center;gap:.5rem;font-family:Georgia,serif;font-size:1.5rem;font-weight:700;color:#1f1a17}
h1{font-family:Georgia,serif;font-size:clamp(1.75rem,6vw,2.25rem);line-height:1.15;margin:0}
p{font-size:1rem;line-height:1.6;color:#5c4b42;margin:0}
footer{padding:1.25rem;text-align:center;font-size:.875rem;color:#5c4b42;border-top:1px solid #eadfd6}
a{color:#b93a1d;min-height:44px;display:inline-flex;align-items:center;text-decoration:none}
a:focus-visible{outline:2px solid #b93a1d;outline-offset:2px}
</style>
</head>
<body>
<main>
<div class="mark">${MARK}<span>maed</span></div>
<h1>${title}</h1>
<p>${body}</p>
</main>
<footer>${POWERED_BY}</footer>
</body>
</html>`;
}
