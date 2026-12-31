const BASE = 'https://www.genrank.com/api/v2';
const memory = new Map();

export default async function handler(req, res) {
  const { key, view, brand, ...extra } = req.query;
  const badKey = key !== undefined && !/^[a-z0-9-]{1,100}$/.test(String(key));
  const badView = view !== undefined && (view !== 'ai' || !key);
  const badBrand = brand !== undefined && (key || !/^[0-9a-f-]{36}$/.test(String(brand)));
  if (Object.keys(extra).length || badKey || badView || badBrand) return fail(res, 400, 'BAD_REQUEST');

  let path = '/categories?language=ko&limit=1000', pick = categories;
  if (brand) { path = `/entities/${brand}/overview?language=ko`; pick = about; }
  else if (view) { path = `/categories/${key}/matrix?language=ko&limit=50`; pick = byAi; }
  else if (key) { path = `/categories/${key}/rankings?language=ko&limit=10`; pick = ranking; }
  const ttl = key ? 3600 : 21600; // 브랜드 설명과 목록은 6시간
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
  rankings: j.rankings.map((r) => ({ id: r.id, name: r.name, rank: r.rank, prev: r.previous_rank })),
});

// 순위 설명에 쓰는 브랜드 정보. 문장은 GenRank.com의 브랜드 설명을 그대로 넘긴다.
const about = (j) => {
  const count = (q, f) => (q.models || []).reduce((n, m) => n + (m[f] || 0), 0);
  const top = (j.questions || [])
    .map((q) => ({ text: q.text, mentions: count(q, 'mentions'), trials: count(q, 'trials') }))
    .filter((q) => q.mentions)
    .sort((a, b) => b.mentions - a.mentions)[0];
  return {
    text: j.entity.description || '',
    mentions: j.entity.score_summary?.mentions_4w ?? null,
    trials: j.entity.score_summary?.trials_4w ?? null,
    question: top || null,
    others: (j.co_mentions || []).slice(0, 3).map((c) => c.name),
  };
};

// 최근 4주 답변에서 AI마다 가장 많이 언급한 브랜드. 동률이면 모두 담는다.
const byAi = (j) => {
  const ais = votes(j);
  return { name: j.category.name_ko, until: j.window?.to_week ?? null, ais, facts: facts(j, ais) };
};

const votes = (j) => j.surfaces.map((s, i) => {
    const cells = j.rows.map((r) => ({ name: r.name, ...r.cells[i] }));
    const top = Math.max(0, ...cells.map((c) => c.mentions));
    return {
      name: s.name,
      trials: cells[0]?.trials ?? 0,
      mentions: top,
      picks: top ? cells.filter((c) => c.mentions === top).map((c) => c.name) : [],
    };
  }).filter((a) => a.picks.length);

// 순위표만 봐서는 보이지 않는 차이를 AI별 언급 횟수에서 찾는다. 근거 숫자를 함께 넘긴다.
function facts(j, ais) {
  const found = [], sum = (cells, f) => cells.reduce((n, c) => n + c[f], 0);
  const naver = j.surfaces.map((s) => /naver|네이버/i.test(s.name));
  const nNaver = naver.filter(Boolean).length, nOther = naver.length - nNaver;

  // 1. 네이버 AI와 다른 AI의 차이가 가장 큰 이름
  if (nNaver && nOther) {
    const gaps = j.rows.map((r) => {
      const a = r.cells.filter((_, i) => naver[i]), b = r.cells.filter((_, i) => !naver[i]);
      const x = { name: r.name, an: sum(a, 'mentions'), at: sum(a, 'trials'), bn: sum(b, 'mentions'), bt: sum(b, 'trials') };
      return { ...x, gap: x.at && x.bt ? x.an / x.at - x.bn / x.bt : 0 };
    }).filter((x) => x.an + x.bn >= 6).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
    const g = gaps[0];
    if (g && Math.abs(g.gap) >= 0.1) found.push({
      power: Math.abs(g.gap) + 0.2,
      title: g.gap > 0 ? `네이버 AI가 유독 자주 말한 이름, ${g.name}` : `네이버 AI는 덜 말한 이름, ${g.name}`,
      bars: [{ label: `네이버 AI ${nNaver}곳`, n: g.an, of: g.at }, { label: `다른 AI ${nOther}곳`, n: g.bn, of: g.bt }],
      note: '최근 4주 답변에 이름이 나온 횟수예요.',
    });
  }

  // 2. 종합 1위와, 가장 많은 AI가 1순위로 꼽은 이름이 다른 경우
  const picked = ais.filter((a) => a.picks.length < 3), count = (n) => picked.filter((a) => a.picks.includes(n)).length;
  const first = j.rows.find((r) => r.rank === 1)?.name;
  const names = [...new Set(picked.flatMap((a) => a.picks))].sort((a, b) => count(b) - count(a));
  if (first && names[0] && names[0] !== first && count(names[0]) > count(first)) found.push({
    power: 0.4,
    title: '종합 1위와 AI들이 많이 꼽은 1순위가 달라요',
    bars: [{ label: `종합 1위 ${first}`, n: count(first), of: ais.length, unit: '곳' }, { label: names[0], n: count(names[0]), of: ais.length, unit: '곳' }],
    note: '1순위로 꼽은 AI의 수예요. 종합 순위는 GenRank.com 점수 기준이에요.',
  });

  // 3. 한 AI가 거의 혼자 말한 이름
  const solo = j.rows.map((r) => {
    const i = r.cells.reduce((m, c, k) => (c.mentions > r.cells[m].mentions ? k : m), 0);
    return { name: r.name, ai: j.surfaces[i].name, n: r.cells[i].mentions, all: sum(r.cells, 'mentions') };
  }).filter((x) => x.n >= 5 && x.n / x.all >= 0.6).sort((a, b) => b.n * b.n / b.all - a.n * a.n / a.all)[0];
  if (solo) found.push({
    power: 0.35 * solo.n / solo.all,
    title: `${solo.name}, ${solo.n === solo.all ? '오직' : '거의'} ${solo.ai}만 말해요`,
    bars: [{ label: solo.ai, n: solo.n, of: solo.all, unit: '번' }, { label: '나머지 AI 모두', n: solo.all - solo.n, of: solo.all, unit: '번' }],
    note: '최근 4주 동안 이 이름이 나온 전체 횟수를 나눠 봤어요.',
  });

  // 4. 모든 AI가 한 번이라도 말한 이름의 수
  const everyone = j.rows.filter((r) => r.cells.every((c) => c.mentions > 0));
  if (j.rows.length >= 10 && everyone.length && everyone.length / j.rows.length <= 0.4) found.push({
    power: 0.12,
    title: `AI ${j.surfaces.length}곳이 모두 말한 이름은 ${j.rows.length}개 중 ${everyone.length}개뿐이에요`,
    bars: [{ label: '모두가 말한 이름', n: everyone.length, of: j.rows.length }],
    note: everyone.slice(0, 5).map((r) => r.name).join(', ') + (everyone.length > 5 ? ' 등' : ''),
  });
  return found.sort((a, b) => b.power - a.power).slice(0, 3).map(({ power, ...f }) => f);
}

function ok(res, body, ttl) {
  res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=86400`);
  res.status(200).json(body);
}

function fail(res, status, code) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json({ code });
}
