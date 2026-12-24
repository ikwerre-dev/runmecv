// Reads sites with headless-chicken (https://github.com/ikwerre-dev/headless-chicken).
const CHICKEN_URL = (process.env.HEADLESS_CHICKEN_URL || 'https://headless-chicken.pxxl.pro').replace(/\/$/, '');

/** A problem with a message that can be shown to the visitor. */
export class ReadError extends Error {}

// Runs inside the page, so it must not use anything from this file.
function readPage() {
  // Animated headings often wrap each word in its own element, with no spaces between.
  const textOf = (el: Element | null | undefined): string => {
    const parts: string[] = [];
    const walk = (node: Node) => {
      if (node.nodeType === 3) {
        const text = (node.textContent || '').trim();
        if (text) parts.push(text);
      } else {
        Array.from(node.childNodes).forEach(walk);
      }
    };
    if (el) walk(el);
    const letters = parts.length > 3 && parts.every((part) => part.length === 1);
    return parts.join(letters ? '' : ' ').replace(/\s+/g, ' ').replace(/ ([.,!?;:])/g, '$1').trim();
  };
  const all = (selector: string) => Array.from(document.querySelectorAll(selector));
  const texts = (selector: string) => Array.from(new Set(all(selector).map(textOf).filter(Boolean)));

  const known = new Set(
    ('html css javascript typescript react reactjs vue vuejs angular svelte next.js nextjs nuxt node.js nodejs express expressjs ' +
      'python django flask php laravel ruby rails java kotlin swift go golang rust c c++ c# .net flutter dart jquery git github docker ' +
      'kubernetes aws gcp azure figma photoshop illustrator tailwindcss tailwind bootstrap sass scss mongodb mysql postgresql postgres ' +
      'redis firebase supabase graphql wordpress linux arduino unity blender').split(' '),
  );
  const skills = texts('h2, h3, h4, h5, li, span, p').filter((text) => known.has(text.toLowerCase()));

  const cards = all('.project, .work, .portfolio-item, a[href*="/project"], a[href*="/work"]')
    .map((card) => ({
      title: textOf(card.querySelector('h2, h3, h4')),
      description: textOf(card.querySelector('p')),
      link: ((card.matches('a') ? card : card.querySelector('a')) as HTMLAnchorElement | null)?.href,
    }))
    .filter((card, i, list) => card.title && list.findIndex((other) => other.title === card.title) === i);

  return {
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
    headings: texts('h1, h2, h3'),
    links: all('a').map((a) => ({
      text: textOf(a.querySelector('h2, h3, h4') || a),
      href: (a as HTMLAnchorElement).href,
    })),
    mainContent: texts('main p, article p, .content p'),
    technologies: Array.from(new Set(texts('.tech, .skills, .stack').concat(skills))),
    projects: cards,
    counts: {
      images: all('img').length,
      scripts: all('script').length,
      links: all('a').length,
    },
  };
}

type Link = { text: string; href: string };
/** Another page we read for detail. */
export type Page = { url: string; text: string };

const OWN_PAGES = 3;
const LINKED_SITES = 8;
const DETAIL_PATH = /\/(about|bio|me|work|works|projects?|portfolio|experience|career|resume|cv|case-stud(y|ies))(\/|$)/i;
// Profiles, shops and media: nothing on them explains the work.
const NOT_WORK =
  /(^|\.)(x|twitter|facebook|instagram|threads|tiktok|linkedin|youtube|youtu|pinterest|spotify|goodreads|medium|bsky|discord|telegram|t|wa|whatsapp|snapchat|twitch|reddit|calendly|cal|google|apple|paypal|patreon|buymeacoffee|ko-fi|creativecommons|w3)\.(com|be|app|me|gg|tv|ee|org)$/i;

/** Picks the pages most likely to say more about the work: the person's own first, then the sites they link to. */
function pagesWorthReading(home: string, links: Link[]) {
  const seen = new Set<string>();
  const own: string[] = [];
  const linked: string[] = [];
  const host = (url: URL) => url.hostname.replace(/^www\./, '');
  const start = new URL(home);
  const key = (url: URL) => host(url) + url.pathname.replace(/\/$/, '');
  seen.add(key(start));

  for (const { href } of links) {
    if (!URL.canParse(href)) continue;
    const url = new URL(href);
    if (!/^https?:$/.test(url.protocol) || /\.(pdf|zip|png|jpe?g|svg|xml|docx?)$/i.test(url.pathname) || /\/\d{4}\//.test(url.pathname) || seen.has(key(url))) continue;
    seen.add(key(url));
    url.hash = '';
    if (host(url) === host(start)) {
      if (DETAIL_PATH.test(url.pathname)) own.push(url.href);
    } else if (host(url) === 'github.com') {
      // A repository explains itself. A profile does not.
      if (url.pathname.split('/').filter(Boolean).length === 2) linked.push(url.href);
    } else if (!NOT_WORK.test(host(url))) linked.push(url.href);
  }
  // "/projects" says more than one project's own page.
  own.sort((a, b) => a.split('/').length - b.split('/').length);
  return { own: own.slice(0, OWN_PAGES), linked: linked.slice(0, LINKED_SITES) };
}

/** Reads several pages at once. They are a bonus, so any trouble just means fewer of them. */
async function readMore(urls: string[]): Promise<(Page & { links: Link[] })[]> {
  if (!urls.length) return [];
  try {
    const response = await fetch(`${CHICKEN_URL}/v1/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls, text: true, links: true }),
      signal: AbortSignal.timeout(15_000),
    });
    const { results = [] } = await response.json();
    return results.flatMap(({ url, report }: any) => {
      const text = String(report?.text ?? '').trim();
      return report?.status < 400 && text.length > 80 ? [{ url, text, links: report.links ?? [] }] : [];
    });
  } catch {
    return [];
  }
}

/** Nothing on the page, or only the screen a site shows when its own JavaScript broke. */
const looksBroken = (text: string) =>
  text.length < 40 ||
  (text.length < 400 && /couldn.t load|application error|something went wrong|error occurred|enable javascript|loading\.{3}/i.test(text));

/** The page as the server sent it. Many sites already have all their words in there before any script runs. */
async function readWithoutScripts(url: string) {
  try {
    const response = await fetch(`${CHICKEN_URL}/v1/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, text: true, links: true, js: false }),
      signal: AbortSignal.timeout(15_000),
    });
    const { status, title = '', text = '', links = [] } = await response.json();
    if (!(status < 400) || looksBroken(text.trim())) return null;
    const site = { title, headings: [] as string[], links: links as Link[], mainContent: [], technologies: [], projects: [] };
    return { site, text: text as string };
  } catch {
    return null;
  }
}

export async function scrapePortfolio(url: string) {
  const response = await fetch(`${CHICKEN_URL}/v1/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      steps: [
        { action: 'eval', script: `(${readPage.toString()})()` },
        { action: 'extract', text: true },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (response.status === 429) throw new ReadError('Lots of people are doing this right now. Try again in a minute.');
  const report = await response.json();
  if (!response.ok) throw new Error(`headless-chicken ${response.status}: ${report.error?.message}`);

  const [visit, read, extract] = report.steps;
  if (!visit.ok) throw new Error(`headless-chicken ${visit.action}: ${visit.error?.message}`);
  if (visit.status >= 400) throw new ReadError(`That page answered with an error (${visit.status}). Check the link.`);

  const { counts, ...scripted } = read?.value ?? {};
  let site = scripted;
  let text: string = (extract?.text ?? '').trim();
  if (!site.links || looksBroken(text)) {
    const plain = await readWithoutScripts(url);
    if (plain) ({ site, text } = plain);
    else text = '';
  }
  text = text.slice(0, 20_000);
  if (!text) throw new ReadError("We opened that site but found no text on it, so there's nothing to write up.");

  const more = pagesWorthReading(url, site.links);
  const extra = await readMore([...more.own, ...more.linked]);
  const ownPages = extra.filter((page) => more.own.includes(page.url));
  const linkedPages = extra.filter((page) => more.linked.includes(page.url));

  return {
    ...site,
    // Project links are often only on the projects page.
    links: [...site.links, ...ownPages.flatMap((page) => page.links)].slice(0, 200),
    url,
    text,
    pages: ownPages.map((page): Page => ({ url: page.url, text: page.text.slice(0, 6_000) })),
    linkedSites: linkedPages.map((page): Page => ({ url: page.url, text: page.text.slice(0, 1_500) })),
    metrics: { readMs: visit.elapsed_ms, ...counts },
  };
}
