# Marcações + cartão fidelidade

Duas páginas:
- **index.html** – app da cliente (o QR da mesa aponta para aqui): registo, cartão de 6 visitas (6.ª com desconto), marcações.
- **estudio.html** – painel do estúdio (só com o teu email e palavra-passe): agenda, concluir visitas, faltas, avisos por WhatsApp, todas as clientes, serviços, preços e horário.

Os dados ficam numa base de dados Supabase **tua**. Uma hora marcada desaparece logo para todas as outras pessoas, e o tempo que o serviço dura fica bloqueado.

## 1. Criar a base de dados (Supabase, grátis)
1. Cria conta em https://supabase.com e um projeto novo (região: Europe/Frankfurt ou Paris).
2. Abre **SQL Editor > New query**, cola o conteúdo de `supabase.sql`, troca `O-TEU-EMAIL@exemplo.pt` (última linha) pelo teu email e carrega em **Run**.
3. **Authentication > Users > Add user > Create new user**: o teu email (o mesmo) e uma palavra-passe. Marca "Auto Confirm User".
4. **Authentication > Sign In / Providers**: desliga **Allow new users to sign up**. Assim só tu entras no painel.
5. **Project Settings > API**: copia o **Project URL** e a chave **anon public** para o ficheiro `config.js`.

## 2. Pôr online
Qualquer alojamento de páginas estáticas serve (GitHub Pages, Netlify, Cloudflare Pages). Com GitHub Pages: no repositório, **Settings > Pages > Deploy from a branch > main / root**. O endereço fica `https://<utilizador>.github.io/<repositório>/`.

- Cliente: `https://.../` (é este o endereço do QR)
- Painel: `https://.../estudio.html`

## O que tens acesso
- No painel: tudo o que o estúdio precisa no dia a dia.
- No Supabase (**Table Editor**): todas as tabelas — `clients`, `bookings`, `services`, `settings`, `admins` — para ver, corrigir ou exportar em CSV.
- Para dar acesso ao painel a outra pessoa: adiciona o email dela à tabela `admins` e cria-lhe o utilizador em Authentication.

## Regras que a base de dados garante
- Duas marcações nunca se sobrepõem (mesmo que duas clientes carreguem ao mesmo tempo).
- Cada serviço ocupa o seu tempo; não se marca no almoço, em dias fechados, fora do horário nem no passado.
- Cada cliente só vê o seu próprio cartão; no máximo 2 marcações futuras por cliente.
- 5 carimbos → a marcação seguinte leva o desconto da 6.ª visita e, ao concluir, o cartão recomeça.

## App no telemóvel da cliente
A página da cliente instala-se como app (ícone AZ, ecrã inteiro, sem barra do browser):
- **Android (Chrome):** aparece o aviso "Instala a app" com o botão **Instalar**.
- **iPhone (Safari):** o aviso explica: Partilhar > Adicionar ao ecrã principal.
Só funciona com a app online num endereço https (o GitHub Pages já é https). Ficheiros: `manifest.webmanifest`, `sw.js`, pasta `icons/`.

## Email automático de confirmação
A pasta `supabase/functions/confirmar-marcacao` tem a função que envia, do teu Gmail, um email de confirmação a cada marcação nova (com o anexo para o calendário).
1. Google: ativa a Verificação em dois passos e cria uma **Palavra-passe de aplicação** (myaccount.google.com/apppasswords).
2. Supabase **Edge Functions > Secrets**: `GMAIL_USER` = o teu Gmail; `GMAIL_APP_PASSWORD` = a palavra-passe de aplicação.
3. **Edge Functions > Deploy a new function > Via Editor**: nome `confirmar-marcacao`, cola o `index.ts`, **Deploy**. Nas definições da função, desliga **Verify JWT**.
4. **SQL Editor**: cola `supabase/email.sql` e carrega em **Run** (também envia o email a quem já tem marcação).

## Lembrete na véspera
Todos os dias às 17h (18h no verão) quem tem marcação no dia seguinte recebe um email de lembrete. Depois de atualizares a função `confirmar-marcacao`, corre uma vez `supabase/lembretes.sql` no SQL Editor.

## Clientes bloqueadas
Corre uma vez `supabase/bloqueios.sql` no SQL Editor. No painel, em **Clientes bloqueadas**, bloqueias um email ou telemóvel (ou carregas em **Bloquear** na lista de clientes). Quem estiver bloqueado não consegue marcar pela app; tu continuas a poder marcá-la no painel.

## Dias fechados (feriados, férias, folgas)
Corre uma vez `supabase/dias-fechados.sql` no SQL Editor. Já fecha os feriados nacionais de 2026 a 2028.
No painel, em **Dias fechados**, fechas outros dias (com um motivo), reabres dias e acrescentas os feriados dos anos seguintes.

## Alterar horário pela app
A cliente toca em **Alterar** numa marcação, escolhe o novo dia e a nova hora (o mesmo serviço e o mesmo preço) e confirma.
A marcação volta a aparecer em "Por confirmar" no painel e a cliente recebe um email novo com o horário novo.
Para funcionar, corre uma vez `supabase/alterar-horario.sql` no SQL Editor.

## Confirmação automática e caução por faltas
- As marcações feitas pela app (e as alterações de horário) ficam logo **confirmadas**; a cliente recebe o email.
- Clientes com **mais de 3 faltas**: a hora fica reservada como **"Aguarda caução"** (o valor do serviço). No painel, separador Agenda, carregas em **Caução paga ✓** e a marcação fica confirmada (e sai o email).
- Em Clientes vês as faltas de cada uma e podes **Perdoar faltas** (a contagem volta a 0).
- Para funcionar, corre uma vez `supabase/faltas-caucao.sql` no SQL Editor. O limite está em `settings.max_faltas` (3).

## Bloco 1: histórico, regra das 24h, ficha e resumo
- **Cliente:** vê o histórico das visitas feitas e das faltas. Só pode alterar ou cancelar pela app até 24 horas antes (`settings.min_notice_hours`); depois disso tem de falar com o estúdio. Uma reserva à espera de caução pode ser cancelada sempre.
- **Painel → Clientes → Ficha:** alergias, preferências e notas privadas. As alergias aparecem também na agenda, em vermelho.
- **Painel → Resumo:** faturado no mês (visitas concluídas), por fazer, visitas, valor médio, ocupação, faltas, clientes novas e serviços mais procurados.
- Para funcionar, corre uma vez `supabase/bloco1.sql` no SQL Editor.

## Bloco 2: galeria, avaliações, limpeza e vista semanal
- **Painel → Estúdio → Galeria de trabalhos:** adicionar fotos (reduzidas automaticamente), legenda e apagar. Aparecem na app em "Os nossos trabalhos".
- **Avaliações:** depois de carregares em **Concluir**, a cliente vê "Como correu a tua visita?" (1 a 5 estrelas e comentário). Em **Resumo → Avaliações** escolhes as que aparecem na app.
- **Tempo de limpeza:** em Estúdio → Definições (minutos). Fica bloqueado depois de cada marcação nova.
- **Agenda → Semana:** vista de segunda a sábado; tocar numa marcação abre esse dia.
- Para funcionar, corre uma vez `supabase/bloco2.sql` no SQL Editor.

## Controlo de stock
- **Painel → Estúdio → Stock:** produtos com a quantidade atual, o mínimo e o gasto por visita de cada serviço.
- Ao carregar em **Concluir** numa visita, o gasto desse serviço é descontado sozinho.
- Quando um produto chega ao mínimo aparece "A TERMINAR", um aviso no topo da agenda e um número no separador Estúdio.
- Botões − / + para acertos rápidos e **Repor** quando chega encomenda.
- Para funcionar, corre uma vez `supabase/stock.sql` no SQL Editor.

## Vários serviços na mesma marcação
- A cliente pode escolher até 4 serviços na mesma marcação (por exemplo, gelinho + nail art).
- A marcação dura a soma dos tempos e custa a soma dos preços. Na 6.ª visita, o desconto é sobre o total.
- O painel, o email de confirmação, o lembrete e o stock mostram e contam todos os serviços.
- Para funcionar, corre uma vez `supabase/varios-servicos.sql` no SQL Editor. Até lá, a app continua a deixar escolher só um serviço.
- Para os emails mostrarem todos os serviços, atualiza também a função `confirmar-marcacao` (Edge Functions → confirmar-marcacao → Code → cola o novo `index.ts` → Deploy updates).

## Lembrete de manutenção e lista de espera
- **Manutenção:** todos os dias às 11h (12h no verão), a cliente que veio há pelo menos os dias definidos em **Estúdio → Serviços → Aviso de manutenção** (21 por defeito) e ainda não marcou recebe um email «Está na hora da manutenção», com um botão para marcar. Cada visita dá no máximo um email. Quem deixou de vir há mais de 45 dias depois disso não recebe. No painel, em **Avisar na hora certa**, aparece «EMAIL ENVIADO».
- **Lista de espera:** num dia cheio, a cliente pode carregar em «Avisar-me se vagar uma hora» (até 3 dias ao mesmo tempo). Se uma marcação desse dia for cancelada ou mudada de dia, todas as clientes em espera recebem um email; quem marcar primeiro fica com a hora. Na agenda do painel aparece quem está em lista de espera em cada dia.
- Para funcionar: 1) atualiza a função `confirmar-marcacao` (Code → cola o novo `index.ts` → Deploy updates); 2) corre uma vez `supabase/manutencao-lista-espera.sql` no SQL Editor.

## Atendimento ao domicílio
- No painel, em **Clientes → Atendimento ao domicílio**: escolhe as clientes que podem marcar ao domicílio, escreve a morada de cada uma, e define a **taxa de deslocação** (5 € por defeito) e o **tempo de viagem** em cada sentido (30 min por defeito).
- Só essas clientes veem na app «No estúdio / Ao domicílio» ao marcar. O preço é o dos serviços mais a taxa (na 6.ª visita, o desconto é só nos serviços).
- A visita ocupa a agenda desde a saída (viagem de ida) até ao regresso (viagem de volta), por isso ninguém marca no estúdio nesse tempo.
- Na agenda aparece «🏠 DOMICÍLIO», a morada e a hora a que tens de sair. Também podes marcar ao domicílio pelo painel (opção que aparece para as clientes autorizadas).
- Para funcionar: corre uma vez `supabase/domicilio.sql` no SQL Editor e atualiza a função `confirmar-marcacao` (para o email mostrar a morada).

## Traz uma amiga: 15% de desconto
Quando a amiga nova vem à primeira visita (carregas em **Concluir**), quem a trouxe ganha 15% na marcação seguinte. O desconto entra sozinho, na app e no painel.
- Um desconto por marcação. Não se junta ao desconto da 6.ª visita: vale o da 6.ª e os 15% ficam guardados.
- Se a marcação for cancelada ou a cliente faltar, o desconto volta para ela.
- Para funcionar, corre uma vez `supabase/amiga-15.sql` no SQL Editor. Até lá, a app continua com o carimbo.

## Código PRIMEIRA10: 10% na primeira visita
- Só para clientes novas (sem visitas nem carimbos). Escrevem `PRIMEIRA10` no campo do código ao registar, ao marcar ou no separador Cartão. Também dá por link: `https://khroma-studio.github.io/?ref=PRIMEIRA10`.
- Vale uma vez por pessoa: não volta a dar com outro registo que tenha o mesmo telemóvel ou email, nem depois de a ficha ser apagada.
- Entra numa só marcação. Se for cancelada ou a cliente faltar, volta a ficar disponível. Se remarcar, mantém-se.
- Não se junta à 6.ª visita, nem ao desconto «Traz uma amiga» (esse fica guardado), nem ao código de uma amiga. A deslocação ao domicílio não leva desconto.
- No painel: etiqueta «1.ª VISITA -10%» na agenda, código na ficha da cliente (Recomendações) e desconto na mensagem de WhatsApp. As marcações feitas no painel também levam o desconto.
- Ligar, desligar e mudar a percentagem: Estúdio → Serviços → Estúdio e cartão. Desligar não muda as marcações já feitas.
- Para funcionar: corre uma vez `supabase/primeira10.sql` no SQL Editor (depois de todos os outros) e atualiza as funções `confirmar-marcacao` e `avisar-estudio`, para o email dizer o motivo do desconto. Até lá, a app continua como estava.

## Desconto da 6.ª visita
A percentagem muda-se no painel, em **Estúdio → Serviços → Estúdio e cartão**. As 6.ªs visitas já marcadas ficam com o preço que a cliente viu.
- Para funcionar: atualiza a função `confirmar-marcacao` e corre uma vez `supabase/sexta-visita-25.sql` (depois de `supabase/amiga-15.sql`).

## Brinde à 10.ª visita
No separador Cartão, a cliente vê o cartão «Brinde»: 10 visitas seguidas, sem faltas. Na agenda, a visita do brinde tem a etiqueta 🎁. Uma falta recomeça a contagem (a não ser que a perdoes).
- O número de visitas muda-se em **Estúdio → Serviços → Estúdio e cartão**.
- Para funcionar, corre uma vez `supabase/brinde.sql` no SQL Editor. Até lá, o cartão não aparece.

## Fidelidade no painel
Em **Estúdio → Serviços → Estúdio e cartão** mudas os três valores (6.ª visita, amiga, brinde). Na **ficha** da cliente acertas à mão a contagem do brinde e os descontos de amiga. Em **Galeria** mudas a ordem das fotos. A ficha mostra também quem recomendou a cliente e quem ela trouxe.
- Para funcionar, corre uma vez `supabase/painel-fidelidade.sql` (depois dos três anteriores).
- O nome do brinde (`supabase/brinde-nome.sql`, já corrido) muda-se em **O que é o brinde**, no mesmo sítio.

## Domingo
O domingo está fechado até lhe pores o visto em **Estúdio → Horário** (`supabase/domingo.sql`). Para fechar só um domingo, usa **Dias fechados**. Para abrir só um, toca nesse dia na **Agenda** e em **Abrir só neste dia** (`supabase/abrir-so-um-dia.sql`).

## Foto da ideia
Ao marcar, a cliente pode juntar uma foto das unhas que quer (ou mais tarde, na próxima marcação). No painel aparece um 📷 na Agenda e a foto no cartão da marcação. Só a cliente e o estúdio a veem; apaga-se ao cancelar e 30 dias depois da visita.
- Para funcionar, corre uma vez `supabase/foto-ideia.sql`.

## Email ao estúdio por cada marcação
Quando uma cliente marca, muda os serviços, muda a hora ou cancela pela app, sai um email para o endereço escrito no painel, em **Regras e avisos** (vazio = desligado). As marcações feitas no painel não avisam.
- Para funcionar: publica a função `supabase/functions/avisar-estudio` (sem verificação de JWT) e corre uma vez `supabase/aviso-marcacao.sql` e `supabase/aviso-mudanca.sql` (cancelar e mudar a hora).

## Língua da cliente (emails e WhatsApp)
No painel, em **Marcar**, depois de escolheres a cliente (ou ao criar uma nova) escolhes Português, English ou Español. Fica gravada na cliente (`clients.lang`) e vale para todos os emails dela: confirmação, lembrete, mudanças e manutenção. As mensagens de WhatsApp do painel saem na mesma língua (textos em `WT`, no `estudio.html`) e a ligação abre a app nessa língua (`?lang=en`). Se a cliente escolher outra língua na app, passa a valer a da app.

## Guia dos tamanhos
No Início da app das clientes (caixa "Tamanhos") e em "Que tamanho escolher?": só informação, a preto e branco. Fotografias de unhas ovais em `desenhos/t-*.webp`; textos em `TZ` no `index.html`.

## Fotografias da galeria mais leves
No Início, cada fotografia só é carregada quando a cliente se aproxima dela (`galLazy()` no `index.html`).

## Grupo "Mãos"
Serviços com "mãos", "manicure" ou "cutícula" no nome ficam no grupo "Mãos" (desenho `desenhos/s-maos.webp`). Os grupos estão em `svcInner()` no `index.html` e os desenhos em `svcKind()` no `common.js`.

## Nail art perguntado depois
O nail art já não aparece na lista de serviços. Depois de escolher o serviço, a app pergunta "Queres nail art?" (`askNail()` no `index.html`). Não pergunta se a cliente só escolheu pedicure ou limpeza de mãos. Mostra todos os serviços ativos com "nail art" no nome.

A limpeza de mãos só se pode juntar com pedicure (`maosOk()` no `index.html`).

## Domicílio: valor por cliente
Em Clientes → Ao domicílio, cada cliente autorizada pode ter a sua taxa de deslocação. Vazio usa a taxa normal; 0 é sem taxa. Base de dados: `supabase/domicilio-por-cliente.sql`. As marcações já feitas mantêm o valor.

## Marcar no painel: igual ao site das clientes
Três passos (Serviço, Dia e hora, Confirmar), com a escolha da cliente no início. Os cartões dos serviços estão em `common.js` e são usados pelas duas apps. Regras iguais: pergunta do nail art ao continuar e limpeza de mãos só com pedicure.

## Painel mais simples
- Serviços: cartões como no site (S, M, L e XL juntos); "Editar" abre as caixas e "Guardar" grava. As setas mudam a ordem dentro do grupo.
- Horário: uma linha por dia, que abre ao tocar. As outras caixas abrem ao tocar no título.
- Clientes: separadores Clientes, Ao domicílio e Bloqueadas; tocar numa cliente mostra o contacto, os carimbos, a ficha e o resto.
- Depois de marcar no painel, o aviso e o botão do WhatsApp aparecem no topo.
- Horas bloqueadas: aparecem na agenda (Horas, Dia, Semana e folha de imprimir) como um bloco "Bloqueado", com o motivo; tocar mostra o botão Desbloquear.

## Antecedência mínima para marcar
As clientes só podem marcar (ou mudar) para hoje com pelo menos 30 minutos de antecedência. No painel não há mínimo. Base de dados: `supabase/antecedencia-marcar.sql`; o valor muda-se no painel, em **Regras e avisos** (`settings.book_notice_min`, 0 = sem mínimo).

## Último passo da marcação
O menu de baixo desaparece no passo «Confirmar», para não tapar o formulário. Os formulários de registo têm a ligação para a política de privacidade.

## Mudar os serviços de uma marcação
- **No painel:** cada marcação tem o botão «Mudar serviços», ao lado de «Mudar hora». O dia e a hora ficam; o preço, o desconto e a duração ajustam-se sozinhos. Se já não couber antes da marcação seguinte, de uma hora bloqueada, do almoço ou do fecho, o painel avisa e não deixa guardar.
- **Na app das clientes:** em «As minhas marcações» aparece o mesmo botão, com as mesmas regras, até às horas de antecedência definidas (como para mudar a hora). Com a caução já paga, tem de falar com o estúdio. A cliente e o estúdio recebem um email.
- Para funcionar na app das clientes: corre uma vez `supabase/mudar-servicos.sql` e atualiza as funções `confirmar-marcacao` e `avisar-estudio`. Até lá, o botão só aparece no painel.
- O resumo do dia (email da manhã) mostra todos os serviços de cada marcação, com o preço e o desconto. Os emails em português tratam a cliente por «tu».
