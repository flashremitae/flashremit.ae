export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const quotes = 'INR,PKR,NPR,CNY,BDT,LKR,VND,THB,MYR,SGD,EUR,GBP,USD,CAD,AUD';
  const currencies = quotes.split(',');

  try {
    const key = process.env.EXCHANGERATE_API_KEY || process.env.EXCHANGERATE_DEV_API_KEY;
    if (key) {
      const liveResponse = await fetch(
        'https://api.exchangerate.dev/v1/latest/AED?symbols=' + quotes,
        { headers: { accept: 'application/json', Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(10000) }
      );
      const live = await liveResponse.json().catch(() => null);
      if (liveResponse.ok && live?.result === 'success' && live.rates) {
        const data = {};
        for (const currency of currencies) {
          const value = Number(live.rates[currency]);
          if (Number.isFinite(value) && value > 0) {
            data[currency] = {
              value,
              date: live.effective_at?.[currency] || live.data_updated_at || null,
              stale: live.stale?.[currency] === true,
              source: live.sources?.[currency] || live.source || 'live'
            };
          }
        }
        if (Object.keys(data).length) {
          res.setHeader('Cache-Control', 'no-store');
          return res.status(200).json({
            data,
            meta: {
              source: 'ExchangeRate.dev',
              rate_type: 'live_indicative',
              timestamp: live.timestamp || null,
              data_updated_at: live.data_updated_at || null,
              market_session: live.market_session || null,
              notice: live.notice || 'Indicative market rates only; not payout or settlement rates.'
            }
          });
        }
      }
    }

    const upstream = await fetch(
      'https://api.frankfurter.dev/v2/rates?base=AED&quotes=' + quotes,
      { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10000) }
    );
    const rows = await upstream.json().catch(() => null);
    if (!upstream.ok || !Array.isArray(rows)) {
      return res.status(502).json({ error: 'The exchange-rate reference providers are temporarily unavailable.' });
    }

    const data = {};
    let latestDate = null;
    for (const row of rows) {
      if (row && currencies.includes(row.quote) && Number.isFinite(Number(row.rate)) && Number(row.rate) > 0) {
        data[row.quote] = { value: Number(row.rate), date: row.date || null, stale: false, source: 'daily_reference' };
        if (row.date && (!latestDate || row.date > latestDate)) latestDate = row.date;
      }
    }
    if (!Object.keys(data).length) {
      return res.status(502).json({ error: 'No usable reference rates were returned. Check the provider configuration.' });
    }
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=300');
    return res.status(200).json({
      data,
      meta: {
        source: 'Frankfurter',
        rate_type: 'daily_reference',
        last_updated_at: latestDate ? latestDate + 'T00:00:00Z' : null,
        notice: 'Daily reference rates only; not live market, payout, or settlement rates.'
      }
    });
  } catch (error) {
    return res.status(502).json({
      error: 'The exchange-rate reference providers are temporarily unavailable.',
      providerMessage: error?.name === 'TimeoutError' ? 'The provider request timed out.' : 'Could not connect to the provider.'
    });
  }
}
