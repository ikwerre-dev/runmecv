import { readFileSync } from 'fs';
import path from 'path';
import Handlebars from 'handlebars';

// The browser turns this page into the PDF, so it carries its own print setup.
const PRINT = `<style>
  @page { size: A4; margin: 14mm 10mm; }
  @media print {
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h1, h2, h3 { break-after: avoid; }
    li, [class$="-item"] { break-inside: avoid; }
  }
</style>`;

export function renderResume(resumeData: any, format: string): string {
  const templatePath = path.join(process.cwd(), `src/templates/${format.toLowerCase()}.hbs`);
  const html = Handlebars.compile(readFileSync(templatePath, 'utf-8'))(resumeData);
  const name = resumeData.sections?.intro?.fields?.[0]?.name;
  // The title becomes the suggested file name.
  const title = `<title>${Handlebars.escapeExpression(name ? `${name} CV` : 'CV')}</title>`;
  return html.replace(/<title>[\s\S]*?<\/title>/i, '').replace(/<\/head>/i, () => `${title}${PRINT}</head>`);
}
