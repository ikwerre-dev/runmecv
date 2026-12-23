import { NextResponse } from 'next/server';
import { scrapePortfolio } from '@/services/scraper';
import { generateResume } from '@/services/ai';
import { renderResume } from '@/services/render';
import { logToFile } from '@/utils/logger';
import { analyzePortfolio } from '@/services/portfolioAnalysis';

export async function POST(request: Request) {
  // For development only: it has no rate limit and returns raw errors.
  if (process.env.NODE_ENV === 'production') return new NextResponse(null, { status: 404 });

  const startTime = Date.now(); // Start time

  try {
    const { url } = await request.json();
    logToFile('api-request', JSON.stringify({ timestamp: new Date().toISOString(), url: url }));

    // Scrape portfolio
    const scrapedData = await scrapePortfolio(url);
    logToFile('api-scraped-data', JSON.stringify({ timestamp: new Date().toISOString(), data: scrapedData }));
    console.log("✅ scrapping successful");

    // Generate resume content
    const resumeContent = await generateResume(scrapedData, {
      resumeFormat: 'Google',
      portfolioFormat: 'Creative',
      targetIndustry: 'Tech',
      colorScheme: 'Professional'
    });

    // Analyze portfolio
    const portfolioAnalysis = await analyzePortfolio(scrapedData, {
      targetIndustry: 'Tech'
    });
    logToFile('portfolio-analysis', JSON.stringify({ timestamp: new Date().toISOString(), data: portfolioAnalysis }));

    console.log("✅ portfolio analysis successful");

    // Render the CV
    const html = renderResume(resumeContent, 'Google');

    const endTime = Date.now(); // End time
    const durationInSeconds = (endTime - startTime) / 1000; // Calculate duration in seconds
    console.log(durationInSeconds)

    return NextResponse.json({
      success: true,
      stages: {
        scraping: { completed: true, error: null },
        resumeGeneration: { completed: true, error: null },
        portfolioAnalysis: { completed: true, error: null },
        rendering: { completed: true, error: null }
      },
      scrapedData,
      resumeContent,
      portfolioAnalysis,
      html,
      durationInSeconds // Add duration to the response
    });

  } catch (error) {
    const endTime = Date.now(); // End time
    const durationInSeconds = (endTime - startTime) / 1000; // Calculate duration in seconds


    console.error(error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logToFile('api-error', JSON.stringify({ timestamp: new Date().toISOString(), error: errorMessage }));
    console.log(durationInSeconds)
    return NextResponse.json({
      success: false,
      stages: {
        scraping: { completed: false, error: errorMessage },
        resumeGeneration: { completed: false, error: errorMessage },
        rendering: { completed: false, error: errorMessage },
        portfolioAnalysis: { completed: false, error: errorMessage }
      },
      durationInSeconds // Add duration to the response
    }, { status: 500 });
  }
}