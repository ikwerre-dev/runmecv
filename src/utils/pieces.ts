export type Section = "Profile" | "Projects" | "Skills" | "Links";
export type Piece = { id: number; section: Section; text: string };

export const SECTIONS: Section[] = ["Profile", "Projects", "Skills", "Links"];

// Menu words that say nothing about the person.
const MENU = new Set(["home", "menu", "about", "about me", "contact", "contact me", "projects", "view all", "view project", "see more", "read more", "back", "next", "get in touch", "skip to content"]);

const clean = (value: unknown, max: number) => {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
};

/** Picks the bits of a scraped site worth showing, at most `limit` of them. */
export function toPieces(site: any, limit: number): Piece[] {
  const seen = new Set<string>();
  const take = (section: Section, values: unknown[], max: number) =>
    (values ?? []).flatMap((value) => {
      const text = clean(value, max);
      const key = text.toLowerCase();
      if (text.length < 2 || MENU.has(key) || seen.has(key)) return [];
      seen.add(key);
      return [{ section, text }];
    });

  const projects = take("Projects", site.projects?.map((p: any) => p.title), 30);
  const skills = take("Skills", site.technologies, 24);
  const links = take("Links", site.links?.map((l: any) => l.text), 26);
  const profile = take("Profile", [site.description, ...(site.mainContent ?? []), ...(site.headings ?? [])], 40);

  // Deal from each group in turn, so no single kind fills the page.
  const groups = [profile, projects, skills, links];
  const picked: Omit<Piece, "id">[] = [];
  for (let i = 0; picked.length < limit && groups.some((g) => i < g.length); i++) {
    for (const group of groups) if (group[i] && picked.length < limit) picked.push(group[i]);
  }
  return picked.map((piece, id) => ({ ...piece, id }));
}

/** Spreads `count` points over the window, keeping clear of the sheet. */
export function scatter(count: number, sheet: DOMRect, width: number, height: number) {
  const small = width < 700;
  const cols = small ? 2 : 6;
  const rows = small ? 9 : 7;
  const top = 56;
  const cellW = width / cols;
  const cellH = (height - top - 72) / rows;

  const spots: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = cellW * (c + 0.5);
      const y = top + cellH * (r + 0.5);
      const pad = small ? 10 : 70;
      const hit = y > sheet.top - pad / 2 && y < sheet.bottom + pad / 2 && (small || (x > sheet.left - pad && x < sheet.right + pad));
      if (!hit) spots.push({ x, y });
    }
  }
  // On a phone the sheet leaves little room, so the rest go over its edges.
  while (spots.length < count) {
    const i = spots.length;
    spots.push({ x: i % 2 ? width * 0.8 : width * 0.2, y: sheet.top + ((i * 53) % Math.max(60, sheet.height)) });
  }

  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const jitter = (size: number) => (Math.random() - 0.5) * size;
  return spots.slice(0, count).map(({ x, y }) => ({
    x: Math.min(width - 80, Math.max(80, x + jitter(cellW * 0.25))),
    y: y + jitter(cellH * 0.35),
    rotate: jitter(22),
  }));
}
