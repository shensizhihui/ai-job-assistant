'use strict';
/**
 * OpenAI 兼容接口客户端。未配置 AI_API_KEY 时调用方应走本地降级；
 * 接口失败时抛错，由 service 层降级并标注 aiError。
 */
function createAiClient(config, fetchImpl = fetch) {
  async function chatJSON(system, user) {
    const base = config.AI_BASE_URL.replace(/\/$/, '');
    const res = await fetchImpl(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: config.AI_MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(config.AI_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`AI 接口返回 ${res.status}`);
    const data = await res.json();
    return JSON.parse(data.choices[0].message.content);
  }
  return { chatJSON, enabled: config.aiEnabled };
}
module.exports = { createAiClient };
