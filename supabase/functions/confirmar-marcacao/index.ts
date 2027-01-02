// Envia por email (a partir do Gmail do estúdio):
//  - a confirmação de cada marcação nova: chamada pela base de dados quando entra uma marcação (supabase/email.sql);
//  - o lembrete na véspera: chamada todos os dias ao fim da tarde (supabase/lembretes.sql) com {"lembretes": true};
//  - o lembrete de manutenção: chamada todos os dias de manhã com {"manutencao": true} (supabase/manutencao-lista-espera.sql);
//  - o aviso de hora livre a quem está em lista de espera: chamada quando uma marcação é cancelada, com {"vagas": true};
//  - o aviso de hora mudada: o painel chama com {"booking_id": "...", "remarcada": true} depois de mudares a hora;
//  - o aviso de serviços mudados: {"booking_id": "...", "servicos": true} (painel, ou supabase/mudar-servicos.sql quando é a cliente a mudar);
//  - os avisos no telemóvel (push): {"push_key": true} devolve a chave pública; os avisos saem junto com os emails;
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
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};

// ---- avisos no telemóvel (push) ----
// As chaves são geradas sozinhas na primeira vez que uma cliente ativa os avisos e ficam guardadas em push_config.
// Se algo falhar aqui, os emails continuam a sair normalmente.
let wp: any = null;
async function webpush() {
  if (wp) return wp;
  const mod: any = await import('npm:web-push@3.6.7'), w = mod.default ?? mod;
  let cfg = (await rest('push_config?id=eq.1&select=pub,priv'))?.[0];
  if (!cfg) {
    const k = w.generateVAPIDKeys();
    await rest('push_config', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ id: 1, pub: k.publicKey, priv: k.privateKey }) });
    cfg = (await rest('push_config?id=eq.1&select=pub,priv'))?.[0];
  }
  w.setVapidDetails('mailto:' + (GMAIL || 'estudio@example.com'), cfg.pub, cfg.priv);
  return wp = { w, pub: cfg.pub as string };
}
async function pushTo(clientId: string, title: string, text: string) {
  try {
    const subs: { id: string; endpoint: string; p256dh: string; auth: string }[] = await rest(`push_subs?client_id=eq.${clientId}&select=id,endpoint,p256dh,auth`);
    if (!subs.length) return;
    const { w } = await webpush();
    for (const s of subs) {
      try { await w.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body: text, url: APP }), { TTL: 86400 }); }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await rest(`push_subs?id=eq.${s.id}`, { method: 'DELETE' }).catch(() => {}); }
    }
  } catch (_) { /* os avisos nunca podem estragar o email */ }
}

const pad = (n: number) => String(n).padStart(2, '0');
const hm = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
type Lang = 'pt' | 'en' | 'es';
const LOC: Record<Lang, string> = { pt: 'pt-PT', en: 'en-GB', es: 'es-MX' };
const lg = (x: unknown): Lang => x === 'en' || x === 'es' ? x : 'pt';
const eurL = (v: number, l: Lang) => { const t = Number(v).toLocaleString(LOC[l], { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 }); return l === 'pt' ? t + ' €' : '€' + t; };
// nomes dos serviços de origem em EN/ES (os serviços novos usam name_en / name_es, escritos no painel)
const SVC_EN: Record<string, string> = { 'Verniz gel': 'Gel polish', 'Gel com Fibra de Vidro': 'Fibreglass gel', 'Nail Art': 'Nail Art', 'Pedicure': 'Pedicure' };
const SVC_ES: Record<string, string> = { 'Verniz gel': 'Esmalte en gel', 'Gel com Fibra de Vidro': 'Gel con fibra de vidrio', 'Nail Art': 'Nail Art', 'Pedicure': 'Pedicure' };
const svcName = (n: string, en: string | null, es: string | null, l: Lang) => {
  if (l === 'pt') return n;
  const own = (l === 'en' ? en : es)?.trim(); if (own) return own;
  const m = n.match(/^(Aplicação Unhas (?:de )?gel|Manutenção de gel) (\w+)$/);
  if (m) return m[1].startsWith('Aplic') ? (l === 'en' ? 'Gel nails (new set) ' : 'Uñas de gel (nuevas) ') + m[2] : (l === 'en' ? 'Gel infill ' : 'Mantenimiento de gel ') + m[2];
  const fv = n.match(/^Fibra de vidro (\w+)$/i);
  if (fv) return (l === 'en' ? 'Fibreglass nails ' : 'Uñas de fibra de vidrio ') + fv[1];
  return (l === 'en' ? SVC_EN : SVC_ES)[n] ?? n;
};
const eur = (v: number) => Number(v).toLocaleString('pt-PT', { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const esc = (s: string) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const longDay = (d: string, l: Lang = 'pt') => new Date(d + 'T12:00:00Z').toLocaleDateString(LOC[l], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
// "LUIS" ou "luis" passa a "Luis"; nomes já bem escritos ficam como estão
const nome = (n: string) => n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase()) : n;
const todayLisbon = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' });
const tomorrowLisbon = () => { const d = new Date(todayLisbon() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

type Kind = 'confirmacao' | 'lembrete' | 'remarcacao' | 'servicos';
const COL = { confirmacao: 'email_sent_at', remarcacao: 'email_sent_at', servicos: 'email_sent_at', lembrete: 'reminder_sent_at' };
// textos dos emails às clientes, nas 3 línguas
const TXT: Record<Lang, any> = {
  pt: { hi: (n: string) => `Olá ${n}!`, day: 'Dia', time: 'Hora', svc: 'Serviço', place: 'Local', price: 'Preço', home: 'Ao domicílio', disc: (n: number) => `6.ª visita -${n}%`, cal: '📅 Adicionar ao calendário', ics: 'No iPhone, abre o ficheiro anexo (marcacao.ics).',
    resched: 'Precisas de remarcar ou cancelar? Usa a app:', open: 'Abrir a app', icsDesc: 'Remarcar ou cancelar: ', bye: 'Até já!', calLine: 'Adicionar ao calendário: ', reLine: 'Remarcar ou cancelar: ', ref: (n: number) => `-${n}% por trazer uma amiga`, promo: (n: number) => `1.ª visita -${n}%`,
    confirmacao: { kicker: 'MARCAÇÃO CONFIRMADA ✓', intro: 'A tua marcação está confirmada. Estamos à tua espera 💅', subject: (w: string, h: string) => `Marcação confirmada · ${w}, ${h}`, lead: (st: string) => `A tua marcação no ${st} está confirmada.` },
    servicos: { kicker: 'SERVIÇOS ALTERADOS ✓', intro: 'Os serviços da tua marcação mudaram. Fica assim 💅', subject: (w: string, h: string) => `Serviços alterados · ${w}, ${h}`, lead: (st: string) => `Os serviços da tua marcação no ${st} mudaram. Fica assim:` },
    remarcacao: { kicker: 'HORA ALTERADA 📅', intro: 'Mudámos a hora da tua marcação. Se não te der jeito, diz-nos e combinamos outra 💅', subject: (w: string, h: string) => `Hora alterada · ${w}, ${h}`, lead: (st: string) => `A hora da tua marcação no ${st} foi alterada. Fica assim:` },
    lembrete: { kicker: 'LEMBRETE · É AMANHÃ', intro: 'Só para lembrar: amanhã temos encontro marcado 💅 Se não puderes vir, avisa-nos pela app.', subject: (_w: string, h: string) => `Lembrete: amanhã às ${h}`, lead: (st: string) => `Lembramos-te que amanhã tens marcação no ${st}.` },
    maint: { subject: 'Está na hora da manutenção 💅', kicker: 'ESTÁ NA HORA 💅', btn: 'Marcar agora', book: 'Marcar: ',
      body: (n: number) => `Já passaram ${n} dias desde a tua última visita. Está na hora de cuidar das unhas.`, bodyH: (n: number) => `Já passaram <b>${n} dias</b> desde a tua última visita. Está na hora da manutenção!`,
      loy: (left: number, prize: string) => left ? `${left > 1 ? 'Faltam' : 'Falta'} só ${left} visita${left > 1 ? 's' : ''} para teres ${prize}.` : `A tua próxima visita tem ${prize}!` },
    vaga: { subject: (w: string) => `Vagou uma hora · ${w}`, kicker: 'VAGOU UMA HORA ✨', btn: 'Ver horas livres', view: 'Ver horas livres: ',
      text: (w: string) => `Ficou uma hora livre em ${w}, o dia em que estavas em lista de espera.\nQuem marcar primeiro fica com ela.`, html: (w: string) => `Ficou uma hora livre em <b>${w}</b>, o dia em que estavas em lista de espera.<br><br>Quem marcar primeiro fica com ela, por isso não esperes muito!` } },
  en: { hi: (n: string) => `Hi ${n}!`, day: 'Day', time: 'Time', svc: 'Service', place: 'Place', price: 'Price', home: 'At your home', disc: (n: number) => `6th visit -${n}%`, cal: '📅 Add to calendar', ics: 'On iPhone, open the attached file (marcacao.ics).',
    resched: 'Need to reschedule or cancel? Use the app:', open: 'Open the app', icsDesc: 'Reschedule or cancel: ', bye: 'See you soon!', calLine: 'Add to calendar: ', reLine: 'Reschedule or cancel: ', ref: (n: number) => `-${n}% for bringing a friend`, promo: (n: number) => `1st visit -${n}%`,
    confirmacao: { kicker: 'BOOKING CONFIRMED ✓', intro: 'Your booking is confirmed. We look forward to seeing you 💅', subject: (w: string, h: string) => `Booking confirmed · ${w}, ${h}`, lead: (st: string) => `Your booking at ${st} is confirmed.` },
    servicos: { kicker: 'SERVICES CHANGED ✓', intro: 'The services in your booking have changed. Here it is now 💅', subject: (w: string, h: string) => `Services changed · ${w}, ${h}`, lead: (st: string) => `The services in your booking at ${st} have changed. Here it is now:` },
    remarcacao: { kicker: 'TIME CHANGED 📅', intro: "We have changed the time of your booking. If it doesn't suit you, let us know and we'll find another 💅", subject: (w: string, h: string) => `Time changed · ${w}, ${h}`, lead: (st: string) => `The time of your booking at ${st} has changed. It is now:` },
    lembrete: { kicker: 'REMINDER · IT IS TOMORROW', intro: "Just a reminder: we have an appointment tomorrow 💅 If you can't make it, let us know in the app.", subject: (_w: string, h: string) => `Reminder: tomorrow at ${h}`, lead: (st: string) => `A reminder that you have a booking at ${st} tomorrow.` },
    maint: { subject: 'Time for your infill 💅', kicker: "IT'S TIME 💅", btn: 'Book now', book: 'Book: ',
      body: (n: number) => `It has been ${n} days since your last visit. Time to look after your nails.`, bodyH: (n: number) => `It has been <b>${n} days</b> since your last visit. Time for an infill!`,
      loy: (left: number, prize: string) => left ? `Only ${left} more visit${left > 1 ? 's' : ''} to get ${prize}.` : `Your next visit gets ${prize}!` },
    vaga: { subject: (w: string) => `A slot opened up · ${w}`, kicker: 'A SLOT OPENED UP ✨', btn: 'See free times', view: 'See free times: ',
      text: (w: string) => `A slot has opened up on ${w}, the day you were waiting for.\nWhoever books first gets it.`, html: (w: string) => `A slot has opened up on <b>${w}</b>, the day you were waiting for.<br><br>Whoever books first gets it, so don't wait too long!` } },
  es: { hi: (n: string) => `¡Hola ${n}!`, day: 'Día', time: 'Hora', svc: 'Servicio', place: 'Lugar', price: 'Precio', home: 'A domicilio', disc: (n: number) => `6.ª visita -${n}%`, cal: '📅 Agregar al calendario', ics: 'En iPhone, abre el archivo adjunto (marcacao.ics).',
    resched: '¿Necesitas cambiar o cancelar? Usa la app:', open: 'Abrir la app', icsDesc: 'Cambiar o cancelar: ', bye: '¡Hasta pronto!', calLine: 'Agregar al calendario: ', reLine: 'Cambiar o cancelar: ', ref: (n: number) => `-${n}% por traer a una amiga`, promo: (n: number) => `1.ª visita -${n}%`,
    confirmacao: { kicker: 'RESERVA CONFIRMADA ✓', intro: 'Tu reserva está confirmada. Te esperamos 💅', subject: (w: string, h: string) => `Reserva confirmada · ${w}, ${h}`, lead: (st: string) => `Tu reserva en ${st} está confirmada.` },
    servicos: { kicker: 'SERVICIOS CAMBIADOS ✓', intro: 'Los servicios de tu reserva cambiaron. Queda así 💅', subject: (w: string, h: string) => `Servicios cambiados · ${w}, ${h}`, lead: (st: string) => `Los servicios de tu reserva en ${st} cambiaron. Queda así:` },
    remarcacao: { kicker: 'HORARIO CAMBIADO 📅', intro: 'Cambiamos el horario de tu reserva. Si no te acomoda, avísanos y acordamos otro 💅', subject: (w: string, h: string) => `Horario cambiado · ${w}, ${h}`, lead: (st: string) => `El horario de tu reserva en ${st} cambió. Queda así:` },
    lembrete: { kicker: 'RECORDATORIO · ES MAÑANA', intro: 'Solo para recordarte: mañana tenemos cita 💅 Si no puedes venir, avísanos por la app.', subject: (_w: string, h: string) => `Recordatorio: mañana a las ${h}`, lead: (st: string) => `Te recordamos que mañana tienes una reserva en ${st}.` },
    maint: { subject: 'Es hora del mantenimiento 💅', kicker: 'ES HORA 💅', btn: 'Reservar ahora', book: 'Reservar: ',
      body: (n: number) => `Han pasado ${n} días desde tu última visita. Es hora de cuidar tus uñas.`, bodyH: (n: number) => `Han pasado <b>${n} días</b> desde tu última visita. ¡Es hora del mantenimiento!`,
      loy: (left: number, prize: string) => left ? `Solo faltan ${left} visita${left > 1 ? 's' : ''} para tener ${prize}.` : `¡Tu próxima visita tiene ${prize}!` },
    vaga: { subject: (w: string) => `Se liberó un horario · ${w}`, kicker: 'SE LIBERÓ UN HORARIO ✨', btn: 'Ver horarios libres', view: 'Ver horarios libres: ',
      text: (w: string) => `Se liberó un horario el ${w}, el día en que estabas en lista de espera.\nQuien reserve primero se queda con él.`, html: (w: string) => `Se liberó un horario el <b>${w}</b>, el día en que estabas en lista de espera.<br><br>Quien reserve primero se queda con él, ¡así que no esperes mucho!` } },
};
// "50% de desconto" (texto do prémio, escrito em português no painel) para as outras línguas
const prizeL = (p: string, l: Lang) => { const m = p.match(/^(\d+)\s*%/); return l === 'pt' || !m ? p.toLowerCase() : l === 'en' ? m[1] + '% off' : m[1] + '% de descuento'; };

// desenhos dos emails (ficheiros em desenhos/email/ no site); largura e altura em que aparecem
const ART = { confirmacao: ['confirmada', 118, 140], lembrete: ['amanha', 116, 140], remarcacao: ['agenda', 126, 140], servicos: ['agenda', 126, 140], manutencao: ['manutencao', 110, 140], vaga: ['vaga', 137, 120] } as const;
const art = (k?: keyof typeof ART) => k ? `<tr><td style="padding:26px 24px 0" align="center"><img src="${APP}desenhos/email/${ART[k][0]}.png" width="${ART[k][1]}" height="${ART[k][2]}" alt="" style="display:block;border:0"></td></tr>\n` : '';

function ics(studio: string, what: string, day: string, start: number, end: number, l: Lang) {
  const d = day.replace(/-/g, ''), t = (m: number) => pad(Math.floor(m / 60)) + pad(m % 60) + '00';
  const e = (x: string) => x.replace(/([,;\\])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nail Beauty//PT', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + d + t(start) + '-' + crypto.randomUUID() + '@nailbeauty',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;TZID=Europe/Lisbon:' + d + 'T' + t(start), 'DTEND;TZID=Europe/Lisbon:' + d + 'T' + t(end),
    'SUMMARY:' + e(studio + ' · ' + what), 'DESCRIPTION:' + e(TXT[l].icsDesc + APP),
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(studio), 'END:VALARM',
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(studio), 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

function html(k: Kind, l: Lang, studio: string, first: string, when: string, time: string, service: string, price: string, disc: string, gcal: string, place = '') {
  const X = TXT[l];
  const row = (k: string, v: string) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#6d6d6d;font-size:14px;width:90px">${k}</td><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#111;font-size:16px;font-weight:600">${v}</td></tr>`;
  return `<!doctype html><html lang="${l === 'pt' ? 'pt-PT' : l === 'en' ? 'en' : 'es-419'}"><body style="margin:0;background:#f2f2f2;font-family:Montserrat,Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 24px 20px;border-bottom:2px solid #111111" align="center"><img src="${APP}logo/logo-email.png" width="300" alt="${esc(studio)}" style="display:block;width:300px;max-width:100%;height:auto;border:0;color:#111111;font-family:Georgia,serif;font-size:22px"></td></tr>
${art(k)}<tr><td style="padding:22px 26px 8px">
<p style="margin:0 0 6px;color:#111111;font-size:13px;font-weight:700;letter-spacing:.12em">${X[k].kicker}</p>
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:600;font-size:26px;color:#111">${esc(X.hi(first))}</h1>
<p style="margin:0 0 18px;color:#333;font-size:15px;line-height:1.5">${X[k].intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row(X.day, esc(when))}${row(X.time, time)}${row(X.svc, esc(service))}${place ? row(X.place, '🏠 ' + esc(place)) : ''}${row(X.price, price + (disc ? ` <span style="background:#111111;color:#ffffff;border-radius:99px;padding:2px 8px;font-size:12px;white-space:nowrap">${disc}</span>` : ''))}</table>
</td></tr>
<tr><td style="padding:18px 26px 6px" align="center">
<a href="${esc(gcal)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 22px;border-radius:999px">${X.cal}</a>
${k !== 'lembrete' ? `<p style="margin:10px 0 0;color:#6d6d6d;font-size:12px">${X.ics}</p>` : ''}</td></tr>
<tr><td style="padding:18px 26px 26px;color:#555;font-size:14px;line-height:1.5" align="center">
${X.resched}<br><a href="${APP}" style="color:#111111;font-weight:700">${X.open}</a></td></tr>
<tr><td style="padding:16px;font-size:12px;color:#6d6d6d;border-top:1px solid #e5e5e5" align="center">${esc(studio)}</td></tr>
</table></td></tr></table></body></html>`;
}

// email simples (manutenção e hora livre) com o mesmo aspeto da confirmação
function simpleHtml(studio: string, kicker: string, first: string, body: string, btn: string, url: string, l: Lang = 'pt', pic?: keyof typeof ART) {
  return `<!doctype html><html lang="${l === 'pt' ? 'pt-PT' : l === 'en' ? 'en' : 'es-419'}"><body style="margin:0;background:#f2f2f2;font-family:Montserrat,Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 24px 20px;border-bottom:2px solid #111111" align="center"><img src="${APP}logo/logo-email.png" width="300" alt="${esc(studio)}" style="display:block;width:300px;max-width:100%;height:auto;border:0;color:#111111;font-family:Georgia,serif;font-size:22px"></td></tr>
${art(pic)}<tr><td style="padding:22px 26px 8px">
<p style="margin:0 0 6px;color:#111111;font-size:13px;font-weight:700;letter-spacing:.12em">${kicker}</p>
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:600;font-size:26px;color:#111">${esc(TXT[l].hi(first))}</h1>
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
  const langs: { id: string; lang: string }[] = rows.length ? await rest(`clients?id=in.(${rows.map(r => r.id).join(',')})&select=id,lang`).catch(() => []) : [];
  for (const c of rows) {
    if (!c.email) continue;
    try {
      const l = lg(langs.find(x => x.id === c.id)?.lang), M = TXT[l].maint;
      const first = nome(c.first_name.trim()), n = daysSince(c.last_visit), left = Math.max(0, 5 - c.stamps), url = APP + '#marcar';
      const loy = M.loy(left, prizeL(prize, l));
      await transport().sendMail({
        from: { name: studio, address: GMAIL }, to: c.email, replyTo: GMAIL,
        subject: M.subject,
        text: `${TXT[l].hi(first)}\n\n${M.body(n)}\n${loy}\n\n${M.book}${url}\n\n${TXT[l].bye}`,
        html: simpleHtml(studio, M.kicker, first, `${M.bodyH(n)}<br><br>${esc(loy)}`, M.btn, url, l, 'manutencao'),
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
  const rows = await rest(`waitlist?pending=eq.true&notified_at=is.null&day=gte.${todayLisbon()}&select=*,clients(first_name,email,lang)`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ pending: false, notified_at: new Date().toISOString() }) });
  const out: Record<string, string> = {};
  for (const w of rows ?? []) {
    if (!w.clients?.email) continue;
    try {
      const l = lg(w.clients.lang), V = TXT[l].vaga;
      const first = nome(w.clients.first_name.trim()), when = longDay(w.day, l), url = APP + '#marcar';
      await transport().sendMail({
        from: { name: studio, address: GMAIL }, to: w.clients.email, replyTo: GMAIL,
        subject: V.subject(when),
        text: `${TXT[l].hi(first)}\n\n${V.text(when)}\n\n${V.view}${url}\n\n${TXT[l].bye}`,
        html: simpleHtml(studio, V.kicker, first, V.html(esc(when)), V.btn, url, l, 'vaga'),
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
  const rows: any[] = await rest(`bookings?day=eq.${day}&status=in.(marcada,caucao)&select=*,clients(first_name,last_name,phone,allergies,address,stamps)&order=start_min`);
  if (!rows.length) return 'sem marcações hoje (nada enviado)';
  // todos os serviços de cada marcação, com o preço e o desconto; a 6.ª visita já conta com o desconto que entra ao concluir
  const svs: { id: number; name: string; price: number }[] = await rest('services?select=id,name,price'), six = Number((await rest('settings?id=eq.1&select=loyal_pct'))?.[0]?.loyal_pct) || 0;
  const line = (b: any) => {
    const c = b.clients ?? {}, endMin = b.home ? b.end_min - (b.pre_min ?? 0) : b.end_min;
    const nm = nome(String(c.first_name ?? '').trim()) + (c.last_name ? ' ' + nome(String(c.last_name).trim()) : '');
    const l = [b.service_id, ...(b.extra_ids ?? [])].map((i: number) => svs.find(s => s.id === i)).filter(Boolean) as typeof svs, late = !b.discount && six > 0 && (c.stamps ?? 0) >= 5;
    const price = late ? Math.round(l.reduce((a, s) => a + Number(s.price), 0) * (100 - six)) / 100 + Number(b.home_fee ?? 0) : Number(b.price ?? 0);
    const off = late ? `6.ª visita -${six}%` : b.discount ? `6.ª visita -${b.loyal_pct || 50}%` : b.promo_pct ? `1.ª visita -${b.promo_pct}%` : b.ref_pct ? `amiga -${b.ref_pct}%` : '';
    return { t: `${hm(b.start_min)}–${hm(endMin)}`, nm, sv: l.map(s => s.name).join(' + '), price, pr: eur(price) + (off ? ` (${off})` : ''), home: !!b.home, alg: c.allergies ?? '', tel: c.phone ? '+' + c.phone : '', dep: b.status === 'caucao' };
  };
  const l = rows.map(line), when = longDay(day), total = l.reduce((a, x) => a + x.price, 0);
  const text = `Marcações de hoje (${when}):\n\n` + l.map(x => `${x.t}  ${x.nm} · ${x.sv} · ${x.pr}${x.home ? ' (ao domicílio)' : ''}${x.dep ? ' (caução por pagar)' : ''}${x.alg ? '\n      ⚠ Alergias: ' + x.alg : ''}`).join('\n') + `\n\nTotal previsto: ${eur(total)}\nAbrir o painel: ${APP}estudio.html`;
  const items = l.map(x => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;font-weight:700;white-space:nowrap;vertical-align:top;font-size:15px">${esc(x.t)}</td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #e5e5e5;font-size:15px;color:#111">${esc(x.nm)}${x.home ? ' 🏠' : ''}<br><span style="color:#6d6d6d;font-size:13px">${esc(x.sv)}<br><b style="color:#111">${esc(x.pr)}</b>${x.dep ? ' · caução por pagar' : ''}${x.tel ? ' · ' + esc(x.tel) : ''}</span>${x.alg ? `<br><span style="color:#b00020;font-size:13px">⚠ Alergias: ${esc(x.alg)}</span>` : ''}</td></tr>`).join('');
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
  const col = COL[k];
  // reserva a marcação (assim nunca sai o mesmo email duas vezes); o lembrete só sai para marcações de amanhã
  const claimed = await rest(`bookings?id=eq.${id}&${col}=is.null&status=eq.marcada${k === 'lembrete' ? '&day=eq.' + tomorrowLisbon() : ''}&select=*,clients(*),services(name,minutes,name_en,name_es)`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ [col]: new Date().toISOString() }) });
  const b = claimed?.[0];
  if (!b) return 'já tratada';
  const pushMsg = () => { const X = TXT[lg(b.clients.lang)]; return pushTo(b.client_id ?? b.clients.id, studio, X[k].subject(longDay(b.day, lg(b.clients.lang)), hm(b.start_min))); };
  if (!b.clients?.email) { await pushMsg(); return 'sem email (avisar por WhatsApp)'; }
  try {
    const l = lg(b.clients.lang), X = TXT[l];
    // vários serviços na mesma marcação: junta os nomes pela ordem escolhida (ex.: "Gelinho + Nail art")
    const ids: number[] = [b.service_id, ...(b.extra_ids ?? [])];
    let s = b.services;
    if (ids.length > 1) {
      const rows: { id: number; name: string; name_en?: string; name_es?: string }[] = await rest(`services?id=in.(${ids.map(Number).join(',')})&select=*`);
      s = { ...s, name: ids.map(i => { const r = rows.find(x => x.id === i); return r ? svcName(r.name, r.name_en ?? null, r.name_es ?? null, l) : ''; }).filter(Boolean).join(' + ') || s.name };
    } else s = { ...s, name: svcName(s.name, s.name_en ?? null, s.name_es ?? null, l) };
    const c = { ...b.clients, first_name: nome(b.clients.first_name.trim()) }, when = longDay(b.day, l), d = b.day.replace(/-/g, ''), t = (m: number) => pad(Math.floor(m / 60)) + pad(m % 60) + '00';
    // ao domicílio: a hora de fim não inclui a viagem de volta; mostra a morada
    const endMin = b.home ? b.end_min - (b.pre_min ?? 0) : b.end_min, place = b.home ? X.home + (b.clients.address ? ': ' + b.clients.address : '') : '';
    const gcal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(studio + ' · ' + s.name)
      + '&dates=' + d + 'T' + t(b.start_min) + '/' + d + 'T' + t(endMin) + '&ctz=Europe/Lisbon&details=' + encodeURIComponent(X.icsDesc + APP);
    const price = eurL(b.price, l), why = b.discount ? X.disc(b.loyal_pct || 50) : b.promo_pct ? X.promo(b.promo_pct) : b.ref_pct ? X.ref(b.ref_pct) : ''; // porque é que o preço tem desconto
    await transport().sendMail({
      from: { name: studio, address: GMAIL }, to: c.email, replyTo: GMAIL,
      subject: X[k].subject(when, hm(b.start_min)),
      text: `${X.hi(c.first_name)}\n\n${X[k].lead(studio)}\n\n${X.day}: ${when}\n${X.time}: ${hm(b.start_min)}\n${X.svc}: ${s.name}${place ? '\n' + X.place + ': ' + place : ''}\n${X.price}: ${price}${why ? ` (${why})` : ''}\n\n${X.calLine}${gcal}\n${X.reLine}${APP}\n\n${X.bye}`,
      html: html(k, l, studio, c.first_name, when, `${hm(b.start_min)}–${hm(endMin)}`, s.name, price, why, gcal, place),
      attachments: k === 'lembrete' ? [] : [{ filename: 'marcacao.ics', content: ics(studio, s.name, b.day, b.start_min, endMin, l), contentType: 'text/calendar; charset=utf-8; method=PUBLISH' }],
    });
    await pushMsg();
    return 'enviado';
  } catch (e) {
    await rest(`bookings?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ [col]: null }) }); // tenta outra vez da próxima
    throw e;
  }
}

// o painel chama esta função a partir do navegador: sem estas autorizações (CORS) o navegador bloqueia o pedido e o email não sai
const CORS = { 'Access-Control-Allow-Origin': new URL(APP).origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const r = await handle(req);
  for (const [k, v] of Object.entries(CORS)) r.headers.set(k, v);
  return r;
});
async function handle(req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.push_key) return Response.json({ key: (await webpush()).pub }); // chave pública para a cliente ativar os avisos
    if (!GMAIL || !PASS) throw new Error('Faltam os segredos GMAIL_USER e GMAIL_APP_PASSWORD');
    const st = (await rest('settings?id=eq.1&select=name,prize'))?.[0] ?? {};
    const studio = st.name ?? 'Nail & Beauty | Andy Zanotty';
    if (body.manutencao) return Response.json({ ok: true, resultado: await sendMaint(studio, st.prize ?? '50% de desconto') });
    if (body.resumo) return Response.json({ ok: true, resultado: await sendResumo(studio) });
    if (body.vagas) return Response.json({ ok: true, resultado: await sendVagas(studio) });
    let ids: string[] = [], k: Kind = 'confirmacao';
    if (body.lembretes) { k = 'lembrete'; ids = (await rest(`bookings?status=eq.marcada&reminder_sent_at=is.null&day=eq.${tomorrowLisbon()}&select=id&order=start_min`)).map((r: { id: string }) => r.id); }
    else if (body.pendentes) ids = (await rest(`bookings?status=eq.marcada&email_sent_at=is.null&day=gte.${todayLisbon()}&select=id&order=day,start_min`)).map((r: { id: string }) => r.id);
    else if (body.booking_id || body.record?.id) { ids = [body.booking_id ?? body.record.id]; k = body.remarcada ? 'remarcacao' : body.servicos ? 'servicos' : k; }
    if (ids.some(i => !/^[0-9a-f-]{36}$/i.test(i))) throw new Error('id inválido');
    const out: Record<string, string> = {};
    for (const id of ids) { try { out[id] = await sendOne(id, studio, k); } catch (e) { out[id] = 'erro: ' + (e as Error).message; } }
    return Response.json({ ok: true, resultado: out });
  } catch (e) {
    return Response.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}
