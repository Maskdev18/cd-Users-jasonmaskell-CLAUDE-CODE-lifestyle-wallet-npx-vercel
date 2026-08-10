/**
 * lifestyle.money — Apify API client
 *
 * Thin wrapper to run an Apify Actor and collect its dataset items. Used by the
 * creator-discovery pipeline to pull PUBLIC profile data from Instagram / X.
 *
 * Actor ids are configurable via env so we can swap Actors without code changes
 * (Apify's Store listings change over time):
 *   APIFY_INSTAGRAM_ACTOR  (default: apify~instagram-scraper)
 *   APIFY_X_ACTOR          (default: apidojo~tweet-scraper)
 *
 * Auth: APIFY_API_TOKEN (store in .env.local — never commit it).
 */

const APIFY_API_BASE = 'https://api.apify.com/v2';

function token(): string {
  const t = process.env.APIFY_API_TOKEN;
  if (!t) {
    throw new Error(
      'APIFY_API_TOKEN is not set. Add it to .env.local (local) or your Vercel project env vars.',
    );
  }
  return t;
}

export const INSTAGRAM_ACTOR =
  process.env.APIFY_INSTAGRAM_ACTOR || 'apify~instagram-scraper';
export const X_ACTOR = process.env.APIFY_X_ACTOR || 'apidojo~tweet-scraper';

/** A generic Apify dataset item — Actor output shapes vary, so keep it loose. */
export type ApifyItem = Record<string, unknown>;

/**
 * Run an Actor synchronously and return its dataset items.
 *
 * Uses the run-sync-get-dataset-items endpoint (waits for the run to finish,
 * up to Apify's 300s sync limit). Keep `limit` modest per call to stay inside
 * that window; for larger jobs, call once per term.
 */
export async function runActorSync(
  actorId: string,
  input: Record<string, unknown>,
  opts: { timeoutSecs?: number } = {},
): Promise<ApifyItem[]> {
  const timeoutSecs = opts.timeoutSecs ?? 240;
  const url = `${APIFY_API_BASE}/acts/${actorId}/run-sync-get-dataset-items`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), (timeoutSecs + 20) * 1000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(
        `Apify Actor ${actorId} failed (${res.status}): ${body.slice(0, 500)}`,
      );
    }

    const items = (await res.json()) as ApifyItem[];
    return Array.isArray(items) ? items : [];
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        `Apify Actor ${actorId} timed out after ${timeoutSecs}s. Reduce the result limit or run fewer terms per call.`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Verify the token works and return the account username. */
export async function whoAmI(): Promise<{ username?: string; plan?: string }> {
  const res = await fetch(`${APIFY_API_BASE}/users/me`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!res.ok) {
    throw new Error(`Apify auth check failed (${res.status}). Check APIFY_API_TOKEN.`);
  }
  const json = (await res.json()) as {
    data?: { username?: string; plan?: { id?: string } };
  };
  return { username: json.data?.username, plan: json.data?.plan?.id };
}

/**
 * Build the input for the default Instagram Actor (apify/instagram-scraper),
 * searching by hashtag and returning profile-bearing posts.
 */
export function instagramHashtagInput(
  term: string,
  limit: number,
): Record<string, unknown> {
  return {
    search: term,
    searchType: 'hashtag',
    searchLimit: 1,
    resultsType: 'posts',
    resultsLimit: limit,
    addParentData: true, // include owner/profile fields where available
  };
}

/**
 * Build the input for the default X Actor (apidojo/tweet-scraper), searching by
 * keyword/hashtag and returning tweets with their author profile embedded.
 */
export function xKeywordInput(
  term: string,
  limit: number,
): Record<string, unknown> {
  return {
    searchTerms: [term],
    maxItems: limit,
    sort: 'Top',
  };
}
