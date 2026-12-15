/**
 * AMAA form → Telegram Bot receiver.
 *
 * Static site POSTs form data to this Worker; it builds a message and pushes
 * it to a Telegram chat via the Bot API. No database, no email — matches the
 * "zero data collection" principle: we only relay what the visitor typed.
 *
 * Required secrets (set via `wrangler secret`):
 *   TG_BOT_TOKEN   bot token from @BotFather
 *   TG_CHAT_ID     your user id or a group/channel id
 *
 * Optional env:
 *   REDACT          "1" to strip personal fields (name/email/phone) from the
 *                   TG message (default: keep them — you review before use)
 *   SMTP_TO         if set, also forward a plain-text email here (GMX, etc.)
 *   SITE_ORIGIN     used in the reply link shown to the submitter
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export default {
  async fetch(request, env) {
    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== "POST") {
      return json({ ok: false, error: "method not allowed" }, 405, CORS_HEADERS);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "invalid JSON" }, 400, CORS_HEADERS);
    }

    if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) {
      return json(
        { ok: false, error: "server not configured (TG_BOT_TOKEN / TG_CHAT_ID missing)" },
        500,
        CORS_HEADERS
      );
    }

    const kind = body.kind || "update";
    const lines = this.toMessage(kind, body, env);
    const text = lines.join("\n");

    // 1) Push to Telegram.
    let tgOk = false;
    let tgErr = "";
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TG_CHAT_ID,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });
      const res = await r.json();
      tgOk = res.ok === true;
      tgErr = tgOk ? "" : JSON.stringify(res);
    } catch (e) {
      tgErr = String(e);
    }

    // 2) Optional email forward (e.g. GMX) so you keep a mail record.
    //    (Best-effort; a real SMTP needs the Cloudflare Email/Resend binding.
    //     This branch just documents intent and is skipped unless wired up.)

    if (!tgOk) {
      return json(
        { ok: false, error: "telegram delivery failed: " + tgErr },
        502,
        CORS_HEADERS
      );
    }

    return json(
      {
        ok: true,
        message:
          "提交已收到，我们会在人工审阅后回复。紧急情况请直接拨打 911。",
      },
      200,
      CORS_HEADERS
    );
  },

  /** Assemble the Telegram message. Honors REDACT. */
  toMessage(kind, b, env) {
    const L = [];
    L.push(`📩 <b>${kindLabel(kind)}</b>`);
    L.push("─".repeat(18));

    const add = (label, val) => {
      if (val) L.push(`${label}: ${esc(String(val))}`);
    };

    // Personal — only if not redacting.
    if (env.REDACT !== "1") {
      add("姓名", b.name);
      add("邮箱", b.email);
      add("城市", b.city);
      add("时区", b.timezone);
    }

    // Category checkboxes (volunteer form)
    if (Array.isArray(b.categories)) add("专业类别", b.categories.join(", "));
    if (b.category) add("专业类别", b.category);

    add("方向", b.direction);
    add("可提供时间", b.availability);
    add("简介", b.intro);

    // Help form
    add("需求类型", b.type);
    add("简述", b.description);
    add("是否紧急", b.urgent);

    // Community form
    add("内容", b.message);

    L.push("─".repeat(18));
    L.push(`时间: ${new Date().toISOString()}`);
    return L;
  },
};

function kindLabel(kind) {
  return {
    volunteer: "🧑‍🤝‍🧑 志愿者报名",
    help: "🆘 求助",
    update: "📍 社区动态 / 协调",
  }[kind] || "📩 表单提交";
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}
