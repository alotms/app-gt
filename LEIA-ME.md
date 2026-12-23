# App GT

App de identidade e retenção dos alunos da GT Brandt Team: Feedback Day, sequência de semanas, níveis, Fatura da Identidade, SOS e pedidos pelo WhatsApp.

- Especificação: https://claude.ai/artifact/MbU2C8uGBzF1WrYLLUye5S
- Protótipo visual: https://claude.ai/artifact/R2m7PJ9xt9R95T8n2AgiSU

## O que já está pronto (etapa 1)

- Estrutura do app em Expo SDK 58, com uma versão para iPhone, Android e web.
- Banco de dados completo em `supabase/migrations/0001_inicial.sql`: todas as tabelas, a coluna `treinador_id`, as regras de acesso por aluno, o convite de uso único e a exclusão de conta.
- Regras de negócio em `src/regras/regras.ts`: níveis, sequência, constância, saldo, score de risco, régua de cobrança, vencimentos e link do WhatsApp. Tudo isso tem 12 testes automáticos.
- Telas funcionando:
  - entrada por código no e-mail, sem senha;
  - aceite do convite pelo link;
  - termo de consentimento LGPD completo (fotos, SOS, pagamentos, operadores, direitos e exclusão), com opção de recusar;
  - Início, com sequência, mapa de 12 semanas, nível, saldo e "Treinei hoje";
  - Feedback Day completo.
- **Fotos para atualização (etapa 2):** tela com as orientações (posição do celular, corpo inteiro, luz, postura, roupa), 3 fotos (frente, lado e costas) pela câmera ou pela galeria, peso, observação e autorização da aluna. As fotos vão para uma pasta privada do Supabase. No celular, a opção **Tirar com a foto guia** abre a câmera com a foto anterior da aluna em transparência (ou uma silhueta na primeira vez), um indicador de nível do celular e um timer de 10 segundos. No painel, o coach vê as fotos novas ao lado das anteriores. Banco em `supabase/migrations/0003_fotos.sql`.
- **Linha do tempo da evolução (etapa 2, base pronta):** tabela de etapas do protocolo (objetivo, calorias, macros, foco do treino) em `0004_etapas.sql`, e o cálculo das métricas de cada etapa (peso inicial e final, ritmo em kg por semana, médias de treino e dieta, constância) em `src/regras/regras.ts`, com testes. A tela no app ainda está só no protótipo.
- **Painel do coach (etapa 3):** em `src/app/coach/`. Gabriel e Thaila entram com o login de coach e caem direto no painel.
  - **Hoje:** números do dia, pedidos do app, fotos para avaliar, feedbacks sem resposta, risco de cancelar, cobrança e renovação.
  - **Alunos:** busca, filtros (ativos, em risco, em atraso, renovação, pausados) e cadastro.
  - **Ficha do aluno:** risco com os motivos, nível, convite do app pelo WhatsApp, registro de pagamento, números da evolução, avaliação das fotos com abertura de nova etapa (calorias, macros e foco do treino), linha do tempo com as métricas de cada etapa, resposta aos feedbacks e pedidos.
- **Telas da aluna completas:** Minha evolução (linha do tempo + gráfico), Fale com a GT (4 pedidos com WhatsApp),
  SOS Anti-Recaída (6 protocolos de 7 dias), Nível, Fatura da Identidade (renovação pelo WhatsApp, sem preços na tela)
  e Privacidade e lembretes (notificações + LGPD).
- **Painel do coach completo:** Hoje, Alunos, Cadastro, Ficha, Planos (preços a definir, coach-only),
  Descontos por aluno e Configurações (WhatsApp, mostrar/ocultar calorias, benefícios dos níveis).
- **Notificações:** lembretes locais do Feedback Day 2x/semana (dias/horário da aluna, em Privacidade e lembretes),
  permissão pedida com explicação, token push registrado no banco para push remoto futuro (nenhum envio ainda).
  Na web é simulação. Push remoto de verdade precisa de development build + projectId do EAS + credenciais APNs/FCM.
- **LGPD:** termo e política completos na tela da aluna (versão 2026-12), retirada de consentimento e
  exclusão de conta com confirmação forte; no banco real a Edge Function
  `supabase/functions/excluir-conta` apaga fotos do Storage, dados e login (service_role só lá dentro).
  Revisão jurídica do texto é etapa pré-lançamento, depois da validação — não trava o teste.
- **Auditoria 23/12/2026 corrigida:** benefícios só aparecem se o coach salvar (nada de promessa do
  protótipo), erro de carregamento visível com retry, banner MODO DEMONSTRAÇÃO em todas as telas,
  SOS/Fale com a GT/renovação abrem o WhatsApp independente do banco, aluna pausada/cancelada sem
  acesso, convite novo invalida os anteriores, desconto sem motivo/obs para a aluna e renovação
  respeitando o interruptor de Planos (migration `0008_correcoes_auditoria.sql`).

## Testar sem servidor (modo demonstração)

Sem o arquivo `.env`, o app roda com dados de exemplo e nada é salvo. Na tela de entrada dá para escolher entre entrar como aluna ou como coach.

```bash
npm install
npm run web        # abre no navegador
npm start          # mostra um QR code: abra no celular com o app Expo Go
npm test           # roda os testes das regras
```

## Ligar o banco de verdade (Supabase)

1. Crie uma conta em supabase.com e um projeto novo, na região São Paulo.
2. Em **SQL Editor**, cole e rode o arquivo `supabase/migrations/0001_inicial.sql`.
3. Rode também `0003_fotos.sql`, `0004_etapas.sql`, `0005_sos.sql`, `0006_planos_descontos_config.sql`,
   `0007_notificacoes_lgpd.sql` e `0008_correcoes_auditoria.sql`, nessa ordem.
   Atenção: confira **AppGT** no topo do Supabase antes de rodar — não confundir com o projeto do AT Lab.
4. Em **Authentication > Users**, crie o login do Gabriel e o da Thaila. Depois troque os e-mails no arquivo `0002_coaches.sql` e rode esse arquivo também.
5. Em **Authentication > Email Templates > Magic Link**, inclua `{{ .Token }}` no texto. É assim que o e-mail passa a mostrar o código de 6 dígitos.
6. Copie `.env.exemplo` para `.env` e preencha (inclua `EXPO_PUBLIC_APP_URL` com o endereço do app na web, usado nos links de convite) com os dados de **Project Settings > API**: a URL do projeto e a chave `anon public`. Nunca use a chave `service_role` no app.
7. Publique a Edge Function de exclusão (sem ela o botão de excluir avisa que ainda não está publicada
   e nada é apagado): pelo painel do Supabase, no projeto **AppGT** (confira o nome no topo),
   **Edge Functions > Deploy new function**, nome `excluir-conta`, cole o conteúdo de
   `supabase/functions/excluir-conta/index.ts` e publique. Ou, com a Supabase CLI logada no projeto:
   `supabase functions deploy excluir-conta`. Ela usa as variáveis SUPABASE_URL, SUPABASE_ANON_KEY e
   SUPABASE_SERVICE_ROLE_KEY do próprio Supabase — nenhuma chave vai no app.
8. Rode `npm start` de novo. O app sai do modo demonstração.

Para testar um aluno de verdade, cadastre o aluno na tabela `alunos` e crie um convite na tabela `convites`. Depois abra no celular o link `appgt://convite/<token>`. O painel do coach, que vai fazer isso com um botão, entra numa próxima etapa.

## O que falta (depende de contas e decisões, não de código)

1. No projeto Supabase **AppGT** (confira o nome no topo, não é o AT Lab): rodar a migration
   `0008_correcoes_auditoria.sql` no SQL Editor e publicar a Edge Function `excluir-conta`
   (passo 7 acima). Sem a 0008 o app funciona, mas desconto/renovação/consentimento ficam no modo antigo.
2. Confirmar com Gabriel/Thaila: preços dos planos, benefícios dos níveis, WhatsApp oficial,
   nome do app e domínio próprio.
3. Revisão do advogado do termo/política: etapa pré-lançamento, depois da validação com o Gabriel.
4. Push remoto: projeto EAS (projectId), development build, credenciais APNs (Apple) e FCM (Google);
   só então ligar o envio usando os tokens da tabela `tokens_push`. Nada é enviado sem aprovação do Gabriel.
5. Publicação nas lojas com EAS (contas Apple/Google, D-U-N-S) e piloto com 10–15 alunos
   (critério: 70% com 2 Feedback Days/semana e nenhum erro bloqueante).

## Estrutura

```
src/app/            telas (cada arquivo é uma rota)
src/app/(abas)/     as 5 abas do aluno
src/app/coach/      painel do coach
src/lib/            dados (Supabase ou demonstração), tema, estado do app
src/regras/         regras de negócio e testes
src/ui/             componentes visuais
supabase/           banco de dados
```
