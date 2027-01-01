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
  const lessPct = (price, pct) => Math.round(Number(price) * (100 - pct)) / 100;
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
    codigo_invalido: 'Esse código não existe. Confirma com a tua amiga.',
    ja_indicada: 'Já usaste o código de uma amiga.',
    ja_tem_visitas: 'O código de amiga só vale antes da primeira visita.',
    proprio_codigo: 'Esse é o teu próprio código. Dá-o a uma amiga.',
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
  // tipo de serviço pelo nome (escolhe o desenho desenhos/s-*.webp); '' = sem desenho próprio
  const svcKind = name => {
    const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /remoc|retir/.test(n) ? '' : /\bpes?\b|pedicur/.test(n) ? 'pes' : /\bmaos?\b|manicur|cuticul/.test(n) && !/gel|verniz|esmalt/.test(n) ? 'maos' : /manut|refor|preench|reparo/.test(n) ? 'manutencao' : /nail ?art|decora|desenh/.test(n) ? 'nailart' : /fibra/.test(n) ? 'fibra' : /verniz|gelinho|semi|esmalt/.test(n) ? 'verniz' : /gel|acril|unha|aplica/.test(n) ? 'gel' : '';
  };
  // trabalhos do estúdio que vêm com o site: aparecem enquanto a galeria do painel estiver vazia
  const TRAB = ['Preto com relevo', 'Traços a preto e branco', 'Bordô clássico', 'Viagem a Itália', 'País das Maravilhas', 'Azul com relevo', 'Estrelas e brilhantes', 'Bordô e dourado', 'Ondas em preto e dourado', 'Francesa com flor', 'Natal', 'Azul e prata', 'Traços a preto e branco', 'Estrelas e brilhantes', 'Viagem a Itália', 'Natal'].map((caption, i) => ({ path: 'trabalhos/' + pad(i + 1) + '.webp', caption }));
  return { loyalPct, lessPct, TRAB, svcKind, NAILS, STAR, hand, feriados, month, ymOf, ymAdd, MOL, nome, calLink, longDay, $, esc, pad, iso, parse, addD, today, diff, WD, MO, nice, hm, eur, N, bottle, card, toast, errMsg, freeSlots, hoursFor, dayOpen, sb };
})();
