import { NextResponse } from 'next/server';
import { generateResume } from '@/services/ai';
import { renderResume } from '@/services/render';
import { analyzePortfolio } from '@/services/portfolioAnalysis';
import { scrapePortfolio } from '@/services/scraper';
import templates from '@/data/resumeTemplates.json';

export const maxDuration = 300;

// Takes `scrapedData` from /api/read-portfolio, or a `portfolioUrl` to read first.
export async function POST(request: Request) {
  const {
    portfolioUrl,
    scrapedData: alreadyScraped,
    resumeFormat = 'Google',
    needsReview = false,
    targetIndustry = 'Tech',
    colorScheme = 'Professional',
  } = await request.json();

  if (!Object.hasOwn(templates, resumeFormat)) {
    return NextResponse.json({ success: false, error: 'Unknown CV style.' }, { status: 400 });
  }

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
      { status: 502 },
    );
  }
}
