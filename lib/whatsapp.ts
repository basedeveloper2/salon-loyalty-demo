// WhatsApp Cloud API (Meta). Marketing messages MUST use an approved template.

function getWaConfig() {
  const phoneId = process.env.WA_PHONE_ID?.trim();
  const token = process.env.WA_TOKEN?.trim();
  if (!phoneId || !token) return null;
  return { phoneId, token };
}

async function postWaMessage(payload: Record<string, unknown>, context: string): Promise<boolean> {
  const cfg = getWaConfig();
  if (!cfg) {
    console.warn(`[whatsapp] Skipping ${context}: WA_PHONE_ID or WA_TOKEN is not configured.`);
    return false;
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${cfg.phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`[whatsapp] ${context} failed (${res.status}): ${detail.slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[whatsapp] ${context} request error:`, err);
    return false;
  }
}

export async function sendTemplate(to: string, bodyText: string): Promise<boolean> {
  const templateName = process.env.WA_TEMPLATE?.trim();
  if (!templateName) {
    console.warn("[whatsapp] Skipping sendTemplate: WA_TEMPLATE is not configured.");
    return false;
  }
  return postWaMessage(
    {
      to,
      type: "template",
      template: {
        name: templateName,
        language: { code: process.env.WA_TEMPLATE_LANG || "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: bodyText }] }],
      },
    },
    "sendTemplate"
  );
}

// Only valid inside a 24h customer window (e.g. STOP/START reply)
export async function sendText(to: string, body: string): Promise<boolean> {
  return postWaMessage(
    {
      to,
      type: "text",
      text: { body },
    },
    "sendText"
  );
}
