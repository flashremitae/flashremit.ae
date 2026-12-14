export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.FXAPI_KEY;
  if (!key) return res.status(503).json({ error: 'FXAPI_KEY is not configured on this hosting provider.' });
  try {
    const upstream = await fetch('https://api.fxapi.com/v1/latest?base_currency=AED&type=fiat', { headers: { apikey: key, accept: 'application/json' } });
    const body = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error: 'FX rate provider request failed.' });
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    return res.status(200).json(body);
  } catch {
    return res.status(502).json({ error: 'FX rate provider is temporarily unavailable.' });
  }
}
