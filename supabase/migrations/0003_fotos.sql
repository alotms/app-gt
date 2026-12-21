-- App GT · fotos para atualização do protocolo
-- Rode no SQL Editor do Supabase depois do 0001 e do 0002.
-- As fotos ficam num "bucket" PRIVADO do Supabase Storage, numa pasta por treinador e por aluno:
--   fotos-avaliacao/<treinador_id>/<aluno_id>/<envio_id>/frente.jpg (lado.jpg, costas.jpg)
-- Ninguém acessa por link público: o app gera links temporários só para quem tem permissão.

-- Bucket privado, só imagens, até 10 MB por foto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-avaliacao', 'fotos-avaliacao', false, 10485760, array['image/jpeg','image/png','image/heic','image/webp'])
on conflict (id) do nothing;

-- Cada envio (3 fotos + peso + observação) é uma linha.
create table envios_fotos (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references treinadores(id) on delete cascade,
  aluno_id uuid not null references alunos(id) on delete cascade,
  data date not null default current_date,
  peso numeric(5,1),
  observacao text,
  foto_frente text not null,     -- caminho dentro do bucket
  foto_lado text not null,
  foto_costas text not null,
  autorizou boolean not null check (autorizou),   -- aceite da aluna para a equipe ver as fotos
  status text not null default 'pendente' check (status in ('pendente','avaliado')),
  resposta_coach text,
  avaliado_em timestamptz,
  criado_em timestamptz not null default now()
);
create index on envios_fotos (aluno_id, data desc);
create index on envios_fotos (treinador_id, status);

alter table envios_fotos enable row level security;

-- Aluno: cria e vê os próprios envios (não marca como avaliado nem escreve a resposta do coach).
create policy aluno_envios_ler on envios_fotos for select using (aluno_id = meu_aluno());
create policy aluno_envios_criar on envios_fotos for insert with check (
  aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
  and status = 'pendente' and resposta_coach is null
);
-- Coach: vê, responde e marca como avaliado os envios dos seus alunos.
create policy coach_envios on envios_fotos for all
  using (treinador_id = meu_treinador_coach()) with check (treinador_id = meu_treinador_coach());

-- ---------- Regras de acesso aos arquivos ----------
-- O aluno só grava e lê dentro da própria pasta: <seu treinador>/<seu id>/...
create policy fotos_aluno_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'fotos-avaliacao'
  and (storage.foldername(name))[1] = meu_treinador_aluno()::text
  and (storage.foldername(name))[2] = meu_aluno()::text
);
create policy fotos_aluno_ver on storage.objects for select to authenticated using (
  bucket_id = 'fotos-avaliacao'
  and (storage.foldername(name))[2] = meu_aluno()::text
);
-- O coach vê e apaga as fotos dos alunos do seu treinador.
create policy fotos_coach_ver on storage.objects for select to authenticated using (
  bucket_id = 'fotos-avaliacao' and (storage.foldername(name))[1] = meu_treinador_coach()::text
);
create policy fotos_coach_apagar on storage.objects for delete to authenticated using (
  bucket_id = 'fotos-avaliacao' and (storage.foldername(name))[1] = meu_treinador_coach()::text
);
