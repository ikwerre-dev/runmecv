import { NextResponse } from 'next/server';
import { isStyle, STYLES } from '@/data/styles';
import sample from '@/data/sample.json';
import { renderResume } from '@/services/render';

// A made-up person, so the whole flow can be seen without any API keys.
export async function GET(request: Request) {
  const style = new URL(request.url).searchParams.get('style');
  return NextResponse.json({
    ...sample,
    html: renderResume(sample.resumeContent, isStyle(style) ? style : STYLES[0].id),
  });
}
