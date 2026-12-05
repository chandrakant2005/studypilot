import * as cheerio from 'cheerio';
import dns from 'node:dns/promises';
import net from 'node:net';

const MAX_REDIRECTS = 5;
const MAX_HTML_CHARS = 3_000_000;
const MIN_TEXT_CHARS = 200;

// Errors with status 400 are shown to the user as-is.
const userError = (message) => Object.assign(new Error(message), { status: 400 });

// Block requests to private / loopback / link-local addresses (SSRF protection).
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 10 || a === 127 || a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80') || l.startsWith('::ffff:');
  }
  return true;
}

async function assertPublicUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw userError('That does not look like a valid URL. Include https:// at the start.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw userError('Only http and https links are supported.');

  let records;
  try {
    records = await dns.lookup(url.hostname, { all: true });
  } catch {
    throw userError('That website address could not be found. Check the link for typos.');
  }
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw userError('That address is not allowed.');
  }
  return url;
}

const clean = (t) => t.replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();

// Fetches a page, following redirects by hand so every hop is checked.
async function fetchFollowingRedirects(startUrl) {
  let url = await assertPublicUrl(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res;
    try {
      res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      throw userError(
        timedOut
          ? 'The website took too long to respond. Try again or use a different link.'
          : 'Could not connect to that website. Check the link and try again.'
      );
    }

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location');
      if (!location) throw userError('The website redirected without saying where.');
      url = await assertPublicUrl(new URL(location, url).toString());
      continue;
    }
    return { res, url };
  }
  throw userError('The website redirected too many times.');
}

export async function fetchUrlText(raw) {
  const { res, url } = await fetchFollowingRedirects(raw);

  if (res.status === 401 || res.status === 403 || res.status === 429) {
    throw userError('That website blocks automated access. Try a different page, or copy its text into a PDF and upload that.');
  }
  if (res.status === 404) throw userError('That page was not found (404). Check the link.');
  if (!res.ok) throw userError(`The page responded with status ${res.status}.`);

  const type = (res.headers.get('content-type') || '').toLowerCase();
  if (type && !/text\/html|application\/xhtml|text\/plain/.test(type)) {
    throw userError(
      type.includes('pdf')
        ? 'That link is a PDF. Download it and use "Add a PDF" instead.'
        : 'That link is not a web page the app can read.'
    );
  }

  const body = (await res.text()).slice(0, MAX_HTML_CHARS);
  const $ = cheerio.load(body);
  $('script, style, nav, footer, header, aside, form, noscript, iframe, svg').remove();

  const root = $('article').first().length ? $('article').first() : $('main').first().length ? $('main').first() : $('body');
  const text = clean(root.text());
  const title = $('title').first().text().trim() || url.hostname;

  if (text.length < MIN_TEXT_CHARS) {
    throw userError(
      'Very little readable text was found on that page. It may need JavaScript to show its content. Try an article or documentation page, or upload a PDF instead.'
    );
  }
  return { text, title, domain: url.hostname };
}