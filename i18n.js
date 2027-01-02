// Inglês para a app das clientes. A escolha fica guardada no telemóvel (localStorage "lang").
// Os textos continuam em português no código; quando a língua é inglês, este ficheiro traduz o que aparece no ecrã.
// Para acrescentar uma frase: junta uma linha em D (texto exato) ou em P (com {x} para as partes que mudam).
(() => {
  // as ligações enviadas pelo estúdio trazem ?lang=en ou ?lang=es: só conta se ela ainda não tiver escolhido a língua
  try { const u = new URLSearchParams(location.search).get('lang'); if ((u === 'en' || u === 'es') && !localStorage.getItem('lang')) localStorage.setItem('lang', u); } catch (e) {}
  let L = 'pt'; try { const v = localStorage.getItem('lang'); L = v === 'en' || v === 'es' ? v : 'pt'; } catch (e) {}
  window.LANG = L;
  document.documentElement.lang = L === 'es' ? 'es-419' : L;
  const setLang = l => { try { localStorage.setItem('lang', l); } catch (e) {} location.reload(); };
  window.setLang = setLang;
  const ES = window.I18N_ES || { D: {}, P: [], MONTHS: {}, SVC: {} };
  const D0 = {
    // topo, instalar
    'Instala a app': 'Install the app', 'Fica no teu telemóvel, com o cartão e as marcações sempre à mão.': 'Keep it on your phone, with your card and bookings always at hand.',
    'Instalar': 'Install', 'Fechar': 'Close', 'Abre este link no navegador para instalares a app.': 'Open this link in your browser to install the app.',
    'Mudar hora': 'Change time', 'Mudar serviços': 'Change services', 'Guardar serviços': 'Save services', 'Antes': 'Before', 'Agora': 'Now', 'Escolhe pelo menos um serviço.': 'Choose at least one service.', 'Serviços mudados ✓': 'Services changed ✓', 'Não há tempo para estes serviços a esta hora. Escolhe menos serviços ou muda primeiro a hora.': 'There isn’t enough time for these services at this time. Choose fewer services or change the time first.', 'Já pagaste a caução desta marcação. Para mudar os serviços, fala com o estúdio.': 'You’ve already paid the deposit for this booking. To change the services, talk to the studio.',
    'Fica no teu ecrã, como uma app. Vê como em 3 passos.': 'Keep it on your home screen like an app. See how in 3 steps.',
    'Como?': 'How?', 'Ver como': 'Show me how', 'Como instalar': 'How to install', 'Instalar no telemóvel': 'Install on your phone', 'Abre no navegador': 'Open in your browser',
    'Toca em': 'Tap', 'Partilhar': 'Share', ', o quadrado com a seta para cima (em baixo no Safari, ou ao lado do endereço).': ', the square with an arrow pointing up (at the bottom in Safari, or next to the address).',
    'Desce e escolhe': 'Scroll down and choose', 'Adicionar ao ecrã principal': 'Add to Home Screen', 'Adicionar': 'Add',
    '. A app fica no teu ecrã, com o cartão e as marcações.': '. The app will be on your home screen, with your card and bookings.',
    'Toca no': 'Tap the', 'menu ⋮': '⋮ menu', 'do navegador.': 'of your browser.', 'Escolhe': 'Choose', 'Instalar app': 'Install app', 'ou': 'or',
    'Confirma. A app fica no teu ecrã.': 'Confirm. The app will be on your home screen.', 'Toca nos': 'Tap the', 'três pontinhos': 'three dots', 'no canto de cima.': 'in the top corner.',
    'Abrir no': 'Open in', 'Safari': 'Safari', 'navegador': 'browser', 'Lá, volta a abrir este guia e instala a app.': 'There, open this guide again and install the app.',
    'Copiar o link': 'Copy the link', 'Link copiado': 'Link copied', 'App instalada': 'App installed',
    // início
    'BEM-VINDA 💅': 'WELCOME 💅', 'Marca a tua visita e junta carimbos.': 'Book your visit and collect stamps.', 'Cartão fidelidade': 'Loyalty card',
    'Regista-te e ganha': 'Sign up and get', 'na 6.ª visita': 'on your 6th visit', 'Já sou cliente': "I'm already a client", 'Sou nova cliente': "I'm a new client",
    'CARTÃO FIDELIDADE': 'LOYALTY CARD', 'Começar ›': 'Start ›', 'NOVIDADES': 'WHAT\'S NEW', 'Ver no Instagram ›': 'See on Instagram ›',
    'Nail art de inverno ❄️ Vê os trabalhos mais recentes': 'Winter nail art ❄️ See our latest work', 'Nail art de primavera 🌸 Vê os trabalhos mais recentes': 'Spring nail art 🌸 See our latest work',
    'Nail art de verão ☀️ Vê os trabalhos mais recentes': 'Summer nail art ☀️ See our latest work', 'Nail art de outono 🍂 Vê os trabalhos mais recentes': 'Autumn nail art 🍂 See our latest work',
    'MARCAÇÃO ONLINE': 'ONLINE BOOKING', 'Marca em 1 minuto, a qualquer hora do dia': 'Book in 1 minute, any time of day', 'Marcar nova visita': 'Book another visit', 'Visita-nos': 'Visit us', 'Horário': 'Opening hours', 'Contactos': 'Contact', 'Encerrado': 'Closed', 'Segunda': 'Monday', 'Terça': 'Tuesday', 'Quarta': 'Wednesday', 'Quinta': 'Thursday', 'Sexta': 'Friday', 'Sábado': 'Saturday', 'Domingo': 'Sunday', 'As tuas unhas, com calma e detalhe': 'Your nails, done with care and detail', 'Escolhe o serviço, o dia e a hora. Nós tratamos do resto.': 'Choose the service, the day and the time. We take care of the rest.', 'Repetir a última visita': 'Repeat your last visit', 'Partilhar na story': 'Share to your story', 'Unhas marcadas!': 'Nails booked!', 'visitas': 'visits', 'Imagem guardada: publica-a na tua story': 'Image saved: post it to your story', 'Não foi possível criar a imagem. Tenta outra vez.': 'The image could not be created. Try again.', 'A preparar': 'Getting', 'as tuas unhas': 'your nails ready', 'Preto com relevo': 'Sculpted black', 'Traços a preto e branco': 'Black and white lines', 'Bordô clássico': 'Classic burgundy', 'Viagem a Itália': 'A trip to Italy', 'País das Maravilhas': 'Wonderland', 'Azul com relevo': 'Sculpted blue', 'Estrelas e brilhantes': 'Stars and crystals', 'Bordô e dourado': 'Burgundy and gold', 'Ondas em preto e dourado': 'Black and gold waves', 'Francesa com flor': 'French with flower', 'Azul e prata': 'Blue and silver', 'Entra sozinho na tua próxima marcação.': 'It is applied automatically to your next booking.', 'É usado um em cada marcação nova, sozinho.': 'One is used automatically on each new booking.', 'Amigas que já vieram:': 'Friends who have visited:', 'com desconto': 'with discount', 'Brinde': 'Gift', 'Ganhaste o teu brinde!': 'You have earned your gift!', 'Na próxima visita começa um cartão novo.': 'A new card starts on your next visit.', 'A tua próxima visita tem brinde!': 'Your next visit comes with a gift!', 'visitas seguidas para o teu brinde': 'visits in a row to go for your gift', 'Faz': 'Make', 'visitas seguidas, sem faltas, e ganha um brinde': 'visits in a row, without missing any, and get a gift', 'Se faltares a uma marcação, a contagem recomeça. Cancelar a tempo não conta como falta.': 'If you miss a booking, the count starts again. Cancelling in time does not count as missing it.', 'As tuas recompensas': 'Your rewards', 'Na 6.ª visita': 'On your 6th visit', 'Cada visita dá um carimbo. Ao fim de 5, a seguinte tem desconto.': 'Each visit earns a stamp. After 5, the next one is discounted.', 'Um brinde': 'A gift', 'Quando ela vier à primeira visita, tens desconto na tua próxima marcação.': 'When she comes for her first visit, you get a discount on your next booking.', 'BRINDE': 'GIFT', 'Ver os presentes ›': 'See the gifts ›', 'Os descontos não se juntam: na 6.ª visita vale o da 6.ª, e o da amiga fica guardado.': 'Discounts do not add up: on the 6th visit that one applies, and the friend discount is kept for later.', 'Código de uma amiga': 'Friend’s code', '(opcional)': '(optional)', 'Se uma amiga te deu um código': 'If a friend gave you a code', 'Esse código não existe. Podes corrigi-lo no separador Cartão.': 'That code does not exist. You can correct it in the Card tab.', 'Marcar agora ›': 'Book now ›', 'Marcar agora': 'Book now',
    'Serviços': 'Services', 'Serviço': 'Service', 'Ver todos ›': 'See all ›', 'Marcar ›': 'Book ›', 'Aplicação': 'New sets', 'Manutenção': 'Infills', 'Mãos': 'Hands', 'Pés': 'Feet', 'Limpeza de mãos': 'Hand clean-up', 'Limpeza das unhas e cutículas. Só para quem não quer gel nem acrílico. Junta-se apenas com pedicure.': 'Nail and cuticle clean-up. Only if you do not want gel or acrylic. Can only be combined with a pedicure.', 'Extras': 'Extras',
    'Reservar': 'Book', 'Extra': 'Extra', 'Os nossos trabalhos': 'Our work', 'Ver mais no Instagram': 'See more on Instagram',
    'Nail art, gel e muito brilho. Vê os trabalhos mais recentes no Instagram.': 'Nail art, gel and lots of shine. See our latest work on Instagram.',
    'O que dizem as clientes': 'What our clients say', 'Quem sou': 'About me', 'Olá, sou o': "Hi, I'm",
    '. No KHRÔMA cuido das tuas unhas com calma e atenção ao detalhe, para saíres daqui a gostar do resultado.': '. At KHRÔMA I take care of your nails calmly and with attention to detail, so you leave happy with the result.',
    'Perguntas frequentes': 'Frequently asked questions', 'Posso alterar ou cancelar a marcação?': 'Can I change or cancel my booking?',
    'E se me atrasar?': 'What if I am late?', 'Temos 15 minutos de tolerância. Avisa-nos o mais cedo possível pelo WhatsApp. Com mais de 15 minutos de atraso, podemos ter de encurtar o serviço ou remarcar, para não atrasar quem vem a seguir.': 'We allow 15 minutes. Let us know as soon as possible on WhatsApp. If you are more than 15 minutes late, we may have to shorten the service or reschedule, so as not to delay the next client.',
    'Quanto tempo demora?': 'How long does it take?', 'Está indicado em cada serviço. Se escolheres vários, os tempos somam-se.': 'It is shown on each service. If you choose several, the times add up.',
    'Como funciona o cartão fidelidade?': 'How does the loyalty card work?', 'Que cuidados devo ter depois?': 'How should I look after my nails?',
    'Usa luvas na limpeza da casa e evita acetona e produtos agressivos. Não uses as unhas como ferramenta (abrir latas, raspar). Hidrata as mãos e as cutículas com óleo todos os dias. Não arranques o gel nem a fibra: se alguma unha partir ou descolar, fala connosco. Faz a manutenção a cada 3 a 4 semanas para manter as unhas bonitas e fortes.': 'Wear gloves when cleaning the house and avoid acetone and harsh products. Do not use your nails as tools (opening cans, scraping). Moisturise your hands and cuticles with oil every day. Do not peel off the gel or fibre: if a nail breaks or lifts, talk to us. Get an infill every 3 to 4 weeks to keep your nails beautiful and strong.',
    'Como tratam os meus dados?': 'How is my data handled?', 'Podes ler a': 'You can read our', 'política de privacidade': 'privacy policy', 'Privacidade': 'Privacy',
    'Início': 'Home', 'Marcar': 'Book', 'Marcações': 'Bookings', 'Cartão': 'Card',
    '📍 R. da Fonte Velha 3, 9240-225 São Vicente': '📍 R. da Fonte Velha 3, 9240-225 São Vicente', '🕘 Segunda a sábado, 09:00–19:00 · Domingo encerrado': '🕘 Monday to Saturday, 09:00–19:00 · Closed on Sundays',
    'Como chegar': 'Directions', '💬 WhatsApp': '💬 WhatsApp', 'Navegação': 'Navigation', 'Abrir o cartão fidelidade': 'Open the loyalty card',
    'A ligação está lenta… só mais um momento.': 'The connection is slow… just a moment.', 'A carregar': 'Loading',
    // entrar / registo
    'Cria o teu cartão fidelidade. Podes marcar já ou mais tarde.': 'Create your loyalty card. You can book now or later.', 'Primeiro nome': 'First name', 'Último nome': 'Last name',
    'Contacto (WhatsApp)': 'Phone (WhatsApp)', 'Email': 'Email', 'Criar o meu cartão': 'Create my card', 'A criar…': 'Creating…', 'Preferes marcar já?': 'Prefer to book right away?',
    'Começar a marcar': 'Start booking', 'Ex.: Ana': 'E.g. Ana', 'Ex.: Martins': 'E.g. Martins', 'Ex.: 912 345 678': 'E.g. 912 345 678', 'Ex.: ana@email.com': 'E.g. ana@email.com',
    'Pelo menos 9 algarismos': 'At least 9 digits', 'O teu email ou telemóvel': 'Your email or mobile number', 'Entrar': 'Log in', 'A entrar…': 'Logging in…',
    'Primeira vez?': 'First time?', 'Primeira vez? Toca em': 'First time? Tap', 'Toca em': 'Tap', 'O email ou telemóvel com que te registaste': 'The email or mobile number you registered with', 'Entrar ou criar cartão': 'Log in or create a card',
    // marcar
    'Que serviços queres?': 'Which services would you like?', 'Que serviço queres?': 'Which service would you like?', 'Podes escolher mais do que um (até 4).': 'You can choose more than one (up to 4).',
    'Dia e hora': 'Day and time', 'Confirmar': 'Confirm', 'Que tamanho escolher? (S, M, L, XL)': 'Which size should I choose? (S, M, L, XL)',
    'O tamanho é o comprimento das tuas unhas depois de feitas:': 'The size is the length of your nails once done:', 'é o mais curto,': 'is the shortest,', 'médio,': 'medium,', 'comprido e': 'long and',
    'o mais comprido. Quanto maior, mais tempo e material. Se tiveres dúvidas, escolhe o que mais se aproxima e fala connosco pelo WhatsApp.': 'the longest. The bigger the size, the more time and material. If you are unsure, choose the closest one and talk to us on WhatsApp.',
    'Continuar': 'Continue', 'Voltar': 'Back', 'No estúdio': 'At the studio', '🏠 Ao domicílio': '🏠 At your home', 'Onde': 'Where', 'mudar': 'change',
    'Ver mês': 'Month view', 'Fechar mês': 'Close month', 'Manhã': 'Morning', 'Tarde': 'Afternoon', 'livre': 'free', 'poucas vagas': 'few spots', 'cheio': 'full', 'fechado': 'closed',
    'Sem horas livres neste dia. Escolhe outro.': 'No free times on this day. Choose another.', 'Este dia está cheio.': 'This day is fully booked.',
    'Estás em lista de espera ✓': "You're on the waiting list ✓", 'Sair da lista de espera': 'Leave the waiting list', 'Avisar-me se vagar uma hora': 'Let me know if a slot opens up',
    'Confirma a tua marcação': 'Confirm your booking', 'Dia': 'Day', 'Hora': 'Time', 'Local': 'Place', 'Total': 'Total', 'Caução (MB Way)': 'Deposit (MB Way)',
    'Os teus dados': 'Your details', 'Só precisas de preencher uma vez. Ficas logo com o cartão fidelidade.': 'You only need to fill this in once. You get your loyalty card right away.',
    'Já tens cartão?': 'Already have a card?', 'Entra com o teu email': 'Log in with your email', 'Confirmar marcação': 'Confirm booking', 'Mudar para este horário': 'Move to this time',
    'Reservar (com caução)': 'Book (with deposit)', 'A marcar…': 'Booking…', 'A alterar…': 'Changing…', 'Marcar e criar o meu cartão': 'Book and create my card', 'Não alterar': "Don't change",
    'Hora reservada': 'Time reserved', 'Horário alterado!': 'Time changed!', 'Marcação confirmada!': 'Booking confirmed!', 'Falta só a caução para confirmar.': 'Only the deposit is needed to confirm.',
    'Vais receber a confirmação por email.': "You'll receive a confirmation by email.", 'Adicionar ao calendário': 'Add to calendar', 'Ver as minhas marcações': 'See my bookings', 'Voltar ao início': 'Back to home',
    'Copiar número MB Way': 'Copy MB Way number', 'Número MB Way copiado': 'MB Way number copied', 'por': 'by', 'MB Way': 'MB Way', 'para o': 'to',
    'para confirmar.': 'to confirm.', 'por MB Way para o': 'by MB Way to', 'Calendário': 'Calendar',
    // marcações / cartão
    'As minhas marcações': 'My bookings', 'Entra para veres, alterares ou cancelares as tuas marcações.': 'Log in to see, change or cancel your bookings.', 'O teu nome': 'Your name',
    'Olá,': 'Hello,', 'A TUA PRÓXIMA MARCAÇÃO': 'YOUR NEXT BOOKING', 'RESERVA · FALTA A CAUÇÃO': 'RESERVED · DEPOSIT NEEDED', 'CONFIRMADA ✓': 'CONFIRMED ✓', 'Alterar': 'Change', 'Cancelar': 'Cancel',
    'SEM MARCAÇÕES': 'NO BOOKINGS', 'Está na hora de te mimares?': 'Time to treat yourself?', 'Hora da manutenção!': 'Time for an infill!', 'Não tens marcações futuras.': 'You have no upcoming bookings.',
    'Como correu a tua visita?': 'How was your visit?', 'Comentário (opcional)': 'Comment (optional)', 'O que gostaste mais?': 'What did you like most?', 'Enviar avaliação': 'Send review', 'Agora não': 'Not now',
    'Estrelas': 'Stars', 'Ver o meu cartão ›': 'See my card ›', 'O meu cartão': 'My card', 'Lista de espera': 'Waiting list', 'Se vagar uma hora num destes dias, recebes um email.': 'If a slot opens up on one of these days, you will get an email.',
    'Traz uma amiga': 'Bring a friend',
    'Quando a tua amiga fizer a primeira visita, ganham as duas +1 carimbo.': 'When your friend makes her first visit, you both get +1 stamp.',
    'Partilhar': 'Share',
    'Copiar': 'Copy',
    'Amigas que já te deram carimbo:': 'Friends who already gave you a stamp:',
    'Tens o código de uma amiga?': "Do you have a friend's code?",
    'Código': 'Code',
    'Código da amiga': "Friend's code",
    'Usar código': 'Use code',
    'Código de amiga aplicado ✓': 'Friend code applied ✓',
    'Avisos no telemóvel': 'Phone notifications',
    'Recebe um aviso quando a tua marcação for confirmada e na véspera.': 'Get a notification when your booking is confirmed and the day before.',
    'A ativar…': 'Turning on…', 'Não deu. Fecha a app, abre-a outra vez e tenta de novo.': 'It didn\'t work. Close the app, open it again and retry.',
    'Queres um lembrete na véspera?': 'Want a reminder the day before?', 'Liga os avisos e recebe-o no telemóvel.': 'Turn on notifications and get it on your phone.',
    'Tamanho': 'Size', 'Unhas de gel': 'Gel nails', 'Fibra de vidro': 'Fibreglass nails', 'Manutenção de gel': 'Gel infill',
    'Vamos estar de férias': 'We will be on holiday', 'Vamos estar fechados': 'We will be closed', 'Estamos de férias': 'We are on holiday', 'Hoje estamos fechados': 'We are closed today', 'Podes marcar já na app para quando voltarmos.': 'You can already book in the app for when we are back.', 
    'Surpresa': 'Surprise', 'Um presente surpresa': 'A surprise gift', 
    'Tens uma ideia?': 'Got an idea?', 'Junta uma foto das unhas que queres. É opcional.': 'Add a photo of the nails you want. It is optional.', 'Juntar foto': 'Add photo', 'Trocar': 'Change', 'Tirar': 'Remove', 'A tua ideia': 'Your idea', 'O Andy vê-a antes da visita.': 'Andy sees it before your visit.', 'Tens uma ideia para as unhas?': 'Got an idea for your nails?', 'Ver a foto': 'View photo', 'A enviar a foto…': 'Sending the photo…', 'Foto enviada ao estúdio ✓': 'Photo sent to the studio ✓', 'Foto tirada': 'Photo removed', 'Não foi possível abrir essa foto. Tenta outra.': 'We could not open that photo. Try another one.', 'Essa foto não serve. Tenta outra.': 'That photo does not work. Try another one.', 'A marcação ficou feita, mas a foto não seguiu. Junta-a em «As minhas marcações».': 'Your booking is made, but the photo was not sent. Add it in “My bookings”.',
    'Tamanhos': 'Sizes', 'Curto': 'Short', 'Médio': 'Medium', 'Comprido': 'Long', 'Muito comprido': 'Extra long',
    'Prático e fácil de manter.': 'Practical and easy to maintain.', 'Natural, para todos os dias.': 'Natural, for every day.', 'Clássico e elegante.': 'Classic and elegant.', 'O mais marcante.': 'The most striking.',
    'Queres nail art?': 'Would you like nail art?', 'Uma decoração personalizada nas tuas unhas.': 'A custom design on your nails.', 'Sim, quero': 'Yes, please', 'Não, obrigada': 'No, thanks',
    'A limpeza de mãos só se junta com pedicure. Tira a outra escolha para mudares.': 'Hand clean-up can only be combined with a pedicure. Remove your other choice to change.',
    'Ativar avisos': 'Turn on notifications',
    'Desativar avisos': 'Turn off notifications',
    'Os avisos estão bloqueados neste aparelho. Ativa-os nas definições do navegador.': 'Notifications are blocked on this device. Turn them on in your browser settings.',
    'No iPhone, primeiro instala a app: toca em Partilhar e depois em «Adicionar ao ecrã principal». Depois abre-a pelo ícone e ativa aqui.': 'On iPhone, first install the app: tap Share, then «Add to Home Screen». Then open it from the icon and turn on here.',
    'Código da amiga aplicado 🎉': 'Friend code applied 🎉',
    'Código aplicado 🎉': 'Code applied 🎉',
    'Código copiado': 'Code copied',
    'Escreve o código da tua amiga': "Type your friend's code",
    'Avisos ativados ✓': 'Notifications on ✓',
    'Avisos desativados': 'Notifications off',
    'Os avisos não foram ativados': 'Notifications were not turned on',
    'Não foi possível ativar os avisos. Tenta mais tarde.': 'Could not turn on notifications. Try again later.',
    'Não foi possível desativar. Tenta outra vez.': 'Could not turn off. Try again.',
    'Esse código não existe. Vê se está bem escrito.': 'That code does not exist. Check the spelling.',
    'Código de amiga ou promocional': 'Friend or promo code', 'Escreve aqui o código': 'Type the code here', 'Escreve o código': 'Type the code', 'Tens um código de amiga ou promocional?': 'Do you have a friend or promo code?', 'Desconto': 'Discount',
    'O preço mudou. Vê o total e confirma outra vez.': 'The price has changed. Check the total and confirm again.',
    'Já tens este código. O desconto entra sozinho na tua primeira visita.': 'You already have this code. The discount is added to your first visit automatically.',
    'Esta promoção já terminou.': 'This offer has ended.',
    'PRIMEIRA VISITA': 'FIRST VISIT', 'Política de privacidade': 'Privacy policy', 'Usamos os teus dados só para as marcações e o cartão.': 'We only use your details for your bookings and loyalty card.',
    'Já falta pouco para essa hora. Escolhe uma mais tarde.': 'That time is too soon. Please choose a later one.',
    'Este código já foi usado com este telemóvel ou email. Só vale uma vez.': 'This code has already been used with this phone or email. It only works once.',
    'Este código é só para a primeira visita, e tu já és cliente.': 'This code is only for a first visit, and you are already a client.',
    'Já usaste o código de uma amiga. Não se junta com este.': "You already used a friend's code. It can't be combined with this one.",
    'Já tens o código da primeira visita. Não se junta com o de uma amiga.': "You already have the first visit code. It can't be combined with a friend's code.",
    'Já usaste o código de uma amiga.': "You already used a friend's code.",
    'O código de amiga só vale antes da primeira visita.': 'The friend code only works before your first visit.',
    'Esse é o teu próprio código. Dá-o a uma amiga.': 'That is your own code. Give it to a friend.',
    'Sair': 'Log out', 'Histórico': 'History', 'FEITA ✓': 'DONE ✓', 'FALTOU': 'NO-SHOW', 'Nome': 'Name', 'Visitas feitas': 'Visits done', 'Carimbos': 'Stamps', 'Segue-nos no Instagram': 'Follow us on Instagram',
    'Pagas': 'You pay', 'em vez de': 'instead of',
    'A cada visita, um carimbo.': 'One stamp per visit.', 'Cartão fidelidade:': 'Loyalty card:',
    'Faltam menos de 24 horas. Para alterar ou cancelar, fala com o estúdio.': 'Less than 24 hours to go. To change or cancel, talk to the studio.',
    'Obrigado! 💛': 'Thank you! 💛', 'Ajudas muito o estúdio se deixares também a tua avaliação no Google.': 'You would help the studio a lot by leaving your review on Google too.',
    ' O teu comentário fica copiado, é só colar.': ' Your comment is copied, just paste it.', 'Avaliar no Google': 'Review on Google',
    'Este dia está cheio': 'This day is fully booked', 'Entra ou criar cartão': 'Log in or create a card',
    'Ficaste em lista de espera 💌': "You're on the waiting list 💌", 'Saíste da lista de espera': 'You left the waiting list', 'Marcação cancelada': 'Booking cancelled', 'Cancelar esta marcação?': 'Cancel this booking?',
    'Obrigado pela avaliação 💛': 'Thank you for your review 💛', 'Cartão criado.': 'Card created.',
    'O nail art é um extra: escolhe também outro serviço.': 'Nail art is an extra: choose another service as well.', 'O nail art é um extra: junta-o a outro serviço.': 'Nail art is an extra: add it to another service.',
    'A app ainda não está ligada à base de dados. Preenche o ficheiro config.js.': 'The app is not connected to the database yet.',
    'Não conseguimos falar com o servidor. Verifica a internet e tenta outra vez.': 'We could not reach the server. Check your internet and try again.', 'Tentar outra vez': 'Try again', 'Sem ligação': 'No connection',
    'A guardar…': 'Saving…', 'Fechar mês ': 'Close month ',
    // erros
    'Essa hora acabou de ser marcada por outra pessoa. Escolhe outra.': 'That time has just been booked by someone else. Choose another.', 'Essa hora não cabe no horário do estúdio para este serviço.': "That time doesn't fit the studio's opening hours for this service.",
    'Essa hora já passou.': 'That time has already passed.', 'Não é possível marcar nesse dia.': 'Booking is not possible on that day.', 'Já tens 2 marcações futuras. Cancela uma para marcar outra.': 'You already have 2 upcoming bookings. Cancel one to make another.',
    'Não encontrámos o teu cartão. Regista-te outra vez.': 'We could not find your card. Please sign up again.', 'Essa hora já está ocupada. Escolhe outra.': 'That time is already taken. Choose another.',
    'Já existe uma cliente com esse email.': 'There is already a client with that email.', 'Contacto inválido.': 'Invalid phone number.', 'Não é possível marcar pela app. Por favor contacta o estúdio.': 'Booking through the app is not possible. Please contact the studio.',
    'Escolhe de 1 a 5 estrelas.': 'Choose from 1 to 5 stars.', 'Faltam menos de 24 horas para a marcação. Para alterar ou cancelar, fala com o estúdio.': 'Less than 24 hours to go. To change or cancel, talk to the studio.',
    'Essa marcação já não existe. Atualiza a página.': 'That booking no longer exists. Refresh the page.', 'Falta um passo do lado do estúdio para alterar horários. Contacta o estúdio.': 'To change times, please contact the studio.',
    'Essa hora está bloqueada. Escolhe outra.': 'That time is blocked. Choose another.', 'O estúdio está fechado nesse dia. Escolhe outro dia.': 'The studio is closed that day. Choose another day.',
    'Esse serviço já não está disponível.': 'That service is no longer available.', 'O atendimento ao domicílio não está disponível para ti. Fala com o estúdio.': 'Home visits are not available for you. Talk to the studio.',
    'Só podes estar em lista de espera para 3 dias ao mesmo tempo.': 'You can only be on the waiting list for 3 days at a time.', 'Podes escolher até 4 serviços na mesma marcação.': 'You can choose up to 4 services in the same booking.',
    'Esta marcação já foi tratada.': 'This booking has already been handled.', 'Sem permissão. Entra com o email do estúdio.': 'No permission.', 'Não foi possível ligar ao servidor. Tenta outra vez.': 'Could not connect to the server. Please try again.',
    'Esse telemóvel está em mais do que um cartão. Pede ao estúdio para te enviar o acesso.': 'That mobile number is on more than one card. Ask the studio to send you access.',
    'Não encontrámos esse email ou telemóvel. Se é a primeira vez, toca em «Sou nova cliente».': 'We could not find that email or mobile number. If this is your first time, tap "I\'m a new client".',
    // serviços e outros
    'Fibra de vidro S': 'Fibreglass nails S', 'Fibra de vidro M': 'Fibreglass nails M', 'Fibra de vidro L': 'Fibreglass nails L', 'Fibra de vidro XL': 'Fibreglass nails XL', 'Aplicação completa em fibra de vidro, com forma à tua escolha.': 'Full fibreglass application, in the shape of your choice.', 'Cuidado completo dos pés: unhas, cutículas e hidratação, com verniz gel à escolha.': 'Complete foot care: nails, cuticles and moisturising, with gel polish of your choice.',
    'Verniz gel': 'Gel polish', 'Gel com Fibra de Vidro': 'Fibreglass gel', 'Nail Art': 'Nail Art', 'Pedicure': 'Pedicure',
    'Cor resistente e brilhante sobre a unha natural, sem extensão.': 'Long-lasting, shiny colour on your natural nail, no extension.',
    'Aplicação completa em gel, com forma à tua escolha.': 'Full gel application, in the shape of your choice.',
    'Aplicação completa em gel, com forma e comprimento à tua escolha.': 'Full gel application, in the shape and length of your choice.',
    'Reforço e reequilíbrio das tuas unhas de gel, com cor à escolha.': 'Infill and rebalance of your gel nails, with the colour of your choice.',
    'Reforço e reequilíbrio das tuas unhas de verniz gel, com cor à escolha.': 'Infill and rebalance of your gel polish nails, with the colour of your choice.',
    'Decoração personalizada.': 'Custom decoration.', '🏠 ao domicílio': '🏠 at your home', 'ao domicílio': 'at your home', '(com deslocação)': '(including travel)',
    'Ano Novo': "New Year's Day", 'Sexta-feira Santa': 'Good Friday', 'Páscoa': 'Easter', '25 de Abril': 'Freedom Day (25 April)', 'Dia do Trabalhador': "Workers' Day", 'Corpo de Deus': 'Corpus Christi',
    'Dia de Portugal': 'Portugal Day', 'Assunção de Nossa Senhora': 'Assumption Day', 'Implantação da República': 'Republic Day', 'Todos os Santos': "All Saints' Day",
    'Restauração da Independência': 'Restoration of Independence', 'Imaculada Conceição': 'Immaculate Conception', 'Natal': 'Christmas',
    'seg': 'Mon', 'ter': 'Tue', 'qua': 'Wed', 'qui': 'Thu', 'sex': 'Fri', 'sáb': 'Sat', 'dom': 'Sun', 'cheio · lista de espera': 'full · waiting list'
  };
  // frases com partes que mudam: {x} apanha qualquer texto e é traduzido também
  const P0 = [
    ['A partir de {x}.', 'From {x}.'], ['Voltamos {x}.', 'Back on {x}.'],
    ['Código do erro: {x}', 'Error code: {x}'],
    ['Faz {n} visitas seguidas, sem faltas, e o presente é teu.', 'Make {n} visits in a row, without missing any, and the gift is yours.'],
    ['{n} de {m} visitas seguidas para o teu brinde', '{n} of {m} visits in a row for your gift'],
    ['Se fizeres {n} visitas seguidas, sem faltas, ganhas um brinde surpresa. Se faltares, a contagem recomeça.', 'If you make {n} visits in a row, without missing any, you get a surprise gift. If you miss one, the count starts again.'],
    ['Se trouxeres uma amiga nova e ela vier à primeira visita, ganhas {n}% de desconto na marcação seguinte. O teu código está no separador Cartão.', 'If you bring a new friend and she comes for her first visit, you get {n}% off your next booking. Your code is in the Card tab.'],
    ['Quando a tua amiga vier à primeira visita, ganhas {n}% de desconto na tua próxima marcação.', 'When your friend comes for her first visit, you get {n}% off your next booking.'],
    ['Tens {n}% de desconto', 'You have {n}% off'],
    ['AMIGA -{n}%', 'FRIEND -{n}%'], ['1.ª VISITA -{n}%', '1st VISIT -{n}%'], ['{x} aplicado: {n}% na tua primeira visita', '{x} applied: {n}% off your first visit'],
    ['Brinde: {n} de {n} visitas seguidas', 'Gift: {n} of {n} visits in a row'],
    ['A próxima visita tem -{n}%!', 'Your next visit is {n}% off!'], ['Próxima: -{n}%!', 'Next: -{n}%!'], ['6.ª visita -{n}%', '6th visit -{n}%'], ['6.ª VISITA -{n}%', '6th VISIT -{n}%'],
    ['Tens {n} descontos de {m}%', 'You have {n} discounts of {m}%'],
    ['Faltam só {n} visitas para teres {p} 💅', 'Only {n} more visits to get {p} 💅'], ['Faltam só {n} visita para teres {p} 💅', 'Only {n} more visit to get {p} 💅'],
    ['A tua próxima visita tem {p} 💅', 'Your next visit gets {p} 💅'], ['A tua próxima visita tem {p}!', 'Your next visit gets {p}!'], ['A 6.ª visita tem {p}.', 'The 6th visit gets {p}.'], ['A 6.ª visita tem {p}', 'The 6th visit gets {p}'], ['{n}% de desconto com o código {c}', '{n}% off with the code {c}'],
    ['A cada visita, um carimbo. A 6.ª visita tem {p}.', 'One stamp per visit. The 6th visit gets {p}.'], ['Cada visita dá um carimbo. A 6.ª visita tem {p}.', 'Each visit earns a stamp. The 6th visit gets {p}.'],
    ['Marca a tua visita e junta carimbos. A 6.ª visita tem {p}.', 'Book your visit and collect stamps. The 6th visit gets {p}.'],
    ['Faltam {n} visitas para teres {p}', '{n} more visits to get {p}'], ['Faltam {n} visita para teres {p}', '{n} more visit to get {p}'],
    ['{n}% de desconto', '{n}% off'], ['{n} % de desconto', '{n}% off'],
    ['Faltam', 'Only'], ['visitas para', 'visits to go for'], ['visita para', 'visit to go for'],
    ['{n} visitas', '{n} visits'], ['{n} visita(s)', '{n} visit(s)'], ['{n} visita', '{n} visit'], ['{n} serviços', '{n} services'], ['{n} escolhidos', '{n} selected'], ['{n} escolhido', '{n} selected'],
    ['{n} opções · desde {p}', '{n} options · from {p}'], ['{n} opção · desde {p}', '{n} option · from {p}'], ['{n} opções', '{n} options'], ['{n} opção', '{n} option'], ['desde {p}', 'from {p}'],
    ['{n} horas livres', '{n} free times'], ['Não cabe: esta hora só está livre até às {h}. Escolhe menos serviços ou muda primeiro a hora.', 'Doesn’t fit: this time is only free until {h}. Choose fewer services or change the time first.'], ['poucas vagas: {n}', 'few spots: {n}'], ['fechado: {r}', 'closed: {r}'],
    ['{n}/6 visitas', '{n}/6 visits'], ['{n}/6', '{n}/6'], ['{n} estrela', '{n} star'], ['{n} estrelas', '{n} stars'],
    ['Sim, na app, até {n} horas antes. Depois disso, fala com o estúdio pelo WhatsApp.', 'Yes, in the app, up to {n} hours before. After that, talk to the studio on WhatsApp.'],
    ['Podes alterar ou cancelar na app até {n} horas antes. Depois disso, fala com o estúdio.', 'You can change or cancel in the app up to {n} hours before. After that, talk to the studio.'],
    ['Podes alterar ou cancelar até {n} horas antes.', 'You can change or cancel up to {n} hours before.'],
    ['Faltam menos de {n} horas. Para alterar ou cancelar, fala com o estúdio.', 'Less than {n} hours to go. To change or cancel, talk to the studio.'],
    ['Faltam menos de {n} horas para a marcação. Para alterar ou cancelar, fala com o estúdio.', 'Less than {n} hours to go. To change or cancel, talk to the studio.'],
    ['Podes escolher até {n} serviços na mesma marcação.', 'You can choose up to {n} services in the same booking.'],
    ['+ {n} outra marcação ›', '+ {n} other booking ›'], ['+ {n} outras marcações ›', '+ {n} other bookings ›'],
    ['A mudar {x}', 'Changing {x}'], ['Olá, {x} ✨', 'Hello, {x} ✨'], ['Olá, {x}', 'Hello, {x}'], ['Cartão criado! Bem-vinda, {x}', 'Card created! Welcome, {x}'], ['Cartão criado. {x}', 'Card created. {x}'],
    ['Paga a caução de', 'Pay the deposit of'], ['por MB Way para o', 'by MB Way to'],
    ['Como tens mais de {n} faltas, a marcação fica', 'As you have more than {n} no-shows, the booking is'], ['reservada', 'reserved'],
    ['até pagares uma caução de', 'until you pay a deposit of'], ['(o valor dos serviços), por', '(the price of the services), by'], ['(o valor do serviço), por', '(the price of the service), by'],
    ['Assim que o estúdio a receber, a marcação fica confirmada e recebes um email.', 'As soon as the studio receives it, the booking is confirmed and you get an email.'],
    ['A hora fica reservada até o estúdio receber a caução por MB Way ({n}).', 'The time stays reserved until the studio receives the deposit by MB Way ({n}).'],
    ['Entra ou cria o teu cartão para ficares em lista de espera. Se vagar uma hora na {d}, avisamos-te por email.', 'Log in or create your card to join the waiting list. If a slot opens up on {d}, we will email you.'],
    ['Se vagar uma hora na {d}, recebes um email. Quem marcar primeiro fica com ela.', 'If a slot opens up on {d}, you will get an email. Whoever books first gets it.'],
    ['Queres ficar em lista de espera? Se alguém cancelar na {d}, recebes um email.', 'Want to join the waiting list? If someone cancels on {d}, you will get an email.'],
    ['Deslocação {x}', 'Travel {x}'], ['deslocação {x}', 'travel {x}'], ['Ao domicílio · deslocação {x}', 'At your home · travel {x}'], ['🏠 Ao domicílio · +{x}', '🏠 At your home · +{x}'],
    ['Cartão fidelidade: {n} de 6 visitas', 'Loyalty card: {n} of 6 visits'], ['{n} estrela', '{n} star'],
    ['Regista-te e ganha {p} na 6.ª visita', 'Sign up and get {p} on your 6th visit'], ['Ex.: {x}', 'E.g. {x}'],
    ['KHRÔMA · Nail & Beauty · Andy Zanotty', 'KHRÔMA · Nail & Beauty · Andy Zanotty']
  ];
  const MONTHS0 = { janeiro: 'January', fevereiro: 'February', 'março': 'March', abril: 'April', maio: 'May', junho: 'June', julho: 'July', agosto: 'August', setembro: 'September', outubro: 'October', novembro: 'November', dezembro: 'December' };
  const D = L === 'es' ? ES.D : D0, MONTHS = L === 'es' ? ES.MONTHS : MONTHS0;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const P = L === 'es' ? ES.P : P0;
  const PR = P.map(([pt, en]) => {
    const names = []; const re = new RegExp('^' + pt.split(/(\{[a-z]\})/).map(p => { const m = p.match(/^\{([a-z])\}$/); if (m) { names.push(m[1]); return '(.+?)'; } return esc(p); }).join('') + '$');
    return { re, names, en };
  });
  PR.sort((a, b) => b.en.length - a.en.length);
  const cache = new Map();
  function tr(s) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), a = m[1], t = m[2], z = m[3]; if (!t) return s;
    return a + tr1(t) + z;
  }
  function tr1(t) {
    if (D[t] !== undefined) return D[t];
    if (cache.has(t)) return cache.get(t);
    let out = null;
    for (const p of PR) { const m = t.match(p.re); if (m) { out = p.en.replace(/\{([a-z])\}/g, (_, k) => { const v = m[1 + p.names.indexOf(k)]; return k === 'n' || k === 'p' && false ? v : tr1(v); }); break; } }
    if (out == null) {
      // junta partes separadas por " · " ou " + "
      const parts = t.split(/( · | \+ )/);
      if (parts.length > 1) out = parts.map((x, i) => i % 2 ? x : (x.trim() ? tr(x) : x)).join('');
    }
    if (out == null) {
      // nome dos serviços com tamanho: "Aplicação Unhas de gel M", "Manutenção de gel XL"
      let m;
      if ((m = t.match(/^Aplicação Unhas (?:de )?gel (\w+)$/))) out = (L === 'es' ? ES.SVC.app : 'Gel nails (new set) ') + m[1];
      else if ((m = t.match(/^Manutenção de gel (\w+)$/))) out = (L === 'es' ? ES.SVC.man : 'Gel infill ') + m[1];
      else if ((m = t.match(/^(\d{1,2}) de (\p{L}+)$/u)) && MONTHS[m[2]]) out = m[1] + (L === 'es' ? ' de ' : ' ') + MONTHS[m[2]];
    }
    if (out == null && t.startsWith('· ')) out = '· ' + tr1(t.slice(2));
    if (out == null) out = t;
    if (cache.size > 2000) cache.clear(); cache.set(t, out); return out;
  }
  window.i18nAdd = (pt, t) => { if (pt && t) { D[pt.trim()] = t.trim(); cache.clear(); } };
  window.tr = L !== 'pt' ? tr : s => s;
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  // guarda o original de cada texto para o poder voltar a mostrar
  const origT = new WeakMap(), lastT = new WeakMap();
  function doText(n) {
    const v = n.nodeValue; if (!v || !v.trim()) return;
    if (lastT.get(n) === v) return;                    // já é a nossa tradução
    const e = tr(v); lastT.set(n, e); origT.set(n, v); if (e !== v) n.nodeValue = e;
  }
  const origA = new WeakMap();
  function doAttrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (!v) continue; const o = origA.get(el) || {}; if (o[a] && o[a].t === v) continue; const e = tr(v); o[a] = { t: e }; origA.set(el, o); if (e !== v) el.setAttribute(a, e); }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    if (['SCRIPT', 'STYLE'].includes(root.tagName)) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && ['SCRIPT', 'STYLE'].includes(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function start() {
    // botão PT / EN no topo
    const top = document.querySelector('.top'); if (top) {
      const w = document.createElement('div'); w.className = 'langb'; w.id = 'langB'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Língua / Language / Idioma');
      [['pt', 'PT', 'Português'], ['en', 'EN', 'English'], ['es', 'ES', 'Español']].forEach(([c, t, n]) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', c === L);
        b.onclick = () => { if (c !== L) setLang(c); }; w.appendChild(b);
      });
      top.appendChild(w);
    }
    if (L === 'pt') return;
    document.title = document.title.replace(' · Marcações', L === 'es' ? ' · Reservas' : ' · Bookings');
    walk(document.body);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doAttrs(m.target); else m.addedNodes.forEach(walk); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
