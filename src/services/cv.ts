// What goes in a CV, how much of it, and in what order. Every layout draws this same shape.

export type Job = { role: string; company: string; location: string; start: string; end: string; points: string[] };
export type Project = { name: string; what: string; tools: string[]; link: string; year: string };
export type Study = { what: string; where: string; start: string; end: string; note: string };
export type Item = { title: string; detail: string; year: string };

export type CV = {
  name: string;
  role: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  github: string;
  linkedin: string;
  summary: string;
  experience: Job[];
  projects: Project[];
  skills: { group: string; items: string[] }[];
  education: Study[];
  publications: Item[];
  certifications: Item[];
  awards: Item[];
  languages: { language: string; level: string }[];
};

export const LIMITS = { jobs: 5, points: 3, projects: 4, tools: 4, skillGroups: 4, skillsPerGroup: 6, studies: 3, items: 3 };

const BLANK = ['', '...', 'n/a', 'na', 'none', 'null', 'undefined', 'unknown', 'not specified'];
const text = (value: unknown) => {
  const clean = typeof value === 'string' || typeof value === 'number' ? String(value).replace(/\s+/g, ' ').trim() : '';
  return BLANK.includes(clean.toLowerCase()) || /^<.*>$/.test(clean) ? '' : clean;
};
const list = (value: unknown): any[] => (Array.isArray(value) ? value.filter((item) => item != null) : []);
const texts = (value: unknown) => list(value).map(text).filter(Boolean);
const squash = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, '');

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** "Sept 2024" as a number that sorts. Something still going on sorts last. */
function when(date: string) {
  if (/present|now|current|today|ongoing/i.test(date)) return Infinity;
  const year = Number(date.match(/\d{4}/)?.[0] ?? 0);
  const month = MONTHS.findIndex((name) => date.toLowerCase().includes(name));
  return year * 12 + Math.max(month, 0);
}
const newestFirst = (a: { start: string; end: string }, b: { start: string; end: string }) => {
  const [endA, endB] = [when(a.end || a.start), when(b.end || b.start)];
  return endA === endB ? when(b.start) - when(a.start) : endB > endA ? 1 : -1;
};

// Only lowercase matches, so a product that is really called "Seamless" keeps its name.
const PUFF = '(?:blazing(?:ly)?[- ]fast|lightning[- ]fast|seamless|robust|powerful|cutting-edge|innovative|scalable|agentic|high-performance|state-of-the-art|world-class|extreme)';
/** Takes out words that praise without saying anything, and mends "a" and "an" around the gap. */
function plainWords(value: string) {
  return value
    .replace(/\b(?:the|an) agentic cloud(?: platform)?\b/g, 'a cloud platform')
    // "fast and powerful engine" loses the "and" too. "tests and seamless setup" needs to keep it.
    .replace(new RegExp(`\\b(fast|simple|clean|tiny|small|modern|reliable|secure|flexible|easy|lightweight|accessible)(?:,| and|, and) ${PUFF}(?= [a-z])`, 'g'), '$1')
    .replace(new RegExp(`\\b(?:([Aa])n? )?(?:${PUFF}(?:,| and|, and)? )+(?=([A-Za-z]))`, 'g'), (_, article, next) =>
      article ? `${article}${/[aeiou]/i.test(next) ? 'n' : ''} ` : '',
    );
}

/** Cuts a closing "to improve engagement" when the site never says anything improved. */
function provenOnly(value: string, source: string) {
  const claim = value.match(/(?:,? (?:to|thereby|while) (?:help )?|, )(improv|enhanc|boost|increas|streamlin|optimi[sz]|maximi[sz]|accelerat|driv)(?:e|ing) [^.]*(?=\.?$)/i);
  if (!claim || new RegExp(`\\b${claim[1]}`, 'i').test(source)) return value;
  const kept = value.slice(0, claim.index);
  // A point that is nothing but the claim is still better than half a sentence.
  return kept.split(' ').length < 4 ? value : `${kept}${value.endsWith('.') ? '.' : ''}`;
}

/**
 * Turns the AI's draft into the CV. The prompt asks for all of this too, but a wrong
 * fact on a CV is costly, so the claims are checked against the site itself.
 */
export function editCV(draft: any, portfolio: any): CV {
  // Sites the portfolio links to describe products. They prove nothing about the person.
  const { linkedSites: _linkedSites, ...own } = portfolio;
  const source = JSON.stringify(own);
  const evidence = squash(source);
  const numbers = new Set(source.match(/\d+/g) ?? []);
  const onSite = (value: string) => evidence.includes(squash(value));
  // Tool names are short words, so "Base" must not count because the site says "database".
  // "React" still matches "ReactJS", and "Next.js" matches "NextJS".
  const names = (value: string) => {
    const word = value.toLowerCase().replace(/[\s.]*js$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return word !== '' && new RegExp(`(?<![a-z0-9])${word}([\\s.]*js)?(?![a-z0-9+#])`, 'i').test(source);
  };
  // "Cut costs by 40%" only stays if the site says 40 somewhere.
  const numbersHold = (value: string) => (value.match(/\d+/g) ?? []).every((number) => numbers.has(number));

  // Years are checked against the words on the page only. Links are full of unrelated numbers, and a
  // footer's "2021-Present ©" has been mistaken for a job.
  const words = [portfolio.text ?? source, ...list(portfolio.pages).map((page) => page.text)]
    .join(' ')
   .replace(/(\d{4}\s*[-–]\s*)?(\d{4}|present)?\s*(©|\(c\)|copyright)\s*(\d{4}(\s*[-–]\s*(\d{4}|present))?)?/gi, ' ');
  const years = new Set(words.match(/\d{4}/g) ?? []);
  const date = (value: unknown) => ((text(value).match(/\d{4}/g) ?? []).every((year) => years.has(year)) ? text(value) : '');
  /** A start and end, unless the start was made up: "Present" on its own says nothing. */
  const span = (item: any) => {
    const [start, end] = [date(item.start), date(item.end)];
    return { start, end: start || /\d/.test(end) ? end : '' };
  };

  const prose = (value: unknown) => provenOnly(plainWords(text(value)), source);

  const hrefs: string[] = list(portfolio.links).map((link) => String(link.href ?? ''));
  const profile = (site: string) =>
    hrefs.find((href) => new RegExp(`^https?://([\\w-]+\\.)?${site}\\.com/.`, 'i').test(href)) ?? '';
  const digits = (value: string) => value.replace(/\D/g, '');

  const email = text(draft.email);
  const phone = text(draft.phone);

  const experience = list(draft.experience)
    .map((job) => ({
      role: text(job.role),
      company: text(job.company),
      location: text(job.location),
      ...span(job),
      points: texts(job.points).filter(numbersHold).map(prose).slice(0, LIMITS.points),
    }))
    .filter((job) => job.role && onSite(job.company || job.role))
    .sort(newestFirst)
    .slice(0, LIMITS.jobs);

  // The same thing listed as a job and as a project reads as padding.
  const plain = (name: string) => squash(name.replace(/\.(app|com|dev|io|co|org|net)$/i, '')).replace(/app$/, '');
  const employers = new Set(experience.filter((job) => job.company).map((job) => plain(job.company)));

  const projects = list(draft.projects)
    .map((project) => ({
      name: text(project.name),
      what: numbersHold(text(project.what)) ? prose(project.what) : '',
      tools: texts(project.tools)
        .filter((tool) => names(tool) && squash(tool) !== squash(text(project.name)))
       .slice(0, LIMITS.tools),
      link: hrefs.find((href) => href.replace(/\/$/, '') === text(project.link).replace(/\/$/, '')) ?? '',
      year: date(project.year),
    }))
    .filter((project) => project.name && onSite(project.name) && !employers.has(plain(project.name)))
    .filter((project, i, all) => all.findIndex((other) => plain(other.name) === plain(project.name) || (project.link && other.link === project.link)) === i)
    // A full work history needs the room, and matters more.
    .slice(0, experience.length >= 4 ? LIMITS.projects - 1 : LIMITS.projects);

  const seen = new Set<string>();
  const groups = list(draft.skills)
    .map((group) => ({
      group: text(group.group),
      items: texts(group.items)
        .filter((skill) => names(skill) && !seen.has(squash(skill)) && seen.add(squash(skill)))
        .slice(0, LIMITS.skillsPerGroup),
    }))
    .filter((group) => group.items.length)
    .slice(0, LIMITS.skillGroups);
  // Headings over one word each look emptier than one short list.
  const all = groups.flatMap((group) => group.items);
  const skills = all.length < groups.length * 2 ? [{ group: '', items: all }] : groups;

  const items = (value: unknown): Item[] =>
    list(value)
      .map((item) => ({ title: text(item.title), detail: text(item.detail), year: date(item.year) }))
      .filter((item) => item.title && onSite(item.title))
      .slice(0, LIMITS.items);

  return {
    name: text(draft.name),
    role: text(draft.role),
    location: text(draft.location),
    email: email && source.toLowerCase().includes(email.toLowerCase()) ? email : '',
    phone: phone && digits(source).includes(digits(phone)) ? phone : '',
    website: text(portfolio.url),
    github: profile('github'),
    linkedin: profile('linkedin'),
    summary: numbersHold(text(draft.summary)) ? prose(draft.summary) : '',
    experience,
    projects,
    skills,
    education: list(draft.education)
      .map((study) => ({
        what: text(study.what),
        where: text(study.where),
        ...span(study),
        note: text(study.note),
      }))
      .filter((study) => (study.what || study.where) && onSite(study.where || study.what))
      .sort(newestFirst)
      .slice(0, LIMITS.studies),
    publications: items(draft.publications),
    certifications: items(draft.certifications),
    awards: items(draft.awards),
    languages: list(draft.languages)
      .map((item) => ({ language: text(item.language), level: text(item.level) }))
      .filter((item) => item.language && onSite(item.language))
      .slice(0, LIMITS.items),
  };
}

export type Kind = 'experience' | 'projects' | 'education' | 'publications' | 'skills' | 'certifications' | 'awards' | 'languages';

/**
 * Which sections get the wide column, strongest first, and which go beside it.
 * Jobs lead when they say what was done. A list of bare job titles does not, so then the work leads.
 */
export function arrange(cv: CV): { main: Kind[]; side: Kind[] } {
  const detailed = cv.experience.some((job) => job.points.length);
  const main: Kind[] = detailed || !cv.projects.some((project) => project.what) ? ['experience', 'projects'] : ['projects', 'experience'];
  // Someone with no jobs yet is mostly their studies.
  const student = !cv.experience.length && cv.education.length > 0;
  if (student) main.unshift('education');
  const side: Kind[] = ['skills', ...(student ? [] : (['education'] as Kind[])), 'certifications', 'awards', 'publications', 'languages'];
  const filled = (kind: Kind) => cv[kind]?.length > 0;
  const [wide, narrow] = [main.filter(filled), side.filter(filled)];
  // One short list would leave a side column mostly blank, so it goes under the rest instead.
  return narrow.length > 1 ? { main: wide, side: narrow } : { main: [...wide, ...narrow], side: [] };
}
