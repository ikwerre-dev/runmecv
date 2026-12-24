import { readFileSync } from 'fs';
import path from 'path';
import Handlebars from 'handlebars';
import type { StyleId } from '@/data/styles';
import { arrange, type CV, type Kind } from '@/services/cv';

const TITLES: Record<Kind, string> = {
  experience: 'Experience',
  projects: 'Selected projects',
  education: 'Education',
  publications: 'Publications',
  skills: 'Skills',
  certifications: 'Certifications',
  awards: 'Awards',
  languages: 'Languages',
};

const FONTS: Record<StyleId, string> = {
  zurich: 'Inter+Tight:wght@400;500;700;800',
  milan: 'Bodoni+Moda:ital,opsz,wght@0,6..96,500;1,6..96,500&family=Instrument+Sans:wght@400;600',
  copenhagen: 'Albert+Sans:wght@400;500;600;700',
  berlin: 'Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800',
  // Not a variable font on purpose: Chrome embeds those in PDFs in a way that some parsers read without spaces.
  'new-york': 'PT+Serif:ital,wght@0,400;0,700;1,400',
};

const read = (file: string) => readFileSync(path.join(process.cwd(), 'src/templates', file), 'utf-8');

// The CV can come back from the browser to be redrawn, so its links are not trusted.
const safe = (link: unknown) => (/^https?:\/\//i.test(String(link)) ? String(link) : '');
const bare = (link: string) => link.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');

const engine = Handlebars.create();
engine.registerHelper({
  is: (a, b) => a === b,
  safe,
  bare: (link: unknown) => bare(safe(link)),
  join: (items: string[], between: string) => (Array.isArray(items) ? items.join(between) : ''),
  dates: (start?: string, end?: string) => (start && end && start !== end ? `${start} – ${end}` : start || end || ''),
});

export function renderResume(cv: CV, style: StyleId): string {
  const { main, side } = arrange(cv);
  const section = (kind: Kind) => ({
    kind,
    title: TITLES[kind],
    items: kind === 'publications' || kind === 'certifications' || kind === 'awards' ? cv[kind] : null,
  });

  return engine.compile(read('cv.hbs'))({
    cv,
    style,
    // A long work history needs the room that a tall header would take.
    full: cv.experience.filter((job) => job.points.length).length > 3,
    names: cv.name.split(' '),
    contact: [
      { label: bare(cv.website), href: safe(cv.website), lead: 'Portfolio' },
      { label: cv.email, href: cv.email && `mailto:${cv.email}` },
      { label: cv.phone, href: cv.phone && `tel:${cv.phone.replace(/[^\d+]/g, '')}` },
      { label: cv.location },
      ...[cv.github, cv.linkedin].map((link) => ({ label: bare(link), href: safe(link) })),
    ].filter((item) => item.label),
    main: main.map(section),
    side: side.map(section),
    fonts: `https://fonts.googleapis.com/css2?family=${FONTS[style]}&display=swap`,
    css: read('base.css') + read(`styles/${style}.css`),
  });
}
