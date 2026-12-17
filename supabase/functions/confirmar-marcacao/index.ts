// Envia por email (a partir do Gmail do estúdio):
//  - a confirmação de cada marcação nova: chamada pela base de dados quando entra uma marcação (supabase/email.sql);
//  - o lembrete na véspera: chamada todos os dias ao fim da tarde (supabase/lembretes.sql) com {"lembretes": true};
//  - o lembrete de manutenção: chamada todos os dias de manhã com {"manutencao": true} (supabase/manutencao-lista-espera.sql);
//  - o aviso de hora livre a quem está em lista de espera: chamada quando uma marcação é cancelada, com {"vagas": true};
//  - o aviso de hora mudada: o painel chama com {"booking_id": "...", "remarcada": true} depois de mudares a hora;
//  - o resumo do dia para o estúdio: chamada todas as manhãs com {"resumo": true} (supabase/resumo-dia.sql). Vai para o próprio Gmail do estúdio.
// Cada marcação só recebe um email de cada: as colunas email_sent_at e reminder_sent_at ficam preenchidas.
//
// Segredos (Supabase → Edge Functions → Secrets):
//   GMAIL_USER          o teu endereço Gmail
//   GMAIL_APP_PASSWORD  a palavra-passe de aplicação de 16 letras (não é a palavra-passe normal)
import nodemailer from 'npm:nodemailer@6.9.16';

const APP = Deno.env.get('APP_URL') ?? 'https://khroma-studio.github.io/';
const URL_DB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GMAIL = Deno.env.get('GMAIL_USER') ?? '';
const PASS = (Deno.env.get('GMAIL_APP_PASSWORD') ?? '').replace(/\s/g, '');

const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const rest = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(URL_DB + '/rest/v1/' + path, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(path.split('?')[0] + ': ' + r.status + ' ' + await r.text());
  return r.status === 204 ? null : r.json();
};

const pad = (n: number) => String(n).padStart(2, '0');
const hm = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const eur = (v: number) => Number(v).toLocaleString('pt-PT', { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const esc = (s: string) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const longDay = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
// "LUIS" ou "luis" passa a "Luis"; nomes já bem escritos ficam como estão
const nome = (n: string) => n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase()) : n;
const todayLisbon = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' });
const tomorrowLisbon = () => { const d = new Date(todayLisbon() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

type Kind = 'confirmacao' | 'lembrete' | 'remarcacao';
const TXT = {
  confirmacao: { col: 'email_sent_at', kicker: 'MARCAÇÃO CONFIRMADA ✓', intro: 'A sua marcação está confirmada. Estamos à sua espera 💅',
    subject: (w: string, h: string) => `Marcação confirmada · ${w}, ${h}`, lead: (st: string) => `A sua marcação no ${st} está confirmada.` },
  remarcacao: { col: 'email_sent_at', kicker: 'HORA ALTERADA 📅', intro: 'Mudámos a hora da sua marcação. Se não lhe der jeito, diga-nos e combinamos outra 💅',
    subject: (w: string, h: string) => `Hora alterada · ${w}, ${h}`, lead: (st: string) => `A hora da sua marcação no ${st} foi alterada. Fica assim:` },
  lembrete: { col: 'reminder_sent_at', kicker: 'LEMBRETE · É AMANHÃ', intro: 'Só para lembrar: amanhã temos encontro marcado 💅 Se não puder vir, avise-nos pela app.',
    subject: (_w: string, h: string) => `Lembrete: amanhã às ${h}`, lead: (st: string) => `Lembramos que amanhã tem marcação no ${st}.` },
};

function ics(studio: string, what: string, day: string, start: number, end: number) {
  const d = day.replace(/-/g, ''), t = (m: number) => pad(Math.floor(m / 60)) + pad(m % 60) + '00';
  const e = (x: string) => x.replace(/([,;\\])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nail Beauty//PT', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + d + t(start) + '-' + crypto.randomUUID() + '@nailbeauty',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;TZID=Europe/Lisbon:' + d + 'T' + t(start), 'DTEND;TZID=Europe/Lisbon:' + d + 'T' + t(end),
    'SUMMARY:' + e(studio + ' · ' + what), 'DESCRIPTION:' + e('Remarcar ou cancelar: ' + APP),
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(studio), 'END:VALARM',
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(studio), 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

function html(k: Kind, studio: string, first: string, when: string, time: string, service: string, price: string, disc: boolean, gcal: string, place = '') {
  const row = (k: string, v: string) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#6d6d6d;font-size:14px;width:90px">${k}</td><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#111;font-size:16px;font-weight:600">${v}</td></tr>`;
  return `<!doctype html><html lang="pt-PT"><body style="margin:0;background:#f2f2f2;font-family:Montserrat,Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 24px 20px;border-bottom:2px solid #111111" align="center"><img src="${APP}logo/logo-email.png" width="300" alt="${esc(studio)}" style="display:block;width:300px;max-width:100%;height:auto;border:0;color:#111111;font-family:Georgia,serif;font-size:22px"></td></tr>
<tr><td style="padding:28px 26px 8px">
<p style="margin:0 0 6px;color:#111111;font-size:13px;font-weight:700;letter-spacing:.12em">${TXT[k].kicker}</p>
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:600;font-size:26px;color:#111">Olá ${esc(first)}!</h1>
<p style="margin:0 0 18px;color:#333;font-size:15px;line-height:1.5">${TXT[k].intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row('Dia', esc(when))}${row('Hora', time)}${row('Serviço', esc(service))}${place ? row('Local', '🏠 ' + esc(place)) : ''}${row('Preço', price + (disc ? ' <span style="background:#111111;color:#ffffff;border-radius:99px;padding:2px 8px;font-size:12px">10.ª visita -50%</span>' : ''))}</table>
</td></tr>
<tr><td style="padding:18px 26px 6px" align="center">
<a href="${esc(gcal)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 22px;border-radius:999px">📅 Adicionar ao calendário</a>
${k !== 'lembrete' ? '<p style="margin:10px 0 0;color:#6d6d6d;font-size:12px">No iPhone, abra o ficheiro anexo (marcacao.ics).</p>' : ''}</td></tr>
<tr><td style="padding:18px 26px 26px;color:#555;font-size:14px;line-height:1.5" align="center">
Precisa de remarcar ou cancelar? Use a app:<br><a href="${APP}" style="color:#111111;font-weight:700">Abrir a app</a></td></tr>
<tr><td style="padding:16px;font-size:12px;color:#6d6d6d;border-top:1px solid #e5e5e5" align="center">${esc(studio)}</td></tr>
</table></td></tr></table></body></html>`;
}

// email simples (manutenção e hora livre) com o mesmo aspeto da confirmação
function simpleHtml(studio: string, kicker: string, first: string, body: string, btn: string, url: string) {
  return `<!doctype html><html lang="pt-PT"><body style="margin:0;background:#f2f2f2;font-family:Montserrat,Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 24px 20px;border-bottom:2px solid #111111" align="center"><img src="${APP}logo/logo-email.png" width="300" alt="${esc(studio)}" style="display:block;width:300px;max-width:100%;height:auto;border:0;color:#111111;font-family:Georgia,serif;font-size:22px"></td></tr>
<tr><td style="padding:28px 26px 8px">
<p style="margin:0 0 6px;color:#111111;font-size:13px;font-weight:700;letter-spacing:.12em">${kicker}</p>
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:600;font-size:26px;color:#111">Olá ${esc(first)}!</h1>
<p style="margin:0 0 8px;color:#333;font-size:15px;line-height:1.6">${body}</p>
</td></tr>
<tr><td style="padding:14px 26px 26px" align="center">
<a href="${esc(url)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 22px;border-radius:999px">${btn}</a></td></tr>
<tr><td style="padding:16px;font-size:12px;color:#6d6d6d;border-top:1px solid #e5e5e5" align="center">${esc(studio)}</td></tr>
</table></td></tr></table></body></html>`;
}

const daysSince = (d: string) => Math.round((Date.parse(todayLisbon() + 'T12:00:00Z') - Date.parse(d + 'T12:00:00Z')) / 864e5);

// lembrete de manutenção: a base de dados escolhe quem e marca como enviado (maint_claim)
async function sendMaint(studio: string, prize: string) {
  const rows: { id: string; first_name: string; email: string; last_visit: string; stamps: number }[] = await rest('rpc/maint_claim', { method: 'POST', body: '{}' });
  const out: Record<string, string> = {};
  for (const c of rows) {
    if (!c.email) continue;
    try {
      const first = nome(c.first_name.trim()), n = daysSince(c.last_visit), left = Math.max(0, 9 - c.stamps), url = APP + '#marcar';
      const loy = left ? `Faltam só ${left} visita${left > 1 ? 's' : ''} para ter ${prize.toLowerCase()}.` : `A sua próxima visita tem ${prize.toLowerCase()}!`;
      await transport().sendMail({
        from: { name: studio, address: GMAIL }, to: c.email, replyTo: GMAIL,
        subject: 'Está na hora da manutenção 💅',
        text: `Olá ${first}!\n\nJá passaram ${n} dias desde a sua última visita. Está na hora de cuidar das unhas.\n${loy}\n\nMarcar: ${url}\n\nAté já!`,
        html: simpleHtml(studio, 'ESTÁ NA HORA 💅', first, `Já passaram <b>${n} dias</b> desde a sua última visita. Está na hora da manutenção!<br><br>${esc(loy)}`, 'Marcar agora', url),
      });
      out[c.id] = 'enviado';
    } catch (e) {
      await rest('rpc/maint_unclaim', { method: 'POST', body: JSON.stringify({ p_client: c.id }) }).catch(() => {});
      out[c.id] = 'erro: ' + (e as Error).message;
    }
  }
  return out;
}

// hora livre: avisa quem está em lista de espera dos dias marcados como "pending" pela base de dados
async function sendVagas(studio: string) {
  const rows = await rest(`waitlist?pending=eq.true&notified_at=is.null&day=gte.${todayLisbon()}&select=*,clients(first_name,email)`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ pending: false, notified_at: new Date().toISOString() }) });
  const out: Record<string, string> = {};
  for (const w of rows ?? []) {
    if (!w.clients?.email) continue;
    try {
      const first = nome(w.clients.first_name.trim()), when = longDay(w.day), url = APP + '#marcar';
      await transport().sendMail({
        from: { name: studio, address: GMAIL }, to: w.clients.email, replyTo: GMAIL,
        subject: `Vagou uma hora · ${when}`,
        text: `Olá ${first}!\n\nFicou uma hora livre no dia ${when}, o dia em que estava em lista de espera.\nQuem marcar primeiro fica com ela.\n\nVer horas livres: ${url}\n\nAté já!`,
        html: simpleHtml(studio, 'VAGOU UMA HORA ✨', first, `Ficou uma hora livre na <b>${esc(when)}</b>, o dia em que estava em lista de espera.<br><br>Quem marcar primeiro fica com ela, por isso não espere muito!`, 'Ver horas livres', url),
      });
      out[w.id] = 'enviado';
    } catch (e) {
      await rest(`waitlist?id=eq.${w.id}`, { method: 'PATCH', body: JSON.stringify({ pending: true, notified_at: null }) }).catch(() => {});
      out[w.id] = 'erro: ' + (e as Error).message;
    }
  }
  return out;
}

// resumo do dia: um email de manhã para o próprio estúdio com as marcações de hoje
async function sendResumo(studio: string) {
  const day = todayLisbon();
  const rows: any[] = await rest(`bookings?day=eq.${day}&status=in.(marcada,caucao)&select=*,clients(first_name,last_name,phone,allergies,address),services(name)&order=start_min`);
  if (!rows.length) return 'sem marcações hoje (nada enviado)';
  const line = (b: any) => {
    const c = b.clients ?? {}, endMin = b.home ? b.end_min - (b.pre_min ?? 0) : b.end_min;
    const nm = nome(String(c.first_name ?? '').trim()) + (c.last_name ? ' ' + nome(String(c.last_name).trim()) : '');
    return { t: `${hm(b.start_min)}–${hm(endMin)}`, nm, sv: b.services?.name ?? '', home: !!b.home, alg: c.allergies ?? '', tel: c.phone ? '+' + c.phone : '', dep: b.status === 'caucao' };
  };
  const l = rows.map(line), when = longDay(day), total = rows.reduce((a, b) => a + Number(b.price ?? 0), 0);
  const text = `Marcações de hoje (${when}):\n\n` + l.map(x => `${x.t}  ${x.nm} · ${x.sv}${x.home ? ' (ao domicílio)' : ''}${x.dep ? ' (caução por pagar)' : ''}${x.alg ? '\n      ⚠ Alergias: ' + x.alg : ''}`).join('\n') + `\n\nTotal previsto: ${eur(total)}\nAbrir o painel: ${APP}estudio.html`;
  const items = l.map(x => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;font-weight:700;white-space:nowrap;vertical-align:top;font-size:15px">${esc(x.t)}</td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #e5e5e5;font-size:15px;color:#111">${esc(x.nm)}${x.home ? ' 🏠' : ''}<br><span style="color:#6d6d6d;font-size:13px">${esc(x.sv)}${x.dep ? ' · caução por pagar' : ''}${x.tel ? ' · ' + esc(x.tel) : ''}</span>${x.alg ? `<br><span style="color:#b00020;font-size:13px">⚠ Alergias: ${esc(x.alg)}</span>` : ''}</td></tr>`).join('');
  await transport().sendMail({
    from: { name: studio, address: GMAIL }, to: GMAIL,
    subject: `Hoje: ${rows.length} marcaç${rows.length > 1 ? 'ões' : 'ão'} · ${when}`, text,
    html: simpleHtml(studio, 'RESUMO DO DIA ☀️', 'Andy', `Hoje, <b>${esc(when)}</b>, tens <b>${rows.length}</b> marcaç${rows.length > 1 ? 'ões' : 'ão'} (total previsto ${esc(eur(total))}):<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${items}</table>`, 'Abrir o painel', APP + 'estudio.html'),
  });
  return 'enviado (' + rows.length + ')';
}

let mailer: ReturnType<typeof nodemailer.createTransport> | null = null;
const transport = () => mailer ??= nodemailer.createTransport({
  host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com', port: Number(Deno.env.get('SMTP_PORT') ?? 465), secure: true,
  auth: { user: GMAIL, pass: PASS }, tls: Deno.env.get('SMTP_TEST') ? { rejectUnauthorized: false } : undefined,
});

async function sendOne(id: string, studio: string, k: Kind = 'confirmacao') {
  const col = TXT[k].col;
  // reserva a marcação (assim nunca sai o mesmo email duas vezes); o lembrete só sai para marcações de amanhã
  const claimed = await rest(`bookings?id=eq.${id}&${col}=is.null&status=eq.marcada${k === 'lembrete' ? '&day=eq.' + tomorrowLisbon() : ''}&select=*,clients(*),services(name,minutes)`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ [col]: new Date().toISOString() }) });
  const b = claimed?.[0];
  if (!b) return 'já tratada';
  if (!b.clients?.email) return 'sem email (avisar por WhatsApp)';
  try {
    // vários serviços na mesma marcação: junta os nomes pela ordem escolhida (ex.: "Gelinho + Nail art")
    const ids: number[] = [b.service_id, ...(b.extra_ids ?? [])];
    let s = b.services;
    if (ids.length > 1) {
      const rows: { id: number; name: string }[] = await rest(`services?id=in.(${ids.map(Number).join(',')})&select=id,name`);
      s = { ...s, name: ids.map(i => rows.find(r => r.id === i)?.name).filter(Boolean).join(' + ') || s.name };
    }
    const c = { ...b.clients, first_name: nome(b.clients.first_name.trim()) }, when = longDay(b.day), d = b.day.replace(/-/g, ''), t = (m: number) => pad(Math.floor(m / 60)) + pad(m % 60) + '00';
    // ao domicílio: a hora de fim não inclui a viagem de volta; mostra a morada
    const endMin = b.home ? b.end_min - (b.pre_min ?? 0) : b.end_min, place = b.home ? 'Ao domicílio' + (b.clients.address ? ': ' + b.clients.address : '') : '';
    const gcal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(studio + ' · ' + s.name)
      + '&dates=' + d + 'T' + t(b.start_min) + '/' + d + 'T' + t(endMin) + '&ctz=Europe/Lisbon&details=' + encodeURIComponent('Remarcar ou cancelar: ' + APP);
    const price = eur(b.price);
    await transport().sendMail({
      from: { name: studio, address: GMAIL }, to: c.email, replyTo: GMAIL,
      subject: TXT[k].subject(when, hm(b.start_min)),
      text: `Olá ${c.first_name}!\n\n${TXT[k].lead(studio)}\n\nDia: ${when}\nHora: ${hm(b.start_min)}\nServiço: ${s.name}${place ? '\nLocal: ' + place : ''}\nPreço: ${price}${b.discount ? ' (10.ª visita, -50%)' : ''}\n\nAdicionar ao calendário: ${gcal}\nRemarcar ou cancelar: ${APP}\n\nAté já!`,
      html: html(k, studio, c.first_name, when, `${hm(b.start_min)}–${hm(endMin)}`, s.name, price, b.discount, gcal, place),
      attachments: k === 'lembrete' ? [] : [{ filename: 'marcacao.ics', content: ics(studio, s.name, b.day, b.start_min, endMin), contentType: 'text/calendar; charset=utf-8; method=PUBLISH' }],
    });
    return 'enviado';
  } catch (e) {
    await rest(`bookings?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ [col]: null }) }); // tenta outra vez da próxima
    throw e;
  }
}

Deno.serve(async req => {
  try {
    if (!GMAIL || !PASS) throw new Error('Faltam os segredos GMAIL_USER e GMAIL_APP_PASSWORD');
    const body = await req.json().catch(() => ({}));
    const st = (await rest('settings?id=eq.1&select=name,prize'))?.[0] ?? {};
    const studio = st.name ?? 'Nail & Beauty | Andy Zanotty';
    if (body.manutencao) return Response.json({ ok: true, resultado: await sendMaint(studio, st.prize ?? '50% de desconto') });
    if (body.resumo) return Response.json({ ok: true, resultado: await sendResumo(studio) });
    if (body.vagas) return Response.json({ ok: true, resultado: await sendVagas(studio) });
    let ids: string[] = [], k: Kind = 'confirmacao';
    if (body.lembretes) { k = 'lembrete'; ids = (await rest(`bookings?status=eq.marcada&reminder_sent_at=is.null&day=eq.${tomorrowLisbon()}&select=id&order=start_min`)).map((r: { id: string }) => r.id); }
    else if (body.pendentes) ids = (await rest(`bookings?status=eq.marcada&email_sent_at=is.null&day=gte.${todayLisbon()}&select=id&order=day,start_min`)).map((r: { id: string }) => r.id);
    else if (body.booking_id || body.record?.id) { ids = [body.booking_id ?? body.record.id]; if (body.remarcada) k = 'remarcacao'; }
    if (ids.some(i => !/^[0-9a-f-]{36}$/i.test(i))) throw new Error('id inválido');
    const out: Record<string, string> = {};
    for (const id of ids) { try { out[id] = await sendOne(id, studio, k); } catch (e) { out[id] = 'erro: ' + (e as Error).message; } }
    return Response.json({ ok: true, resultado: out });
  } catch (e) {
    return Response.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
});
