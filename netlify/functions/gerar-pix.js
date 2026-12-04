// Netlify Function: cria a cobrança Pix na NexusPag.
// A chave NUNCA fica no código: configure NEXUS_API_KEY no Netlify em Environment variables.
const PRICE = 27.90;
const API = 'https://nexuspag.com/api/pix/create';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};
const out = (statusCode, body) => ({ statusCode, headers: cors, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors, body: '' };
  if (event.httpMethod !== 'POST') return out(405, { error: 'Método não permitido' });

  const key = process.env.NEXUS_API_KEY;
  if (!key) return out(500, { error: 'Pagamento não configurado' });

  let email = '';
  try { email = String((JSON.parse(event.body || '{}')).email || '').slice(0, 80); } catch (e) {}

  const external_id = 'premium-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key.trim() },
      body: JSON.stringify({
        amount: Number(PRICE.toFixed(2)),
        description: 'RecMoney Premium' + (email ? ' - ' + email : ''),
        external_id,
        expiration: 1800
      })
    });

    const j = await r.json().catch(() => ({}));
    const t = (j && j.transaction) || (j && j.data && j.data.transaction);

    if (!r.ok || !t || !t.pix_copia_cola) {
      return out(502, {
        error: 'Não foi possível gerar o Pix agora',
        gateway_status: r.status,
        gateway_response: j
      });
    }

    return out(200, {
      external_id,
      amount: PRICE,
      pix_copia_cola: t.pix_copia_cola,
      qr_code_base64: t.qr_code_base64 || ''
    });
  } catch (e) {
    return out(502, {
      error: 'Falha ao falar com o provedor de pagamento',
      detalhe: e.message
    });
  }
};
