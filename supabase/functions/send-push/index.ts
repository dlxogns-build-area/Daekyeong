// =====================================================================
// T & D House · send-push (Supabase Edge Function, Deno)
//
// 앱에서 사랑해를 보낼 때 이 함수를 호출하면,
// 받는 사람(receiver)의 모든 기기(push_subscriptions)로 Web Push를 쏩니다.
//
// 배포:
//   supabase functions deploy send-push
// 비밀값:
//   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:hello@td-house.app';
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!publicKey || !privateKey) return json({ error: 'VAPID keys are not set' }, 500);
  if (!supabaseUrl || !serviceKey) return json({ error: 'Supabase env is missing' }, 500);

  webpush.setVapidDetails(subject, publicKey, privateKey);

  if (req.method === 'GET') return json({ ok: true, service: 'send-push' });

  let body: {
    receiver?: string;
    sender?: string;
    message?: string;
    title?: string;
    body?: string;
  } = {};
  try {
    body = await req.json();
  } catch (_e) {
    return json({ error: 'invalid JSON body' }, 400);
  }

  const receiver = (body.receiver ?? '').trim();
  const sender = (body.sender ?? '').trim() || '태훈';
  if (!receiver) return json({ error: 'receiver is required' }, 400);

  const payload = {
    title: body.title ?? `💗 ${sender}님이 사랑해를 보냈어요!`,
    body: body.body ?? body.message ?? '지금 앱을 열어 마음을 확인해 보세요.',
    sender,
    url: './',
  };

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const { data: rows, error } = await supabase
    .from('push_subscriptions')
    .select('id, subscription')
    .eq('user_name', receiver);

  if (error) return json({ error: error.message }, 500);
  if (!rows || rows.length === 0) {
    return json({ ok: true, sent: 0, note: `no subscription for ${receiver}` });
  }

  let sent = 0;
  const stale: string[] = [];
  for (const row of rows) {
    try {
      await webpush.sendNotification(row.subscription as webpush.PushSubscription, JSON.stringify(payload), {
        TTL: 60 * 60 * 24,
        urgency: 'high',
      });
      sent += 1;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 0;
      console.error('[send-push] failed', status, (err as Error).message);
      if (status === 404 || status === 410) stale.push(row.id);
    }
  }

  // 만료된 구독은 정리
  if (stale.length) {
    await supabase.from('push_subscriptions').delete().in('id', stale);
  }

  return json({ ok: true, sent, failed: rows.length - sent, cleaned: stale.length });
});
