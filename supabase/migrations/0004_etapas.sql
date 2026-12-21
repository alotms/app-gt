-- App GT · etapas do protocolo (linha do tempo de evolução)
-- Rode no SQL Editor do Supabase depois do 0003.
-- Cada vez que o coach atualiza o protocolo, nasce uma etapa nova: objetivo, calorias, macros e foco do treino.
-- A linha do tempo junta etapas + Feedback Days (pesos e notas) + envios de fotos.

create table etapas (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  nome text not null,                          -- ex.: "Adaptação", "Déficit 1", "Refinamento"
  inicio date not null,
  fim date,                                    -- vazio = vale até a próxima etapa ou até hoje
  objetivo text not null check (objetivo in ('deficit','manutencao','ganho','recomposicao')),
  calorias int not null check (calorias between 800 and 6000),
  proteina_g int check (proteina_g between 0 and 500),
  carbo_g int check (carbo_g between 0 and 900),
  gordura_g int check (gordura_g between 0 and 400),
  foco_treino text,                            -- ex.: "Glúteo e posterior, 5x por semana"
  nota_para_aluno text,                        -- o que o aluno vê na linha do tempo
  envio_fotos_id uuid references envios_fotos(id) on delete set null,   -- envio de fotos que originou a etapa
  criado_em timestamptz not null default now(),
  check (fim is null or fim >= inicio)
);
create index on etapas (aluno_id, inicio);

alter table etapas enable row level security;

-- Aluno só lê as próprias etapas; quem cria e altera é o coach.
create policy aluno_etapas_ler on etapas for select using (aluno_id = meu_aluno());
create policy coach_etapas on etapas for all
  using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
