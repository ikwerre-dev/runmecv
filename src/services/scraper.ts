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
  const failed = report.steps.find((step: any) => !step.ok);
  if (failed) throw new Error(`headless-chicken ${failed.action}: ${failed.error?.message}`);
  if (visit.status >= 400) throw new ReadError(`That page answered with an error (${visit.status}). Check the link.`);

  const { counts, ...site } = read.value;
  const text: string = (extract.text ?? '').slice(0, 20_000);
  if (!text.trim()) throw new ReadError("We opened that site but found no text on it, so there's nothing to write up.");

  return { ...site, url, text, metrics: { readMs: visit.elapsed_ms, ...counts } };
}
