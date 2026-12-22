import {
  DIRECTORY_AVAILABLE,
  isDirectoryPath,
} from '../src/lib/site-status.js';
import publishedRoutes from '../src/data/published-routes.json';
import profileRedirects from '../data/profile-redirects.json';

const CANONICAL_HOST = 'gsocorganizations.xyz';
const REDIRECT_HOSTS = new Set([
  `www.${CANONICAL_HOST}`,
  'gsoc-organizations-ael.pages.dev',
]);
const PROFILE_PATHS = new Set(publishedRoutes.profiles);
const LOGO_PATHS = new Set(publishedRoutes.logos);
const PROFILE_REDIRECTS = new Map(
  profileRedirects.map(({ from, to }) => [from, to]),
);
const TAXONOMY_PATHS = new Set(publishedRoutes.taxonomyPages);
const TAXONOMY_REDIRECTS = new Map(
  Object.entries(publishedRoutes.taxonomyRedirects),
);

const NOT_FOUND_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | GSoC Organizations</title>
</head><body><main><h1>That page is not in the archive.</h1>
<p>This address does not belong to the current directory.</p>
<p><a href="/">Browse GSoC Organizations</a> or <a href="/project/#data-sourcing">read about the data</a>.</p>
</main></body></html>`;

// Do not consult ASSETS for withdrawn routes: it can return cached HTML from
// an earlier deployment even after the corresponding source files are gone.
const WITHDRAWAL_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GSoC Organizations</title>
<link rel="icon" href="/brand/gsoc-organizations-favicon.ico">
<style>
body{margin:0;background:#fffaf2;color:#202124;font-family:system-ui,-apple-system,sans-serif}
main{width:min(46rem,calc(100% - 2rem));margin:10vh auto}
.brand{display:flex;align-items:center;gap:1rem;margin-bottom:2rem;color:inherit;text-decoration:none;font-size:clamp(1.1rem,4vw,1.8rem);font-weight:800}
.brand img{width:3rem;height:3rem}
section{background:white;border:1px solid #dadce0;border-radius:14px;padding:clamp(1.5rem,5vw,2.5rem)}
h1{margin:0 0 1rem;font-size:clamp(1.6rem,5vw,2.25rem);line-height:1.2}
p{color:#5f6368;line-height:1.7}nav{display:flex;flex-wrap:wrap;gap:1rem;margin-top:1.5rem}
nav a{color:#a84600;font-weight:650;line-height:1.5}
</style></head><body><main>
<a class="brand" href="/"><img src="/brand/gsoc-organizations-logo.svg" alt=""><span>GSoC Organizations</span></a>
<section aria-labelledby="withdrawal-heading"><h1 id="withdrawal-heading">Directory temporarily unavailable</h1>
<p>The previous directory has been withdrawn while imported data and curation rules are removed. Independently sourced replacement data is being reviewed.</p>
<nav aria-label="More information"><a href="/project/#data-sourcing">Read about data sourcing</a><a href="https://summerofcode.withgoogle.com/">Official Google Summer of Code</a></nav>
</section></main></body></html>`;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const profilePath = url.pathname.replace(/\/?$/, '/');
  const formerAboutPath = /^\/about(?:\/index\.html)?\/?$/.test(url.pathname);
  const replacement = DIRECTORY_AVAILABLE
    ? PROFILE_REDIRECTS.get(profilePath)
    : undefined;
  const taxonomyDestination = DIRECTORY_AVAILABLE
    ? TAXONOMY_REDIRECTS.get(profilePath)
    : undefined;

  if (
    REDIRECT_HOSTS.has(url.hostname) ||
    replacement ||
    taxonomyDestination ||
    formerAboutPath
  ) {
    if (REDIRECT_HOSTS.has(url.hostname)) url.hostname = CANONICAL_HOST;
    if (url.hostname === CANONICAL_HOST) url.protocol = 'https:';
    if (replacement) url.pathname = replacement;
    if (formerAboutPath) {
      url.pathname = '/project/';
      url.hash = 'data-sourcing';
    }
    if (taxonomyDestination) {
      const destination = new URL(taxonomyDestination, url.origin);
      url.pathname = destination.pathname;
      url.search = destination.search;
    }

    return Response.redirect(url.toString(), 301);
  }

  if (!DIRECTORY_AVAILABLE && isDirectoryPath(url.pathname)) {
    return new Response(WITHDRAWAL_HTML, {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Retry-After': '3600',
        'Cache-Control': 'no-store',
        'CDN-Cache-Control': 'no-store',
        'Cloudflare-CDN-Cache-Control': 'no-store',
      },
    });
  }

  if (
    (/^\/(?:technology|topic|category)(?:\/|$)/.test(url.pathname) &&
      !TAXONOMY_PATHS.has(profilePath)) ||
    (url.pathname.startsWith('/data/organizations-') &&
      url.pathname !== publishedRoutes.directoryDataUrl) ||
    (url.pathname.startsWith('/org/') && !PROFILE_PATHS.has(profilePath)) ||
    (url.pathname.startsWith('/organization-logos/') &&
      !LOGO_PATHS.has(url.pathname))
  ) {
    // An absent asset may still have a cached 200 from a previous deployment.
    // Return a new 404 without reading that withdrawn body from ASSETS.
    return new Response(NOT_FOUND_HTML, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  }

  return context.next();
}
