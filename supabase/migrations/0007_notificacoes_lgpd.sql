-- App GT · notificações e LGPD final
-- Rode no SQL Editor do Supabase depois do 0006.
-- Lembretes locais do Feedback Day rodam no aparelho; aqui ficam as preferências
-- da aluna e o token push de cada aparelho (para push remoto futuro, ainda sem envio).
-- A exclusão completa da conta (fotos do Storage incluídas) é feita pela
-- Edge Function supabase/functions/excluir-conta, com service_role só lá dentro.

create table preferencias_notificacao (
  aluno_id uuid primary key references alunos(id) on delete cascade,
  treinador_id uuid not null references treinadores(id) on delete cascade,
  ativo boolean not null default true,
  dias int[] not null default '{2,5}',       -- 1=domingo ... 7=sábado (segunda e quinta)
  hora int not null default 19 check (hora between 0 and 23),
  minuto int not null default 0 check (minuto between 0 and 59),
  atualizado_em timestamptz not null default now(),
  check (array_length(dias, 1) between 1 and 7)
);

create table tokens_push (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  token text not null unique,                -- token Expo Push do aparelho
  plataforma text not null default 'desconhecida' check (plataforma in ('ios','android','web','desconhecida')),
  atualizado_em timestamptz not null default now()
);
create index on tokens_push (aluno_id);
create index on tokens_push (treinador_id);

alter table preferencias_notificacao enable row level security;
alter table tokens_push enable row level security;

-- Aluna só lê e grava as próprias preferências e o próprio token.
create policy aluno_prefs_ler on preferencias_notificacao for select using (aluno_id = meu_aluno());
create policy aluno_prefs_criar on preferencias_notificacao for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());
create policy aluno_prefs_atualizar on preferencias_notificacao for update
  using (aluno_id = meu_aluno())
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());

create policy aluno_token_ler on tokens_push for select using (aluno_id = meu_aluno());
create policy aluno_token_criar on tokens_push for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());
create policy aluno_token_atualizar on tokens_push for update
  using (aluno_id = meu_aluno())
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());
create policy aluno_token_apagar on tokens_push for delete using (aluno_id = meu_aluno());

-- Coach lê preferências e tokens dos seus alunos (para o push remoto futuro).
create policy coach_prefs_ler on preferencias_notificacao for select
  using (treinador_id = meu_treinador_coach());
create policy coach_tokens_ler on tokens_push for select
  using (treinador_id = meu_treinador_coach());
