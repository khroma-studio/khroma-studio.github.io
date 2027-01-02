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
  // cartão fidelidade em forma de mão: cada visita pinta uma unha, a 6.ª é o desconto
  // desenho em desenhos/mao.webp; aqui estão os contornos das unhas (polegar ao mindinho), a cutícula e a direção da ponta
  const NAILS = [
    { x: 143, y: 485, r: -144, x0: -2, w: 119, h: 30, d: 'M55 413C53 414 52 415 51 416C49 418 48 419 48 421C48 423 48 425 48 427C48 429 49 431 50 433C51 435 52 437 53 439C54 441 55 443 57 445C58 447 60 449 61 451C63 453 65 455 66 457C68 459 70 461 72 463C74 465 76 467 78 469C80 471 82 472 84 474C86 476 88 477 90 479C92 480 94 482 96 483C98 485 100 486 102 487C104 489 106 490 108 491C110 492 112 493 114 494C116 495 118 496 120 497C122 497 124 498 126 497C128 497 130 496 132 495C134 494 135 493 137 491C138 489 139 487 140 485C141 483 142 481 142 479C143 477 143 475 143 473C144 471 143 469 143 467C143 465 142 463 141 461C140 459 139 457 138 455C136 453 134 451 133 449C131 448 129 446 127 444C125 443 123 441 121 440C119 438 117 437 115 435C113 434 111 433 109 432C107 430 105 429 103 428C101 427 99 426 97 424C95 423 93 422 91 421C89 420 87 419 85 419C83 418 81 417 79 416C77 415 75 415 73 414C71 414 69 413 67 413C65 413 63 412 61 412C59 412 57 413 55 413Z' },
    { x: 107, y: 98, r: -135, x0: -2, w: 113, h: 28, d: 'M34 18C33 18 31 19 30 20C29 21 28 22 28 23C27 25 27 26 27 28C27 30 27 31 27 33C28 35 28 36 29 38C29 40 30 41 31 43C32 45 33 46 33 48C34 50 35 51 36 53C37 55 38 56 39 58C40 60 41 61 42 63C43 65 44 66 45 68C47 70 48 71 49 73C50 75 52 76 53 78C55 80 56 81 57 83C59 85 61 86 62 88C64 89 65 91 67 92C69 94 70 95 72 96C74 97 75 98 77 99C79 100 80 101 82 101C84 102 85 102 87 103C89 103 90 103 92 103C94 103 95 103 97 102C99 102 100 101 102 100C103 99 105 98 106 97C107 96 108 94 108 93C109 91 109 90 109 88C109 86 108 85 108 83C107 81 106 80 106 78C105 76 104 75 103 73C102 71 100 70 99 68C98 66 97 65 95 63C94 61 93 60 91 58C90 56 88 55 87 53C85 51 84 50 82 48C80 46 79 45 77 43C75 41 74 40 72 38C70 37 69 35 67 34C65 33 64 31 62 30C60 29 59 28 57 27C55 25 54 24 52 23C50 22 49 21 47 21C45 20 44 19 42 19C40 18 38 18 37 18C36 17 35 17 34 18Z' },
    { x: 98, y: 175, r: 179, x0: -2, w: 84, h: 22, d: 'M73 161C72 161 70 161 69 161C68 161 66 161 65 161C64 161 62 162 61 162C60 162 58 162 57 162C56 163 54 163 53 163C52 163 50 163 49 164C48 164 46 164 45 164C44 165 42 165 41 165C40 166 38 166 37 166C36 167 34 167 33 167C32 168 30 168 29 169C28 169 26 170 25 170C24 171 23 172 22 172C21 173 20 174 19 175C19 176 18 177 18 178C18 179 19 180 19 181C20 182 21 184 22 184C23 185 24 186 25 187C26 188 28 188 29 189C30 189 32 190 33 190C34 191 36 191 37 191C38 192 40 192 41 192C42 192 44 193 45 193C46 193 48 193 49 193C50 194 52 194 53 194C54 194 56 194 57 194C58 194 60 194 61 194C62 194 64 194 65 194C66 194 68 194 69 194C70 194 72 194 73 193C74 193 76 193 77 193C78 192 80 192 81 192C82 191 84 191 85 190C86 190 88 189 89 189C90 188 92 187 93 186C94 185 95 184 95 183C96 182 96 181 97 180C97 179 97 177 96 176C96 175 95 173 94 172C93 171 92 169 91 168C90 167 88 166 87 165C86 164 84 163 83 162C82 162 80 161 79 161C78 161 76 161 75 161C74 160 74 160 73 161Z' },
    { x: 248, y: 80, r: -144, x0: -2, w: 103, h: 25, d: 'M172 18C172 19 170 20 169 21C168 22 167 23 167 24C166 26 166 27 167 29C167 31 168 32 168 34C169 36 170 37 171 39C172 41 173 42 174 44C175 46 176 47 178 49C179 51 180 52 182 54C183 56 185 57 186 59C188 60 190 62 191 63C193 65 194 66 196 68C198 69 199 71 201 72C203 73 204 75 206 76C208 77 209 78 211 79C213 80 214 81 216 82C218 83 219 83 221 84C223 85 224 85 226 85C228 86 229 86 231 86C233 86 234 86 236 86C238 85 239 85 241 84C242 83 244 82 245 81C246 80 247 79 248 78C249 76 249 75 249 73C249 71 249 70 248 68C247 66 247 65 246 63C245 61 243 60 242 58C241 56 239 55 238 53C236 52 235 50 233 49C231 47 230 46 228 44C226 43 225 42 223 40C221 39 220 38 218 37C216 36 215 35 213 33C211 32 210 31 208 30C206 29 205 28 203 27C201 27 200 26 198 25C196 24 195 23 193 23C191 22 190 21 188 21C186 20 185 19 183 19C181 19 180 18 178 18C176 18 174 18 173 18C172 18 173 18 172 18Z' },
    { x: 412, y: 104, r: -140, x0: -1, w: 90, h: 20, d: 'M349 47C348 47 347 47 346 48C345 49 345 49 345 50C345 51 345 53 345 54C345 55 346 57 346 58C347 59 347 61 348 62C349 63 350 65 350 66C351 67 352 69 353 70C354 71 355 73 356 74C357 75 358 77 359 78C360 79 361 81 362 82C364 83 365 85 366 86C367 87 369 89 370 90C371 91 373 93 374 94C375 95 377 96 378 97C379 98 381 99 382 100C383 101 385 102 386 103C387 104 389 104 390 105C391 105 393 106 394 106C395 107 397 107 398 107C399 107 401 107 402 107C403 107 405 107 406 106C407 106 408 105 409 104C410 104 410 103 410 101C411 100 411 99 411 98C411 97 410 95 410 94C409 93 408 91 408 90C407 89 406 87 405 86C404 85 403 83 401 82C400 81 399 79 398 78C397 77 395 75 394 74C393 73 391 71 390 70C389 69 387 68 386 67C385 66 383 65 382 63C381 62 379 61 378 60C377 60 375 59 374 58C373 57 371 56 370 55C369 54 367 53 366 53C365 52 363 51 362 50C361 50 359 49 358 48C357 48 355 47 354 47C353 46 351 46 350 46C349 46 349 46 349 47Z' }];
  const STAR = 'M0-10C1-3 3-1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z';
  const hand = (stamps, pct = 50) => {
    const star = (x, y, s, d) => `<path class="hs" style="--d:${d}s" transform="translate(${x} ${y}) scale(${s})" d="${STAR}"/>`;
    return `<svg class="hand" viewBox="0 0 835 890" aria-hidden="true"><defs>${NAILS.map((n, i) => `<clipPath id="nc${i}"><path d="${n.d}"/></clipPath>`).join('')}</defs>
      ${NAILS.map((n, i) => i < stamps ? `<g clip-path="url(#nc${i})" style="--i:${i}"><g transform="translate(${n.x} ${n.y}) rotate(${n.r})"><rect class="nf" x="${n.x0}" y="${-n.h}" width="${n.w}" height="${n.h * 2}"/><path class="ng" d="M${Math.round(n.w * .22)} ${Math.round(n.h * .3)}Q${Math.round(n.w * .5)} ${Math.round(n.h * .42)} ${Math.round(n.w * .74)} ${Math.round(n.h * .2)}"/></g></g>` : '').join('')}
      <image href="desenhos/mao.webp" width="835" height="890"/>
      <g class="hp"><circle cx="505" cy="575" r="82"/><circle class="hr" cx="505" cy="575" r="72"/><text x="505" y="591">-${pct}%</text></g>
      ${stamps >= N - 1 ? star(40, 330, 3, 0) + star(480, 60, 2.6, .5) + star(700, 300, 3.4, .9) + star(200, 760, 2.4, 1.3) : ''}</svg>`;
  };
  // desconto da 6.ª visita, das definições (50 até correr supabase/sexta-visita-25.sql)
  const loyalPct = set => Number(set && set.loyal_pct) || 50;
  const lessPct = (price, pct) => Math.round(Math.round(Number(price) * 100) * (100 - pct) / 100) / 100; // em cêntimos certos, para dar sempre igual à base de dados
  const card = (studio, name, stamps, pct = 50) => {
    const next = stamps >= N - 1;
    return `<div class="lcard${next ? ' win' : ''}" aria-label="Cartão fidelidade: ${stamps} de ${N} visitas">
      <img class="khc" src="logo/khroma-preto.webp" alt="${esc(studio)}" width="900" height="323"><div class="cn">${esc(name)}</div>
      ${hand(stamps, pct)}
      <div class="pbar" aria-hidden="true"><i style="width:${Math.round(Math.min(stamps, N - 1) / (N - 1) * 100)}%"></i></div>
      <div class="ft"><span>${Math.min(stamps, N)}/${N} visitas</span><span class="prize">${next ? `Próxima: -${pct}%!` : `6.ª visita -${pct}%`}</span></div>
    </div>`;
  };
  let tt;
  const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), Math.max(2800, m.length * 55)); };
  const ERR = {
    ocupado: 'Essa hora acabou de ser marcada por outra pessoa. Escolhe outra.',
    hora_invalida: 'Essa hora não cabe no horário do estúdio para este serviço.',
    hora_passada: 'Essa hora já passou.',
    muito_em_cima: 'Já falta pouco para essa hora. Escolhe uma mais tarde.',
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
    foto_invalida: 'Essa foto não serve. Tenta outra.',
    ja_tratada: 'Esta marcação já foi tratada.',
    codigo_invalido: 'Esse código não existe. Vê se está bem escrito.',
    ja_indicada: 'Já usaste o código de uma amiga.',
    ja_tem_visitas: 'O código de amiga só vale antes da primeira visita.',
    proprio_codigo: 'Esse é o teu próprio código. Dá-o a uma amiga.',
    promo_ja_aplicada: 'Já tens este código. O desconto entra sozinho na tua primeira visita.',
    promo_inativa: 'Esta promoção já terminou.',
    promo_usada: 'Este código já foi usado com este telemóvel ou email. Só vale uma vez.',
    promo_so_novas: 'Este código é só para a primeira visita, e tu já és cliente.',
    promo_com_amiga: 'Já usaste o código de uma amiga. Não se junta com este.',
    amiga_com_promo: 'Já tens o código da primeira visita. Não se junta com o de uma amiga.',
    sem_tempo: 'Não há tempo para estes serviços a esta hora. Escolhe menos serviços ou muda primeiro a hora.',
    caucao_paga: 'Já pagaste a caução desta marcação. Para mudar os serviços, fala com o estúdio.',
    sem_permissao: 'Sem permissão. Entra com o email do estúdio.'
  };
  const errMsg = e => { const m = (e && (e.message || e.details)) || ''; const k = Object.keys(ERR).find(k => m.includes(k)); return k ? ERR[k] : 'Não foi possível ligar ao servidor. Tenta outra vez.'; };
  // horas livres para um serviço num dia
  // buf: minutos de limpeza depois do serviço (só contam para não colar na marcação seguinte)
  // horário de um dia: {o, c, ls, le} (minutos) ou null se estiver fechado. O domingo só abre se tiver horário próprio no painel.
  // open_days: dias que abrem só nessa data, com horas próprias (supabase/abrir-so-um-dia.sql)
  const hoursFor = (set, day) => {
    const sp = set.open_days && set.open_days[day]; if (sp) return { o: sp.o, c: sp.c, ls: 0, le: 0 };
    const dw = parse(day).getDay(), w = set.week && set.week[dw];
    if (w) return w.x ? null : { o: w.o, c: w.c, ls: w.ls || 0, le: w.le || 0 };
    if (dw === 0) return null;
    return { o: set.open_min, c: set.close_min, ls: set.lunch_start, le: set.lunch_end };
  };
  const dayOpen = (set, day) => !!hoursFor(set, day);
  // lead: minutos de antecedência mínima para marcar no próprio dia (só na app das clientes; no painel é 0)
  const freeSlots = (set, day, minutes, taken, buf = set.buffer_min || 0, lead = 0) => {
    const out = [], now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), h = hoursFor(set, day);
    if (!h) return out;
    for (let s = h.o; s + minutes <= h.c; s += set.slot_step) {
      const e = s + minutes;
      if (h.le > h.ls && s < h.le && e > h.ls) continue;
      if (day === today() && (s <= nowMin || s < nowMin + lead)) continue;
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
  // tipo de serviço pelo nome (escolhe o desenho desenhos/s-*.webp); '' = sem desenho próprio
  const svcKind = name => {
    const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /remoc|retir/.test(n) ? '' : /\bpes?\b|pedicur/.test(n) ? 'pes' : /\bmaos?\b|manicur|cuticul/.test(n) && !/gel|verniz|esmalt/.test(n) ? 'maos' : /manut|refor|preench|reparo/.test(n) ? 'manutencao' : /nail ?art|decora|desenh/.test(n) ? 'nailart' : /fibra/.test(n) ? 'fibra' : /verniz|gelinho|semi|esmalt/.test(n) ? 'verniz' : /gel|acril|unha|aplica/.test(n) ? 'gel' : '';
  };
  // trabalhos do estúdio que vêm com o site: aparecem enquanto a galeria do painel estiver vazia
  const TRAB = ['Preto com relevo', 'Traços a preto e branco', 'Bordô clássico', 'Viagem a Itália', 'País das Maravilhas', 'Azul com relevo', 'Estrelas e brilhantes', 'Bordô e dourado', 'Ondas em preto e dourado', 'Francesa com flor', 'Natal', 'Azul e prata', 'Traços a preto e branco', 'Estrelas e brilhantes', 'Viagem a Itália', 'Natal'].map((caption, i) => ({ path: 'trabalhos/' + pad(i + 1) + '.webp', caption }));
  const dur = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '') : m + ' min';
  // ---------- ícones de linha (mesmo traço em toda a app) ----------
  const IC = {
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9s1.3-6.3 3.9-9z"/>',
    cam: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.6"/>',
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
    plus: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 9.5h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>',
    list: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8.5h8M8 12h8M8 15.5h5"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    polish: '<path d="M9.5 3.5h5v4h-5z"/><path d="M8 7.5h8l1 3v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8z"/><path d="M9.5 14h5"/>',
    euro: '<path d="M17 6.5A6.5 6.5 0 1 0 17 17.5"/><path d="M5 10.5h8M5 13.5h8"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>',
    back: '<path d="M14.5 6 8.5 12l6 6"/>',
    chev: '<path d="M9.5 6l6 6-6 6"/>',
    ig: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
    out: '<path d="M14 4.5h4.5v15H14"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
    star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>'
  };
  const ic = (n, s = 20) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  // ícone do serviço conforme o nome: dedo com unha amendoada + sinal (novas ✦, manutenção ↻, nail art pincel/decoração, pés, remoção, verniz)
  const SVI = (() => {
    const finger = '<path d="M3.6 23v-9.3a5.4 5.4 0 0 1 10.8 0V23"/><path d="M6.8 20.2h4.4" opacity=".45"/>';
    const nail = art => '<path d="M9 2.2c-2 1.3-3.1 4-3.1 7v4.1a1.1 1.1 0 0 0 1.1 1.1h4a1.1 1.1 0 0 0 1.1-1.1V9.2c0-3-1.1-5.7-3.1-7z" fill="currentColor" fill-opacity=".2"/>' +
      (art ? '<path d="M9 2.2c-1.4.9-2.4 2.5-2.8 4.4 1.8.8 3.8.8 5.6 0-.4-1.9-1.4-3.5-2.8-4.4z" fill="currentColor" stroke="none"/><circle cx="9" cy="10.2" r=".9" fill="currentColor" stroke="none"/>' : '');
    const spark = '<path d="M19 2.4l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1z" fill="currentColor" fill-opacity=".3"/><path d="M20.6 12.2v2.6M19.3 13.5h2.6"/>';
    const refill = '<path d="M22.2 7.4a3.6 3.6 0 1 1-1.1-2.6"/><path d="M21.6 2.2v2.8h-2.8"/>';
    const brush = '<path d="M22.4 2.4l-4.6 6"/><path d="M17.8 8.4c-1.2-.4-2.5.4-2.7 1.6l-.4 2 2-.4c1.2-.2 2-1.5 1.6-2.7"/>';
    const minus = '<path d="M17 6.5h5.5"/>';
    const foot = '<path d="M9.3 22.6c-2.6 0-3.9-2.1-3.6-4.6.3-2.4 1.5-4.1 1.5-6.9 0-2.6 1.4-4.4 3.5-4.4 2.4 0 3.4 2 3.2 4.6-.2 2.5-1.1 4.1-1.1 6.6 0 2.8-1.1 4.7-3.5 4.7z" fill="currentColor" fill-opacity=".2"/><ellipse cx="12.6" cy="3.6" rx="1.7" ry="1.9"/><circle cx="16" cy="5" r="1.3"/><circle cx="18.2" cy="7.4" r="1.1"/><circle cx="19.4" cy="10.2" r="1"/>';
    const bottle = '<path d="M10 1.8h4v5h-4z"/><path d="M7.5 6.8h9l1 3.2v8.6a2.6 2.6 0 0 1-2.6 2.6H9.1a2.6 2.6 0 0 1-2.6-2.6V10z"/><path d="M7.6 11.4h8.8v7.2a1.2 1.2 0 0 1-1.2 1.2H8.8a1.2 1.2 0 0 1-1.2-1.2z" fill="currentColor" fill-opacity=".25" stroke="none"/>';
    const wrap = d => `<svg class="ic" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    return name => {
      const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const art = /nail ?art|decora|desenh|arte/.test(n);
      if (/\bpes?\b|pedicur/.test(n)) return wrap(foot);
      if (/remoc|retir/.test(n)) return wrap(finger + nail(false) + minus);
      if (/manut|refor|preench|reparo/.test(n)) return wrap(finger + nail(art) + refill);
      if (/nova|aplica|alonga|extens|constru/.test(n)) return wrap(finger + nail(art) + spark);
      if (art) return wrap(finger + nail(true) + brush);
      if (/verniz|gelinho|semi|esmalt/.test(n)) return wrap(bottle);
      if (/gel|acril|unha/.test(n)) return wrap(finger + nail(false) + spark);
      return wrap(bottle);
    };
  })();
  // desenho de cada tipo de serviço (desenhos/s-*.webp), escolhido pelo nome; sem desenho próprio, usa o ícone de linha
  const svcArt = name => {
    const f = svcKind(name);
    return f ? `<img src="desenhos/s-${f}.webp" alt="" width="96" height="96" decoding="async">` : SVI(name);
  };
  const isExtra = x => /nail art/i.test(x.name);
  // serviços iguais em vários tamanhos (S, M, L, XL) aparecem num só cartão, com botões para o tamanho
  const SZ = ['S', 'M', 'L', 'XL'], szOf = n => (String(n).match(/^(.*\S)\s+(S|M|L|XL)$/) || []).slice(1);
  const famOf = x => szOf(x.name)[0] || null;
  const famName = f => { const n = f.replace(/^aplica[çc][ãa]o( de)?\s+/i, ''); return n.charAt(0).toUpperCase() + n.slice(1); };
  // nome do serviço igual em todo o lado: "Aplicação Unhas de gel M" → "Unhas de gel · M"
  const svcLabel = n => String(n || '').split(' + ').map(x => { const [f, z] = szOf(x.trim()); return f ? famName(f) + ' · ' + z : x; }).join(' + ');
  const span_ = (l, f, t) => { const v = l.map(f), a = Math.min(...v), b = Math.max(...v); return a === b ? t(a) : t(a) + ' – ' + t(b); };
  function svcCard(x, mode, sel, mul) {
    const on = mode === 'pick' && sel.includes(x.id);
    return `<div class="sc ${on ? 'sel' : ''}" ${mode === 'pick' ? `role="${mul ? 'checkbox' : 'radio'}" tabindex="0" aria-checked="${on}" data-svc="${x.id}"` : ''}>
      <span class="sci">${svcArt(x.name)}</span>
      <span class="scb"><b>${esc(x.name)}</b>${x.description ? `<small>${esc(x.description)}</small>` : ''}<span class="scm">${ic('clock', 15)} ${dur(x.minutes)}</span></span>
      <span class="scr2"><b class="price">${eur(x.price)}</b>${mode === 'pick' ? `<span class="radio" aria-hidden="true"></span>` : `<button type="button" class="pk sm" data-res="${x.id}">${isExtra(x) ? 'Extra' : 'Reservar'}</button>`}</span>
    </div>`;
  }
  function famCard(f, l, mode, sel) {
    const pick = mode === 'pick', on = pick && l.find(x => sel.includes(x.id)), d = on || l[0];
    return `<div class="sc fam ${on ? 'sel' : ''}">
      <span class="sci">${svcArt(f)}</span>
      <span class="scb"><b>${esc(famName(f))}</b>${d.description ? `<small>${esc(d.description)}</small>` : ''}<span class="scm">${ic('clock', 15)} ${on ? dur(on.minutes) : span_(l, x => Number(x.minutes), dur)}</span></span>
      ${on ? `<span class="scr2"><b class="price">${eur(on.price)}</b></span>` : ''}
      <div class="szs" role="group" aria-label="Tamanho" style="--n:${l.length}">${l.map(x => `<button type="button" class="sz" ${pick ? `data-svc="${x.id}" aria-pressed="${sel.includes(x.id)}"` : `data-res="${x.id}"`}><b>${szOf(x.name)[1]}</b><span>${eur(x.price)}</span></button>`).join('')}</div>
    </div>`;
  }
  // junta os tamanhos do mesmo serviço, pela ordem em que aparecem
  function svcItems(l) {
    const out = [];
    l.forEach(x => { const f = famOf(x), o = f && out.find(y => y.f === f); if (o) o.l.push(x); else out.push({ f, l: [x] }); });
    return out.map(o => { o.l.sort((a, b) => SZ.indexOf(szOf(a.name)[1]) - SZ.indexOf(szOf(b.name)[1])); return o; });
  }
  // serviços pela ordem dos grupos; usado no site das clientes e no "Marcar" do painel
  const SVG_ = [['Verniz gel', /^verniz gel/i], ['Aplicação', /^(aplica|gel com|fibra|unhas)/i], ['Manutenção', /^manuten/i], ['Mãos', /m[ãa]os?(?![a-zà-ú])|manicur|cut[íi]cul/i], ['Pés', /pedicure|pés/i], ['Extras', /./]];
  const svcGroups = list => {
    const buckets = SVG_.map(() => []); list.forEach(x => buckets[SVG_.findIndex(g => g[1].test(x.name))].push(x));
    return SVG_.map((g, i) => ({ i, g: g[0], l: buckets[i], it: svcItems(buckets[i]) })).filter(o => o.l.length);
  };
  const svcCards = (it, mode, sel, mul) => it.map(o => o.l.length > 1 ? famCard(o.f, o.l, mode, sel) : svcCard(o.l[0], mode, sel, mul)).join('');
  // ---------- mudar os serviços de uma marcação (igual na app das clientes e no painel) ----------
  // tocar num serviço: junta, tira ou troca de tamanho. Devolve a lista nova, ou 'maos' / 'max' se não puder
  const svcPick = (ids, id, byId, max = 4) => {
    const f = famOf(byId(id)), same = f && ids.find(x => famOf(byId(x)) === f), k = ids.concat(id).map(i => svcKind(byId(i).name));
    if (ids.includes(id)) return ids.filter(x => x !== id);
    if (same) return ids.map(x => x === same ? id : x);
    if (k.includes('maos') && !k.every(x => x === 'maos' || x === 'pes')) return 'maos';
    return ids.length >= max ? 'max' : ids.concat(id);
  };
  // até que minuto os serviços podem ir: fecho, almoço ou a marcação seguinte. b = {day, start, home, pre}
  const svcLimit = (set, b, taken) => {
    const h = hoursFor(set, b.day), pre = b.home ? b.pre || 0 : 0, post = b.home ? pre : set.buffer_min || 0;
    let lim = h ? h.c - pre : 1440; if (h && h.le > h.ls && b.start < h.ls) lim = Math.min(lim, h.ls - pre);
    taken.forEach(t => { if (t.day === b.day && t.start_min >= b.start) lim = Math.min(lim, t.start_min - post); });
    return lim;
  };
  // o = {title, sub, all, ids, b, price, pct, tag, taken, set, warn, save(ids, {price, minutes}) → {error} ou {html}}
  function svcSheet(o) {
    const byId = id => o.all.find(x => x.id === id), sum = (l, k) => l.reduce((a, i) => a + Number(byId(i)[k]), 0), key = l => [...l].sort().join();
    const d = document.createElement('div'), back = document.activeElement, m0 = sum(o.ids, 'minutes'), lim = svcLimit(o.set, o.b, o.taken); let ids = [...o.ids], busy = false;
    d.className = 'sheet msv cliapp'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'msvT');
    d.innerHTML = `<div class="shc"><button type="button" class="x" aria-label="Fechar">×</button><h3 id="msvT">${o.title}</h3><p class="muted">${o.sub}</p><div class="scs" id="msvL" role="group" aria-labelledby="msvT"></div><div class="msf"><div id="msvI" role="status"></div><button type="button" class="pk big" id="msvOk" disabled>Guardar serviços</button></div></div>`;
    const q = s => d.querySelector(s), price = l => lessPct(sum(l, 'price'), o.pct || 0) + (o.fee || 0);
    const draw = () => {
      q('#msvL').innerHTML = svcGroups(o.all).map(g => svcCards(g.it, 'pick', ids, true)).join('');
      const min = ids.length ? sum(ids, 'minutes') : 0, same = key(ids) === key(o.ids), late = min > m0 && o.b.start + min > lim, ex = ids.length && ids.every(i => isExtra(byId(i)));
      const why = !ids.length ? '<span>Escolhe pelo menos um serviço.</span>' : ex ? '<span>O nail art é um extra: escolhe também outro serviço.</span>' : late ? `<span>Não cabe: esta hora só está livre até às ${hm(lim)}. Escolhe menos serviços ou muda primeiro a hora.</span>` : '';
      q('#msvI').innerHTML = `<p class="msr"><span>Antes</span><span><span>${hm(o.b.start)} – ${hm(o.b.start + m0)}</span> · <b>${eur(o.price)}</b></span></p>`
        + (same || !ids.length ? '' : `<p class="msr now"><span>Agora</span><span><span>${hm(o.b.start)} – ${hm(o.b.start + min)}</span> · <b>${eur(price(ids))}</b>${o.pct ? ` <span class="tag y">-${o.pct}%</span>` : ''}</span></p>`)
        + (why ? `<p class="mse">${why}</p>` : o.warn && !same ? `<p class="msw"><span>${o.warn}</span></p>` : '');
      q('#msvOk').disabled = busy || same || !!why; q('#msvOk').textContent = busy ? 'A guardar…' : 'Guardar serviços';
    };
    const close = () => { if (busy) return; d.remove(); document.removeEventListener('keydown', kd); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const pick = id => { if (busy) return; const r = svcPick(ids, id, byId); if (r === 'maos') return toast('A limpeza de mãos só se junta com pedicure. Tira a outra escolha para mudares.'); if (r === 'max') return toast('Podes escolher até 4 serviços.');
      ids = r.filter(i => !isExtra(byId(i))).concat(r.filter(i => isExtra(byId(i)))); draw(); const f = q(`[data-svc="${id}"]`); if (f) f.focus({ preventScroll: true }); };
    const kd = e => { if (e.key === 'Escape') return close(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.msv .sc[data-svc]')) { e.preventDefault(); return pick(+e.target.dataset.svc); }
      if (e.key === 'Tab') { const b = [...d.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')], a = document.activeElement, i = b.indexOf(a); if (i < 0 || (e.shiftKey ? i === 0 : i === b.length - 1)) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } } };
    d.onclick = async e => {
      if (e.target === d || e.target.closest('.x,[data-msx]')) return close();
      const s = e.target.closest('[data-svc]'); if (s) return pick(+s.dataset.svc);
      if (!e.target.closest('#msvOk') || busy) return;
      busy = true; draw(); let r; try { r = await o.save(ids, { price: price(ids), minutes: sum(ids, 'minutes') }); } catch (x) { r = { error: x }; }
      busy = false; if (r && r.error) { toast(errMsg(r.error)); return draw(); }
      if (!r || !r.html) return close();
      q('#msvL').remove(); q('.msf').innerHTML = r.html + '<button type="button" class="pk big" data-msx>Fechar</button>'; q('[data-msx]').focus();
    };
    document.addEventListener('keydown', kd); document.body.appendChild(d); draw(); q('.x').focus({ preventScroll: true });
  }
  return { svcPick, svcSheet, ic, SVI, svcArt, dur, isExtra, szOf, famOf, famName, svcLabel, svcGroups, svcCards, loyalPct, lessPct, TRAB, svcKind, NAILS, STAR, hand, feriados, month, ymOf, ymAdd, MOL, nome, calLink, longDay, $, esc, pad, iso, parse, addD, today, diff, WD, MO, nice, hm, eur, N, bottle, card, toast, errMsg, freeSlots, hoursFor, dayOpen, sb };
})();
