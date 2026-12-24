const ENDPOINT = 'https://api.cencori.com/v1/chat/completions';

class RetryableError extends Error {}

async function ask(prompt: string, temperature?: number) {
  const apiKey = process.env.CENCORI_API_KEY;
  if (!apiKey) throw new Error('CENCORI_API_KEY is missing in environment variables');

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.CENCORI_MODEL || 'gemini-2.5-flash',
      temperature,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const message = `Cencori ${response.status}: ${body.message || body.error || response.statusText}`;
    // Rate limits and server trouble can pass; a bad key or empty balance will not.
    throw response.status === 429 || response.status >= 500
      ? new RetryableError(message)
      : new Error(message);
  }

  const data = await response.json();
  const text: string = data.choices?.[0]?.message?.content ?? '';
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    throw new RetryableError('The model did not return valid JSON');
  }
}

/** Sends a prompt through Cencori and returns the JSON object in the reply. Asks again if `isUsable` rejects it. */
export async function askForJSON(
  prompt: string,
  isUsable: (answer: any) => boolean = () => true,
  { attempts = 3, temperature }: { attempts?: number; temperature?: number } = {},
): Promise<any> {
  for (let i = 1; ; i++) {
    try {
      const answer = await ask(prompt, temperature);
      if (!isUsable(answer)) throw new RetryableError('The model returned JSON in the wrong shape');
      return answer;
    } catch (error) {
      if (i >= attempts || !(error instanceof RetryableError)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * i));
    }
  }
}
