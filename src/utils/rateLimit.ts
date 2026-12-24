import { NextResponse } from 'next/server';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

type Limit = { max: number; per: number };

// `each` is per visitor. `all` is everyone together: it caps the AI bill, and still
// holds if someone finds a way to look like many visitors.
const LIMITS = {
  // headless-chicken allows 30 requests a minute from this server, and one portfolio takes 2.
  read: { each: [{ max: 10, per: 10 * MINUTE }], all: [{ max: 14, per: MINUTE }] },
  write: {
    each: [{ max: 5, per: 10 * MINUTE }, { max: 20, per: DAY }],
    all: [{ max: 20, per: MINUTE }, { max: 500, per: DAY }],
  },
} satisfies Record<string, { each: Limit[]; all: Limit[] }>;

// Kept in memory: right for one running copy of the app, and reset by a restart.
// Several copies would each count separately and need a shared store.
const windows = new Map<string, { count: number; resetAt: number }>();

function visitor(request: Request) {
  const { headers } = request;
  return (
    headers.get('cf-connecting-ip') ||
    headers.get('x-real-ip') ||
    // The last address is the one our own proxy added; earlier ones can be made up.
    headers.get('x-forwarded-for')?.split(',').pop()?.trim() ||
    'unknown'
  );
}

/** Counts this request. Returns the 429 to send back if it is over a limit. */
export function rateLimit(request: Request, kind: keyof typeof LIMITS) {
  const now = Date.now();
  if (windows.size > 5_000) {
    for (const [key, window] of windows) if (window.resetAt <= now) windows.delete(key);
  }

  const { each, all } = LIMITS[kind];
  const checks = [
    ...each.map((limit) => ({ ...limit, key: `${kind}:${limit.per}:ip:${visitor(request)}`, shared: false })),
    ...all.map((limit) => ({ ...limit, key: `${kind}:${limit.per}:all`, shared: true })),
  ];

  // Check everything before counting, so a refused request uses nothing up.
  for (const { key, max, shared } of checks) {
    const window = windows.get(key);
    if (!window || window.resetAt <= now || window.count < max) continue;
    const seconds = Math.ceil((window.resetAt - now) / 1000);
    const wait =
      seconds < 90 ? 'in a minute' : seconds < 3600 ? `in ${Math.ceil(seconds / 60)} minutes` : 'tomorrow';
    return NextResponse.json(
      {
        success: false,
        error: shared
          ? `Lots of people are doing this right now. Try again ${wait}.`
          : `You've made a lot of these. Try again ${wait}.`,
      },
      { status: 429, headers: { 'Retry-After': String(seconds) } },
    );
  }

  for (const { key, per } of checks) {
    const window = windows.get(key);
    if (window && window.resetAt > now) window.count++;
    else windows.set(key, { count: 1, resetAt: now + per });
  }
  return null;
}
