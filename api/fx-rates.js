export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const quotes = 'INR,PKR,NPR,CNY,BDT,LKR,VND,THB,MYR,SGD,EUR,GBP,USD,CAD,AUD';
    const upstream = await fetch(
      'https://api.frankfurter.dev/v2/rates?base=AED&quotes=' + quotes,
      {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(10000)
      }
    );

    const rows = await upstream.json().catch(() => null);
    if (!upstream.ok || !Array.isArray(rows)) {
      return res.status(502).json({
        error: 'The reference exchange-rate provider is temporarily unavailable.'
      });
    }

    const data = {};
    let latestDate = null;
    for (const row of rows) {
      if (
        row &&
        typeof row.quote === 'string' &&
        Number.isFinite(Number(row.rate)) &&
        Number(row.rate) > 0
      ) {
        data[row.quote] = {
          value: Number(row.rate),
          date: row.date || null
        };
        if (row.date && (!latestDate || row.date > latestDate)) {
          latestDate = row.date;
        }
      }
    }

    if (!Object.keys(data).length) {
      return res.status(502).json({
        error: 'The reference exchange-rate provider returned no usable rates.'
      });
    }

    res.setHeader(
      'Cache-Control',
      'public, s-maxage=14400, stale-while-revalidate=3600'
    );
    return res.status(200).json({
      data,
      meta: {
        last_updated_at: latestDate ? latestDate + 'T00:00:00Z' : null,
        source: 'Frankfurter',
        rate_type: 'reference',
        cache_refresh_hours: 4
      }
    });
  } catch (error) {
    return res.status(502).json({
      error: 'The reference exchange-rate provider is temporarily unavailable.',
      providerMessage:
        error?.name === 'TimeoutError'
          ? 'The provider request timed out.'
          : 'Could not connect to the provider.'
    });
  }
}
