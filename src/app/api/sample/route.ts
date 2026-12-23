import { NextResponse } from 'next/server';
import sample from '@/data/sample.json';
import { renderResume } from '@/services/render';

// A made-up person, so the whole flow can be seen without any API keys.
export async function GET() {
  return NextResponse.json({
    ...sample,
    html: renderResume(sample.resumeContent, 'Google'),
  });
}
