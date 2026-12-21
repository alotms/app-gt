-- App GT · SOS Anti-Recaída (protocolos de 7 dias)
-- Rode no SQL Editor do Supabase depois do 0004.
-- A aluna escolhe a situação, começa o protocolo e marca os dias feitos.
-- O coach enxerga os protocolos dos seus alunos (para acompanhar e responder).

create table protocolos_sos (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  cenario text not null check (cenario in ('viagem','festa','tpm','corrida','doente','ansiedade')),
  inicio date not null,
  dias_feitos int[] not null default '{}',     -- dias do protocolo marcados (1 a 7)
  concluido_em timestamptz,                    -- vazio = protocolo em andamento
  criado_em timestamptz not null default now()
);
create index on protocolos_sos (aluno_id, criado_em desc);

alter table protocolos_sos enable row level security;

-- Aluno só lê, cria e atualiza os próprios protocolos; coach gerencia os dos seus alunos.
create policy aluno_sos_ler on protocolos_sos for select using (aluno_id = meu_aluno());
create policy aluno_sos_criar on protocolos_sos for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());
create policy aluno_sos_atualizar on protocolos_sos for update
  using (aluno_id = meu_aluno())
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());
create policy coach_sos on protocolos_sos for all
  using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
