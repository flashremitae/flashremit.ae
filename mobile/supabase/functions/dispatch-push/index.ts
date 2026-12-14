import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.80.0';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-notification-secret' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });

  const secret = Deno.env.get('PUSH_DISPATCH_SECRET');
  if (!secret || req.headers.get('x-notification-secret') !== secret) {
    return new Response('Unauthorized', { status: 401, headers: cors });
  }

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return new Response('Server configuration missing', { status: 500, headers: cors });

  try {
    const body = await req.json();
    const userId = String(body.user_id ?? '');
    const title = String(body.title ?? '').slice(0, 100);
    const message = String(body.body ?? '').slice(0, 500);
    if (!userId || !title || !message) return new Response('user_id, title and body are required', { status: 400, headers: cors });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: devices, error } = await admin.from('device_push_tokens')
      .select('id,expo_push_token').eq('user_id', userId).eq('enabled', true);
    if (error) throw error;
    if (!devices?.length) return Response.json({ sent: 0, reason: 'No enabled devices' }, { headers: cors });

    const messages = devices.map((device) => ({
      to: device.expo_push_token, sound: 'default', channelId: 'transactions',
      title, body: message, data: body.data ?? {}, priority: 'high'
    }));
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Accept-Encoding': 'gzip, deflate' },
      body: JSON.stringify(messages)
    });
    const result = await response.json();
    if (!response.ok) throw new Error('Expo push gateway returned HTTP ' + response.status);
    return Response.json({ sent: messages.length, result }, { headers: cors });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Push dispatch failed' }, { status: 500, headers: cors });
  }
});
