const BASE = 'https://www.genrank.com/api/v2';
const memory = new Map();

export default async function handler(req, res) {
  const { key, ...extra } = req.query;
  const badKey = key !== undefined && !/^[a-z0-9-]{1,100}$/.test(String(key));
  if (Object.keys(extra).length || badKey) return fail(res, 400, 'BAD_REQUEST');

  const path = key
    ? `/categories/${key}/rankings?language=ko&limit=5`
    : '/categories?language=ko&limit=1000';
  const ttl = key ? 3600 : 21600;
  const token = process.env.GENRANK_API_KEY;
  if (!token) return fail(res, 503, 'NO_KEY');

  const saved = memory.get(path);
  if (saved && Date.now() - saved.at < ttl * 1000) return ok(res, saved.body, ttl);

  let status = 502, code = 'UPSTREAM';
  try {
    const r = await fetch(BASE + path, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    const json = await r.json();
    if (r.ok) {
      const body = key ? ranking(json) : categories(json);
      if (memory.size > 300) memory.clear();
      memory.set(path, { at: Date.now(), body });
      return ok(res, body, ttl);
    }
    status = r.status;
    code = json.code || code;
  } catch {}
  return saved ? ok(res, saved.body, 60) : fail(res, status, code);
}

const categories = (j) => ({
  categories: j.categories
    .filter((c) => c.name_ko && c.brands >= 3)
    .map((c) => ({ key: c.key, name: c.name_ko })),
});

const ranking = (j) => ({
  name: j.category.name_ko,
  week: j.week_start,
  rankings: j.rankings.map((r) => ({ name: r.name, rank: r.rank, prev: r.previous_rank })),
});

function ok(res, body, ttl) {
  res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=86400`);
  res.status(200).json(body);
}

function fail(res, status, code) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json({ code });
}
