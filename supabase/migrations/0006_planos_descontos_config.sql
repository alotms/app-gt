-- App GT · Planos, Descontos e Configurações do coach
-- Rode no SQL Editor do Supabase depois do 0005.
-- Preços dos planos ficam em tabela coach-only: a aluna NÃO lê preços internos
-- (a renovação segue sem valores na tela até a equipe confirmar os preços).
-- Desconto é por aluno (% ou R$, motivo, validade); a aluna lê só o próprio desconto.

alter table config_treinador
  add column if not exists mostrar_calorias boolean not null default true;
-- beneficios (jsonb) já existe desde o 0001: {"entrada":[...],"preto":[...],"fosco":[...]}

create table planos_config (
  treinador_id uuid not null references treinadores(id) on delete cascade,
  plano text not null check (plano in ('mensal','trimestral','semestral','anual','presencial')),
  valor_vista numeric(10,2),          -- vazio = a definir (nenhum preço pré-preenchido)
  parcelas int check (parcelas between 1 and 24),
  valor_parcela numeric(10,2),
  aparece_renovacao boolean not null default true,
  atualizado_em timestamptz not null default now(),
  primary key (treinador_id, plano)
);

create table descontos_aluno (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null unique references alunos(id) on delete cascade,
  tipo text not null check (tipo in ('pct','rs')),
  valor numeric(10,2) not null check (valor > 0),
  motivo text,
  obs text,
  validade date,                       -- vazio = sem prazo
  atualizado_em timestamptz not null default now()
);
create index on descontos_aluno (treinador_id);

alter table planos_config enable row level security;
alter table descontos_aluno enable row level security;

-- Planos: só o coach lê e edita. Sem política para aluno = aluno não enxerga preços.
create policy coach_planos on planos_config for all
  using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());

-- Descontos: coach gerencia os dos seus alunos; aluno lê só o próprio.
create policy coach_descontos on descontos_aluno for all
  using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy aluno_desconto_ler on descontos_aluno for select using (aluno_id = meu_aluno());
