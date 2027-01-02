// Avisa o estúdio por email sempre que uma cliente marca pela app.
// Chamada pela base de dados quando entra uma marcação (supabase/aviso-marcacao.sql).
// Também avisa quando a cliente muda os serviços: {"booking_id": "...", "alterada": true} (supabase/mudar-servicos.sql),
// quando cancela: {"booking_id": "...", "cancelada": true}, e quando muda a hora: {"booking_id": "...", "mudada": true, "antes_dia": "2027-01-05", "antes_min": 600} (supabase/aviso-mudanca.sql).
// O endereço escreve-se no painel (Regras e avisos) e está na tabela studio_notify. Vazio = desligado.
// Usa os mesmos segredos da função confirmar-marcacao: GMAIL_USER e GMAIL_APP_PASSWORD.
import nodemailer from 'npm:nodemailer@6.9.16';

const APP = Deno.env.get('APP_URL') ?? 'https://khroma-studio.github.io/';
const URL_DB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GMAIL = Deno.env.get('GMAIL_USER') ?? '';
const PASS = (Deno.env.get('GMAIL_APP_PASSWORD') ?? '').replace(/\s/g, '');

const rest = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(URL_DB + '/rest/v1/' + path, { ...init, headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(path.split('?')[0] + ': ' + r.status);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const pad = (n: number) => String(n).padStart(2, '0');
const hm = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const eur = (v: number) => Number(v).toFixed(Number(v) % 1 ? 2 : 0).replace('.', ',') + ' €';
const esc = (s: string) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const longDay = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const nome = (n: string) => n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase()) : n;
const line = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

type Kind = 'nova' | 'alterada' | 'cancelada' | 'mudada';
const TIT: Record<Kind, [string, string]> = {
  nova: ['Nova marcação', 'Nova marcação de'], alterada: ['Serviços alterados', 'Serviços alterados na marcação de'],
  cancelada: ['Marcação cancelada', 'Marcação cancelada por'], mudada: ['Hora alterada', 'Hora alterada por'],
};

function html(studio: string, who: string, rows: [string, string][], note: string, k: Kind) {
  const row = ([k, v]: [string, string]) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#6d6d6d;font-size:14px;width:90px;vertical-align:top">${esc(k)}</td><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#111;font-size:16px;font-weight:600">${esc(v)}</td></tr>`;
  return `<!doctype html><html lang="pt-PT"><body style="margin:0;background:#f2f2f2;font-family:Montserrat,Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 24px 20px;border-bottom:2px solid #111111" align="center"><img src="${APP}logo/logo-email.png" width="300" alt="${esc(studio)}" style="display:block;width:300px;max-width:100%;height:auto;border:0;color:#111111;font-family:Georgia,serif;font-size:22px"></td></tr>
<tr><td style="padding:22px 26px 8px">
<p style="margin:0 0 6px;color:#111111;font-size:13px;font-weight:700;letter-spacing:.12em">${TIT[k][0].toUpperCase()}</p>
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:600;font-size:26px;color:#111">${esc(who)}</h1>
${note ? `<p style="margin:0 0 12px;color:#8a1f1f;font-size:15px;font-weight:700">${esc(note)}</p>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.map(row).join('')}</table>
</td></tr>
<tr><td style="padding:18px 26px 26px" align="center">
<a href="${APP}estudio.html" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 22px;border-radius:999px">Abrir o painel</a></td></tr>
<tr><td style="padding:16px;font-size:12px;color:#6d6d6d;border-top:1px solid #e5e5e5" align="center">${esc(studio)}</td></tr>
</table></td></tr></table></body></html>`;
}

async function send(id: string, k: Kind, antes: string) {
  const to = (await rest('studio_notify?id=eq.1&select=email'))?.[0]?.email;
  if (!to) return 'desligado';
  // reserva o aviso: só vale para marcações acabadas de fazer (ou de mudar) e nunca sai duas vezes
  const since = new Date(Date.now() - 36e5).toISOString();
  const b = (await rest(`bookings?id=eq.${id}&studio_notified_at=is.null&status=in.(${k === 'cancelada' ? 'cancelada' : 'marcada,caucao'})${k === 'nova' ? '&created_at=gte.' + since : ''}&select=*,clients(first_name,last_name,phone,allergies,last_visit)`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ studio_notified_at: new Date().toISOString() }) }))?.[0];
  if (!b) return 'já tratada';
  try {
    const st = (await rest('settings?id=eq.1&select=name'))?.[0] ?? {}, studio = st.name ?? 'KHRÔMA · Nail & Beauty';
    const ids: number[] = [b.service_id, ...(b.extra_ids ?? [])].map(Number);
    const sv: { id: number; name: string }[] = await rest(`services?id=in.(${ids.join(',')})&select=id,name`);
    const service = ids.map(i => sv.find(s => s.id === i)?.name).filter(Boolean).join(' + ');
    const c = b.clients ?? {}, who = line(nome(String(c.first_name ?? '').trim()) + ' ' + nome(String(c.last_name ?? '').trim())) || 'Cliente';
    const when = longDay(b.day), dep = b.status === 'caucao', off = b.discount ? ` (6.ª visita -${b.loyal_pct || 50}%)` : b.promo_pct ? ` (1.ª visita -${b.promo_pct}%)` : b.ref_pct ? ` (amiga -${b.ref_pct}%)` : '';
    const gone = k === 'cancelada', note = gone ? (b.deposit_paid_at ? 'A caução já estava paga. Combina com a cliente o que fazer.' : '') : dep ? 'Falta pagar a caução. A hora fica reservada até lá.' : '';
    const rows: [string, string][] = [['Dia', when], ['Hora', hm(b.start_min)], ['Serviço', service], ['Preço', eur(b.price) + off]];
    if (antes) rows.unshift(['Antes', antes]);
    if (b.home) rows.push(['Local', 'Ao domicílio']);
    if (c.phone) rows.push(['Contacto', '+' + c.phone]);
    if (!gone && !c.last_visit) rows.push(['Cliente', 'Primeira visita']);
    if (!gone && c.allergies) rows.push(['Alergias', c.allergies]);
    const mailer = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: GMAIL, pass: PASS } });
    await mailer.sendMail({
      from: { name: studio, address: GMAIL }, to, replyTo: GMAIL,
      subject: `${TIT[k][0]}: ${who} · ${when}, ${hm(b.start_min)}`,
      text: `${TIT[k][1]} ${who}\n${note ? note + '\n' : ''}\n` + rows.map(([k, v]) => k + ': ' + v).join('\n') + `\n\nAbrir o painel: ${APP}estudio.html`,
      html: html(studio, who, rows, note, k),
    });
    return 'enviado';
  } catch (e) {
    await rest(`bookings?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ studio_notified_at: null }) }).catch(() => {});
    throw e;
  }
}

Deno.serve(async req => {
  try {
    const { booking_id, alterada, cancelada, mudada, antes_dia, antes_min } = await req.json().catch(() => ({}));
    if (!/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(String(booking_id ?? ''))) return Response.json({ ok: false, erro: 'id inválido' }, { status: 400 });
    if (!GMAIL || !PASS) throw new Error('Faltam os segredos GMAIL_USER e GMAIL_APP_PASSWORD');
    const k: Kind = cancelada === true ? 'cancelada' : mudada === true ? 'mudada' : alterada === true ? 'alterada' : 'nova';
    // dia e hora antigos, só quando a hora mudou e vêm bem escritos
    const antes = k === 'mudada' && /^\d{4}-\d\d-\d\d$/.test(String(antes_dia)) && !isNaN(Date.parse(antes_dia)) && Number.isInteger(antes_min) && antes_min >= 0 && antes_min < 1440 ? longDay(antes_dia) + ', ' + hm(antes_min) : '';
    return Response.json({ ok: true, resultado: await send(booking_id, k, antes) });
  } catch (e) {
    console.error((e as Error).message);
    return Response.json({ ok: false, erro: 'não foi possível enviar' }, { status: 500 });
  }
});
