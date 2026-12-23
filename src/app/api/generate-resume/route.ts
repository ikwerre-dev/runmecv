import { NextResponse } from 'next/server';
import { generateResume } from '@/services/ai';
import { renderResume } from '@/services/render';
import { analyzePortfolio } from '@/services/portfolioAnalysis';
import { scrapePortfolio } from '@/services/scraper';
import { rateLimit } from '@/utils/rateLimit';
import templates from '@/data/resumeTemplates.json';

export const maxDuration = 300;

// A page we read ourselves is well under this. It stops the AI being fed whole books.
const MAX_BODY = 200_000;

// Takes `scrapedData` from /api/read-portfolio, or a `portfolioUrl` to read first.
export async function POST(request: Request) {
  const body = await request.text();
  if (body.length > MAX_BODY) {
    return NextResponse.json({ success: false, error: 'That site has too much on it for us to read.' }, { status: 413 });
  }
  let input;
  try {
    input = JSON.parse(body) ?? {};
  } catch {
    return NextResponse.json({ success: false, error: 'That request was not valid.' }, { status: 400 });
  }
  const {
    portfolioUrl,
    scrapedData: alreadyScraped,
    resumeFormat = 'Google',
    needsReview = false,
    targetIndustry = 'Tech',
    colorScheme = 'Professional',
  } = input;

  if (!Object.hasOwn(templates, resumeFormat)) {
    return NextResponse.json({ success: false, error: 'Unknown CV style.' }, { status: 400 });
  }

  const refused = rateLimit(request, 'write');
  if (refused) return refused;

  try {
    const scrapedData = alreadyScraped ?? (await scrapePortfolio(portfolioUrl));

    const [resumeContent, portfolioAnalysis] = await Promise.all([
      generateResume(scrapedData, { resumeFormat, targetIndustry, colorScheme }),
      // The review is an extra: losing it should not lose the CV.
      needsReview
        ? analyzePortfolio(scrapedData, { targetIndustry }).catch((error) => {
            console.error('portfolio-analysis', error);
            return null;
          })
        : null,
    ]);

    const html = renderResume(resumeContent, resumeFormat);

    return NextResponse.json({
      success: true,
      scrapedData,
      resumeContent,
      portfolioAnalysis,
      html,
    });
  } catch (error) {
    console.error('generate-resume', error);
    const setup = error instanceof Error && error.message.includes('environment variables');
    return NextResponse.json(
      {
        success: false,
        error: setup
          ? "This server can't write CVs yet: an API key is missing."
          : "We read your site but couldn't write the CV. Try again in a minute.",
      },
      // Not 502: Cloudflare replaces that with its own page, and the message is lost.
      { status: 500 },
    );
  }
}
