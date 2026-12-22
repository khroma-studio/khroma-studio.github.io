// Funções partilhadas pela app da cliente e pelo painel do estúdio
window.U = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // "LUIS" ou "luis" passa a "Luis"; nomes já bem escritos ficam como estão
  const nome = n => { n = String(n || '').trim(); return n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase()) : n; };
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const today = () => iso(new Date());
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const EN = window.LANG === 'en', ES = window.LANG === 'es';
  const WD = ES ? ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] : EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MO = ES ? ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] : EN ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const nice = s => { const d = parse(s); return WD[d.getDay()] + ', ' + d.getDate() + ' ' + MO[d.getMonth()]; };
  const hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const eur = v => { const t = (Math.round(Number(v) * 100) / 100).toLocaleString(ES ? 'es-MX' : EN ? 'en-GB' : 'pt-PT', { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 }); return EN || ES ? '€' + t : t + '\u00a0€'; };
  const N = 6;
  const bottle = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="7" rx="1.5" fill="${on ? '#111' : '#111'}"/><path d="M6 11a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="${on ? '#111' : '#11111155'}"/><rect x="8" y="12" width="3" height="6" rx="1.5" fill="#ffffff88"/></svg>`;
  const card = (studio, name, stamps) => {
    const next = stamps >= N - 1;
    return `<div class="lcard${next ? ' win' : ''}" aria-label="Cartão fidelidade: ${stamps} de ${N} visitas">
      <img class="khc" src="logo/khroma-preto.png" alt="${esc(studio)}" width="900" height="323"><div class="cn">${esc(name)}</div>
      <div class="stamps">${Array.from({ length: N }, (_, i) => i === N - 1
        ? `<div class="st off50 ${i < stamps ? 'on' : ''}">-50%</div>`
        : `<div class="st ${i < stamps ? 'on' : ''}"><img src="logo/carimbo.png" alt=""><b>${i + 1}</b></div>`).join('')}</div>
      <div class="pbar" aria-hidden="true"><i style="width:${Math.round(Math.min(stamps, N - 1) / (N - 1) * 100)}%"></i></div>
      <div class="ft"><span>${Math.min(stamps, N)}/${N} visitas</span><span class="prize">${next ? 'Próxima: -50%!' : '6.ª visita -50%'}</span></div>
    </div>`;
  };
  let tt;
  const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), Math.max(2800, m.length * 55)); };
  const ERR = {
    ocupado: 'Essa hora acabou de ser marcada por outra pessoa. Escolhe outra.',
    hora_invalida: 'Essa hora não cabe no horário do estúdio para este serviço.',
    hora_passada: 'Essa hora já passou.',
    dia_invalido: 'Não é possível marcar nesse dia.',
    limite_marcacoes: 'Já tens 2 marcações futuras. Cancela uma para marcar outra.',
    cliente_desconhecida: 'Não encontrámos o teu cartão. Regista-te outra vez.',
    sem_sobreposicao: 'Essa hora já está ocupada. Escolhe outra.',
    'exclusion constraint': 'Essa hora já está ocupada. Escolhe outra.',
    clients_email_key: 'Já existe uma cliente com esse email.',
    clients_phone_check: 'Contacto inválido.',
    bloqueada: 'Não é possível marcar pela app. Por favor contacta o estúdio.',
    estrelas: 'Escolhe de 1 a 5 estrelas.',
    antecedencia: 'Faltam menos de 24 horas para a marcação. Para alterar ou cancelar, fala com o estúdio.',
    marcacao_inexistente: 'Essa marcação já não existe. Atualiza a página.',
    reschedule_booking: 'Falta um passo do lado do estúdio para alterar horários. Contacta o estúdio.',
    hora_bloqueada: 'Essa hora está bloqueada. Escolhe outra.',
    dia_fechado: 'O estúdio está fechado nesse dia. Escolhe outro dia.',
    servico_invalido: 'Esse serviço já não está disponível.',
    domicilio_nao_autorizado: 'O atendimento ao domicílio não está disponível para ti. Fala com o estúdio.',
    lista_espera_cheia: 'Só podes estar em lista de espera para 3 dias ao mesmo tempo.',
    servicos_a_mais: 'Podes escolher até 4 serviços na mesma marcação.',
    ja_tratada: 'Esta marcação já foi tratada.',
    codigo_invalido: 'Esse código não existe. Confirma com a tua amiga.',
    ja_indicada: 'Já usaste o código de uma amiga.',
    ja_tem_visitas: 'O código de amiga só vale antes da primeira visita.',
    proprio_codigo: 'Esse é o teu próprio código. Dá-o a uma amiga.',
    sem_permissao: 'Sem permissão. Entra com o email do estúdio.'
  };
  const errMsg = e => { const m = (e && (e.message || e.details)) || ''; const k = Object.keys(ERR).find(k => m.includes(k)); return k ? ERR[k] : 'Não foi possível ligar ao servidor. Tenta outra vez.'; };
  // horas livres para um serviço num dia
  // buf: minutos de limpeza depois do serviço (só contam para não colar na marcação seguinte)
  // horário de um dia: {o, c, ls, le} (minutos) ou null se estiver fechado. Domingo fecha sempre.
  const hoursFor = (set, day) => {
    if (parse(day).getDay() === 0) return null;
    const w = set.week && set.week[parse(day).getDay()];
    if (w) return w.x ? null : { o: w.o, c: w.c, ls: w.ls || 0, le: w.le || 0 };
    return { o: set.open_min, c: set.close_min, ls: set.lunch_start, le: set.lunch_end };
  };
  const dayOpen = (set, day) => !!hoursFor(set, day);
  const freeSlots = (set, day, minutes, taken, buf = set.buffer_min || 0) => {
    const out = [], now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), h = hoursFor(set, day);
    if (!h) return out;
    for (let s = h.o; s + minutes <= h.c; s += set.slot_step) {
      const e = s + minutes;
      if (h.le > h.ls && s < h.le && e > h.ls) continue;
      if (day === today() && s <= nowMin) continue;
      if (taken.some(t => t.day === day && s < t.end_min && e + buf > t.start_min)) continue;
      out.push(s);
    }
    return out;
  };
  const sb = () => {
    const c = window.CONFIG || {};
    if (!window.supabase || !c.SUPABASE_URL || c.SUPABASE_URL.includes('O-TEU-PROJETO')) return null;
    return window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY);
  };
  // "Adicionar ao calendário": iPhone/iPad abre o Calendário; os outros abrem o Google Calendar
  const calLink = (studio, what, day, start, end, url) => {
    const d = day.replace(/-/g, ''), t = m => pad(Math.floor(m / 60)) + pad(m % 60) + '00';
    const title = studio + ' · ' + what, desc = 'Remarcar ou cancelar: ' + url;
    if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) {
      const e = x => x.replace(/([,;\\])/g, '\\$1');
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nail Beauty//PT', 'BEGIN:VEVENT',
        'UID:' + d + t(start) + '-' + Math.random().toString(36).slice(2) + '@nailbeauty', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
        'DTSTART:' + d + 'T' + t(start), 'DTEND:' + d + 'T' + t(end), 'SUMMARY:' + e(title), 'DESCRIPTION:' + e(desc),
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(title), 'END:VALARM',
        'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(title), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + d + 'T' + t(start) + '/' + d + 'T' + t(end)
      + '&ctz=Europe/Lisbon&details=' + encodeURIComponent(desc);
  };
  const longDay = day => parse(day).toLocaleDateString(ES ? 'es-MX' : EN ? 'en-GB' : 'pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  // Calendário de um mês. ym = 'AAAA-MM'; info(dia) => { off, cls, badge, label }
  const MOL = ES ? ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] : EN ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const month = (ym, sel, info, canPrev, canNext) => {
    const [y, m] = ym.split('-').map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7, cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span></span>');
    for (let d = 1; d <= n; d++) {
      const day = `${y}-${pad(m)}-${pad(d)}`, o = info(day) || {}, t = day === today();
      cells.push(`<button type="button" data-cal="${day}" ${o.off ? 'disabled' : ''} aria-pressed="${day === sel}" class="${o.cls || ''}${t ? ' hoje' : ''}" aria-label="${d} de ${MOL[m - 1]}${o.label ? ', ' + o.label : ''}">${d}${o.badge != null ? `<i>${o.badge}</i>` : ''}</button>`);
    }
    return `<div class="cal"><div class="calh"><button type="button" class="calnav" data-calnav="-1" ${canPrev ? '' : 'disabled'} aria-label="Mês anterior">‹</button><b>${MOL[m - 1]} ${y}</b><button type="button" class="calnav" data-calnav="1" ${canNext ? '' : 'disabled'} aria-label="Mês seguinte">›</button></div>
      <div class="calw">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(w => `<span>${w}</span>`).join('')}</div><div class="calg">${cells.join('')}</div></div>`;
  };
  const ymOf = d => d.slice(0, 7);
  const ymAdd = (ym, k) => { const [y, m] = ym.split('-').map(Number), x = new Date(y, m - 1 + k, 1); return x.getFullYear() + '-' + pad(x.getMonth() + 1); };
  // Feriados nacionais de Portugal num ano
  const feriados = y => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1, pas = new Date(y, mo - 1, da);
    const f2 = (mm, dd) => `${y}-${pad(mm)}-${pad(dd)}`;
    return [[f2(1, 1), 'Ano Novo'], [iso(addD(pas, -2)), 'Sexta-feira Santa'], [iso(pas), 'Páscoa'], [f2(4, 25), '25 de Abril'], [f2(5, 1), 'Dia do Trabalhador'],
      [iso(addD(pas, 60)), 'Corpo de Deus'], [f2(6, 10), 'Dia de Portugal'], [f2(8, 15), 'Assunção de Nossa Senhora'], [f2(10, 5), 'Implantação da República'],
      [f2(11, 1), 'Todos os Santos'], [f2(12, 1), 'Restauração da Independência'], [f2(12, 8), 'Imaculada Conceição'], [f2(12, 25), 'Natal']];
  };
  return { feriados, month, ymOf, ymAdd, MOL, nome, calLink, longDay, $, esc, pad, iso, parse, addD, today, diff, WD, MO, nice, hm, eur, N, bottle, card, toast, errMsg, freeSlots, hoursFor, dayOpen, sb };
})();
