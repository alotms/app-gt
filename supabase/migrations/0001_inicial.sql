-- App GT · estrutura inicial do banco (Supabase / Postgres)
-- Rode inteiro no SQL Editor do Supabase, uma única vez.
-- Toda tabela tem treinador_id: hoje só existe a GT, mas o banco já aceita outros treinadores.

create extension if not exists pgcrypto;

-- ---------- Treinador e configuração ----------
create table treinadores (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz not null default now()
);

create table config_treinador (
  treinador_id uuid primary key references treinadores(id) on delete cascade,
  whatsapp text,                                   -- número oficial com DDI e DDD, só dígitos
  cor_ela text not null default '#c25a72',
  cor_ele text not null default '#f0b90b',
  nome_nivel_entrada_ela text not null default 'Rosa',
  nome_nivel_entrada_ele text not null default 'Amarelo',
  niveis jsonb not null default '[{"id":"entrada","meses":0,"taxa":0},{"id":"preto","meses":3,"taxa":0.6},{"id":"fosco","meses":6,"taxa":0.8}]',
  beneficios jsonb not null default '{}',
  lema text not null default 'Um dia sim. Dois nunca.',
  versao_termo text not null default '2027-01'
);

-- Coaches (Gabriel, Thaila): ligam um login a um treinador.
create table coaches (
  user_id uuid primary key references auth.users(id) on delete cascade,
  treinador_id uuid not null references treinadores(id) on delete cascade,
  nome text not null
);

-- ---------- Alunos ----------
create table alunos (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  user_id uuid unique references auth.users(id) on delete set null,  -- preenchido quando o convite é aceito
  nome text not null,
  whatsapp text,
  email text,
  tema text not null default 'ela' check (tema in ('ela','ele')),
  plano text not null default 'mensal' check (plano in ('mensal','trimestral','semestral','anual','presencial')),
  dia_vencimento int not null default 10 check (dia_vencimento in (5,10,15,25)),
  valor_mensal numeric(10,2) not null default 0,
  pago_ate date,
  inicio date not null default current_date,
  fim_plano date,
  status text not null default 'ativa' check (status in ('ativa','pausada','cancelada')),
  criado_em timestamptz not null default now()
);
create index on alunos (treinador_id);

-- Observações do coach ficam em tabela separada: o aluno nunca consegue ler.
create table notas_coach (
  aluno_id uuid primary key references alunos(id) on delete cascade,
  treinador_id uuid not null references treinadores(id) on delete cascade,
  texto text not null default '',
  atualizado_em timestamptz not null default now()
);

create table convites (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(18), 'hex'),
  expira_em timestamptz not null default now() + interval '7 days',
  usado_em timestamptz
);

-- ---------- Uso do app ----------
create table checkins (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  data date not null,
  treino int check (treino between 0 and 10),
  dieta int check (dieta between 0 and 10),
  sono int check (sono between 0 and 10),
  energia int check (energia between 0 and 10),
  peso numeric(5,1),
  treinos_semana int check (treinos_semana between 0 and 14),
  texto text,
  resposta_coach text,
  criado_em timestamptz not null default now(),
  unique (aluno_id, data)
);
create index on checkins (aluno_id, data desc);

create table treinos (
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  data date not null,
  primary key (aluno_id, data)
);

create table pedidos (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  tipo text not null check (tipo in ('sos','conversa','aula','avaliacao','renovacao')),
  opcoes jsonb not null default '{}',
  texto text,
  status text not null default 'pendente' check (status in ('pendente','agendado','resolvido')),
  data_agendada timestamptz,
  criado_em timestamptz not null default now()
);

create table pagamentos (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  data date not null default current_date,
  valor numeric(10,2) not null,
  competencia date
);

create table consentimentos (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  versao_termo text not null,
  aceito_em timestamptz not null default now()
);

-- ---------- Funções de apoio às regras de acesso ----------
create or replace function meu_treinador_coach() returns uuid
language sql stable security definer set search_path = public as $$
  select treinador_id from coaches where user_id = auth.uid()
$$;

create or replace function meu_aluno() returns uuid
language sql stable security definer set search_path = public as $$
  select id from alunos where user_id = auth.uid()
$$;

create or replace function meu_treinador_aluno() returns uuid
language sql stable security definer set search_path = public as $$
  select treinador_id from alunos where user_id = auth.uid()
$$;

-- Aceitar convite: liga o login atual ao aluno do convite. Uso único, vale 7 dias.
create or replace function aceitar_convite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c convites;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select * into c from convites where token = p_token for update;
  if not found then raise exception 'Convite inválido'; end if;
  if c.usado_em is not null then raise exception 'Convite já usado'; end if;
  if c.expira_em < now() then raise exception 'Convite expirado'; end if;
  update alunos set user_id = auth.uid() where id = c.aluno_id and user_id is null;
  if not found then raise exception 'Este aluno já tem acesso'; end if;
  update convites set usado_em = now() where id = c.id;
  return c.aluno_id;
end $$;

-- Excluir minha conta e meus dados (exigência das lojas e da LGPD).
create or replace function excluir_meus_dados() returns void
language plpgsql security definer set search_path = public as $$
declare a uuid := meu_aluno();
begin
  if a is null then raise exception 'Sem aluno vinculado'; end if;
  delete from alunos where id = a;            -- apaga check-ins, treinos, pedidos etc. em cascata
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- Regras de acesso (Row Level Security) ----------
alter table treinadores enable row level security;
alter table config_treinador enable row level security;
alter table coaches enable row level security;
alter table alunos enable row level security;
alter table notas_coach enable row level security;
alter table convites enable row level security;
alter table checkins enable row level security;
alter table treinos enable row level security;
alter table pedidos enable row level security;
alter table pagamentos enable row level security;
alter table consentimentos enable row level security;

-- Treinador e configuração: coach e alunos daquele treinador leem; só o coach altera.
create policy ler_treinador on treinadores for select using (id in (meu_treinador_coach(), meu_treinador_aluno()));
create policy ler_config on config_treinador for select using (treinador_id in (meu_treinador_coach(), meu_treinador_aluno()));
create policy coach_config on config_treinador for update using (treinador_id = meu_treinador_coach());
create policy ver_coaches on coaches for select using (treinador_id = meu_treinador_coach() or user_id = auth.uid());

-- Alunos: coach faz tudo nos seus; aluno só lê o próprio cadastro.
create policy coach_alunos on alunos for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy aluno_se_ve on alunos for select using (user_id = auth.uid());

-- Notas e convites: só coach.
create policy coach_notas on notas_coach for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy coach_convites on convites for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());

-- Check-ins: aluno cria e lê os próprios (não altera a resposta do coach); coach lê e responde.
create policy coach_checkins on checkins for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy aluno_le_checkins on checkins for select using (aluno_id = meu_aluno());
create policy aluno_cria_checkin on checkins for insert with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno() and resposta_coach is null);

-- Treinos ("Treinei hoje"): aluno cria e lê os próprios.
create policy coach_treinos on treinos for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy aluno_treinos_ler on treinos for select using (aluno_id = meu_aluno());
create policy aluno_treinos_criar on treinos for insert with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());

-- Pedidos: aluno cria e lê os próprios; coach gerencia.
create policy coach_pedidos on pedidos for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy aluno_pedidos_ler on pedidos for select using (aluno_id = meu_aluno());
create policy aluno_pedidos_criar on pedidos for insert with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno() and status = 'pendente');

-- Pagamentos: só coach registra; aluno vê os próprios.
create policy coach_pagamentos on pagamentos for all using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());
create policy aluno_pagamentos on pagamentos for select using (aluno_id = meu_aluno());

-- Consentimentos: aluno registra o próprio aceite; coach consulta.
create policy coach_consent on consentimentos for select using (treinador_id = meu_treinador_coach());
create policy aluno_consent_ler on consentimentos for select using (aluno_id = meu_aluno());
create policy aluno_consent_criar on consentimentos for insert with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());

-- ---------- Dados iniciais da GT ----------
-- Depois de rodar, crie o login do Gabriel e da Thaila em Authentication > Users
-- e ligue cada um como coach com o comando do arquivo 0002_coaches.sql.
insert into treinadores (id, nome) values ('00000000-0000-0000-0000-00000000a001', 'GT Brandt Team');
insert into config_treinador (treinador_id) values ('00000000-0000-0000-0000-00000000a001');
