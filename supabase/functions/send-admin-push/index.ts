import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json(500, { error: "Server configuration is incomplete." });

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const suppliedSecret = req.headers.get("x-admin-push-secret") || "";
    if (suppliedSecret.length < 32) return json(401, { error: "Unauthorized." });
    const { data: secretValid, error: secretError } = await admin.rpc(
      "verify_admin_push_webhook_secret",
      { p_secret: suppliedSecret },
    );
    if (secretError || secretValid !== true) return json(401, { error: "Unauthorized." });

    const payload = await req.json().catch(() => ({}));
    const notificationId = String(payload?.notification_id || "");
    if (!isUuid(notificationId)) return json(400, { error: "Invalid notification ID." });

    const { data: notification, error: notificationError } = await admin
      .from("admin_notifications")
      .select("id,event_type,title,body")
      .eq("id", notificationId)
      .maybeSingle();
    if (notificationError) return json(500, { error: "Could not load the admin notification." });
    if (!notification) return json(404, { error: "Notification not found." });

    const title = String(notification.title || "").trim().slice(0, 100);
    const body = String(notification.body || "").trim().slice(0, 220);
    if (!title || !body) return json(400, { error: "Notification title or body is empty." });

    const { data: devices, error: devicesError } = await admin
      .from("admin_push_tokens")
      .select("expo_push_token");
    if (devicesError) return json(500, { error: "Could not load registered admin devices." });

    const tokens = [...new Set((devices || [])
      .map((device: { expo_push_token: string }) => device.expo_push_token)
      .filter((token: string) => typeof token === "string" && token.startsWith("ExponentPushToken[")))];

    if (!tokens.length) return json(200, { success: true, recipients: 0, accepted: 0, failed: 0 });

    const messages = tokens.map((to) => ({
      to,
      sound: "default",
      priority: "high",
      title,
      body,
      data: { route: "admin", event_type: notification.event_type, notification_id: notification.id },
      channelId: "flash-remit-updates",
    }));

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    };
    const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
    if (expoAccessToken) headers.Authorization = `Bearer ${expoAccessToken}`;

    let accepted = 0;
    let failed = 0;
    const invalidTokens: string[] = [];
    const errors: string[] = [];

    for (let offset = 0; offset < messages.length; offset += 100) {
      const batch = messages.slice(offset, offset + 100);
      let response: Response | null = null;
      let result: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await fetch("https://exp.host/--/api/v2/push/send", {
            method: "POST",
            headers,
            body: JSON.stringify(batch),
            signal: AbortSignal.timeout(12000),
          });
          result = await response.json().catch(() => ({}));
          if (response.ok || (response.status < 500 && response.status !== 429)) break;
        } catch (error) {
          if (attempt === 2) errors.push(error instanceof Error ? error.message : "Expo request failed.");
        }
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      }

      if (!response?.ok) {
        failed += batch.length;
        if (errors.length < 5) errors.push(`Expo HTTP ${response?.status || "network error"}`);
        continue;
      }

      const tickets = Array.isArray(result?.data) ? result.data : [];
      if (tickets.length !== batch.length && errors.length < 5) errors.push("Expo returned an incomplete ticket list.");

      tickets.forEach((ticket: any, index: number) => {
        if (ticket?.status === "ok") {
          accepted++;
          return;
        }
        failed++;
        if (ticket?.details?.error === "DeviceNotRegistered" && batch[index]?.to) {
          invalidTokens.push(batch[index].to);
        }
        if (errors.length < 5) errors.push(ticket?.message || ticket?.details?.error || "Push ticket failed.");
      });
      if (tickets.length < batch.length) failed += batch.length - tickets.length;
    }

    if (invalidTokens.length) {
      await admin.from("admin_push_tokens").delete().in("expo_push_token", invalidTokens);
    }

    return json(200, {
      success: failed === 0,
      recipients: tokens.length,
      accepted,
      failed,
      errors: errors.slice(0, 5),
    });
  } catch (error) {
    return json(500, { error: error instanceof Error ? error.message : "Unexpected error." });
  }
});