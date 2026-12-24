import { NextResponse } from 'next/server';
import { isStyle } from '@/data/styles';
import { renderResume } from '@/services/render';

const MAX_BODY = 50_000;

// Draws a finished CV in another layout. No AI is involved, so it costs nothing.
export async function POST(request: Request) {
  const body = await request.text();
  try {
    const { resumeContent, style } = JSON.parse(body.length > MAX_BODY ? '' : body);
    if (!isStyle(style)) throw new Error('Unknown style');
    return NextResponse.json({ html: renderResume(resumeContent, style) });
  } catch {
    return NextResponse.json({ error: "We couldn't draw that layout. Try another one." }, { status: 400 });
  }
}
