const BASE = 'https://www.genrank.com/api/v2';
const memory = new Map();

export default async function handler(req, res) {
  const { key, view, ...extra } = req.query;
  const badKey = key !== undefined && !/^[a-z0-9-]{1,100}$/.test(String(key));
  const badView = view !== undefined && (view !== 'ai' || !key);
  if (Object.keys(extra).length || badKey || badView) return fail(res, 400, 'BAD_REQUEST');

  let path = '/categories?language=ko&limit=1000', pick = categories;
  if (view) { path = `/categories/${key}/matrix?language=ko&limit=50`; pick = byAi; }
  else if (key) { path = `/categories/${key}/rankings?language=ko&limit=5`; pick = ranking; }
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
      const body = pick(json);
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

// 최근 4주 답변에서 AI마다 가장 많이 언급한 브랜드. 동률이면 모두 담는다.
const byAi = (j) => ({
  name: j.category.name_ko,
  until: j.window?.to_week ?? null,
  ais: j.surfaces.map((s, i) => {
    const cells = j.rows.map((r) => ({ name: r.name, ...r.cells[i] }));
    const top = Math.max(0, ...cells.map((c) => c.mentions));
    return {
      name: s.name,
      trials: cells[0]?.trials ?? 0,
      mentions: top,
      picks: top ? cells.filter((c) => c.mentions === top).map((c) => c.name) : [],
    };
  }).filter((a) => a.picks.length),
});

function ok(res, body, ttl) {
  res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=86400`);
  res.status(200).json(body);
}

function fail(res, status, code) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json({ code });
}
