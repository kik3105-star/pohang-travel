/**
 * 임시 점검용: 이 사이트(pt:bot:) 통계만 비웁니다. 확인 후 파일을 제거합니다.
 * 프리픽스가 'pt:bot:'인 키만 지우므로 영일대횟집(yl:bot:) 기록은 건드리지 않습니다.
 */
const P = 'pt:bot';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const base = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!base || !token) return res.status(500).json({ ok: false, error: 'redis_not_configured' });
  if ((process.env.BOT_STATS_KEY || '') === '' || req.query.key !== process.env.BOT_STATS_KEY) {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }
  const call = async (cmds) => {
    const r = await fetch(`${base}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmds),
    });
    return r.json();
  };
  const keys = [];
  let cursor = '0';
  do {
    const p = await call([['SCAN', cursor, 'MATCH', `${P}:*`, 'COUNT', 200]]);
    const [next, batch] = p[0].result;
    cursor = next;
    for (const k of batch) if (String(k).startsWith(`${P}:`)) keys.push(k);
  } while (cursor !== '0' && keys.length < 500);
  if (!keys.length) return res.status(200).json({ ok: true, deleted: 0, keys: [] });
  const out = await call([['DEL', ...keys]]);
  return res.status(200).json({ ok: true, deleted: out[0].result, keys, error: out[0].error || null });
}
