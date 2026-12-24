import { NextResponse } from 'next/server';
import { ReadError, scrapePortfolio } from '@/services/scraper';
import { rateLimit } from '@/utils/rateLimit';

export const maxDuration = 60;

export async function POST(request: Request) {
  const { url } = await request.json().catch(() => ({}));
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
    return NextResponse.json({ error: "That doesn't look like a web address." }, { status: 400 });
  }

  const refused = rateLimit(request, 'read');
  if (refused) return refused;

  try {
    return NextResponse.json({ scrapedData: await scrapePortfolio(url) });
  } catch (error) {
    // The site's name only, so we can find out why it failed without keeping whole links.
    console.error('read-portfolio', new URL(url).hostname, error);
    return NextResponse.json(
      {
        error:
          error instanceof ReadError
            ? error.message
            : "We couldn't open that site. Check the link, or try again in a minute.",
      },
      // Not 502: Cloudflare replaces that with its own page, and the message is lost.
      { status: error instanceof ReadError ? 422 : 500 },
    );
  }
}
