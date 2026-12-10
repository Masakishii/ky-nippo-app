import { prisma } from "@/lib/prisma";

export type NotifyEventType = "debt_report" | "daily_pay" | "board_change" | "test";

export type ExternalNotifyConfig = {
  enabled: boolean;
  discordWebhookUrl: string;
  lineChannelAccessToken: string;
  lineToId: string;
  mailWebhookUrl: string;
  notifyDebtReport: boolean;
  notifyDailyPay: boolean;
  notifyBoardChange: boolean;
};

const DEFAULT_CONFIG: ExternalNotifyConfig = {
  enabled: false,
  discordWebhookUrl: "",
  lineChannelAccessToken: "",
  lineToId: "",
  mailWebhookUrl: "",
  notifyDebtReport: true,
  notifyDailyPay: true,
  notifyBoardChange: true,
};

export async function getExternalNotifyConfig(): Promise<ExternalNotifyConfig> {
  let dbCfg: Partial<ExternalNotifyConfig> = {};
  try {
    const row = await (prisma as any).adminSetting.findUnique({
      where: { key: "ky_nippo_external_notify_v1" },
    });
    if (row?.valueJson) {
      dbCfg = JSON.parse(row.valueJson);
    }
  } catch {}

  return {
    ...DEFAULT_CONFIG,
    ...dbCfg,
    discordWebhookUrl: dbCfg.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL || "",
    lineChannelAccessToken: dbCfg.lineChannelAccessToken || process.env.LINE_CHANNEL_ACCESS_TOKEN || "",
    lineToId: dbCfg.lineToId || process.env.LINE_TO_ID || "",
    mailWebhookUrl: dbCfg.mailWebhookUrl || process.env.MAIL_WEBHOOK_URL || "",
  };
}

export async function sendExternalNotification(params: {
  event: NotifyEventType;
  title: string;
  body: string;
  forceTest?: boolean;
}) {
  const cfg = await getExternalNotifyConfig();
  if (!params.forceTest) {
    if (!cfg.enabled) return { skipped: true, reason: "disabled" };
    if (params.event === "debt_report" && !cfg.notifyDebtReport) return { skipped: true };
    if (params.event === "daily_pay" && !cfg.notifyDailyPay) return { skipped: true };
    if (params.event === "board_change" && !cfg.notifyBoardChange) return { skipped: true };
  }

  const text = `【${params.title}】\n${params.body}`;
  const results: Record<string, string> = {};

  // 1. Discord Webhook
  if (cfg.discordWebhookUrl) {
    try {
      const res = await fetch(cfg.discordWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      results.discord = res.ok ? "ok" : `error(${res.status})`;
    } catch (e: any) {
      results.discord = `error(${e?.message || "fetch failed"})`;
    }
  }

  // 2. LINE Messaging API (Push)
  if (cfg.lineChannelAccessToken && cfg.lineToId) {
    try {
      const res = await fetch("https://api.line.me/v2/bot/message/push", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.lineChannelAccessToken}`,
        },
        body: JSON.stringify({
          to: cfg.lineToId,
          messages: [{ type: "text", text }],
        }),
      });
      results.line = res.ok ? "ok" : `error(${res.status})`;
    } catch (e: any) {
      results.line = `error(${e?.message || "fetch failed"})`;
    }
  }

  // 3. メール / 汎用Webhook (GAS・Zapier・Make等)
  if (cfg.mailWebhookUrl) {
    try {
      const res = await fetch(cfg.mailWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: params.event,
          title: params.title,
          body: params.body,
          text,
          sentAt: new Date().toISOString(),
        }),
      });
      results.mailWebhook = res.ok ? "ok" : `error(${res.status})`;
    } catch (e: any) {
      results.mailWebhook = `error(${e?.message || "fetch failed"})`;
    }
  }

  return { ok: true, results };
}
