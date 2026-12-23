-- App GT · correções da auditoria de 23/12/2026
-- Rode no SQL Editor do Supabase, no projeto AppGT (confira "AppGT" no topo da tela,
-- não confundir com o projeto do AT Lab), depois do 0007. Pode rodar mais de uma vez.

-- ---------- 1) Termo novo: força novo aceite de todas as alunas ----------
update config_treinador set versao_termo = '2026-12' where versao_termo <> '2026-12';

-- ---------- 2) Revogação de consentimento ----------
alter table consentimentos add column if not exists revogado_em timestamptz;

drop policy if exists aluno_consent_revogar on consentimentos;
create policy aluno_consent_revogar on consentimentos for update
  using (aluno_id = meu_aluno())
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno());

-- Aluna ativa e com consentimento vigente (usado nas policies de escrita).
create or replace function meu_aluno_pode_escrever() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from alunos a
    where a.id = meu_aluno() and a.status = 'ativa'
      and exists (
        select 1 from consentimentos c
        join config_treinador cfg on cfg.treinador_id = a.treinador_id
        where c.aluno_id = a.id and c.versao_termo = cfg.versao_termo and c.revogado_em is null
      )
  )
$$;

-- Escrita da aluna exige status ativa + consentimento vigente.
drop policy if exists aluno_cria_checkin on checkins;
create policy aluno_cria_checkin on checkins for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
    and resposta_coach is null and meu_aluno_pode_escrever());

drop policy if exists aluno_treinos_criar on treinos;
create policy aluno_treinos_criar on treinos for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
    and meu_aluno_pode_escrever());

drop policy if exists aluno_pedidos_criar on pedidos;
create policy aluno_pedidos_criar on pedidos for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
    and status = 'pendente' and meu_aluno_pode_escrever());

drop policy if exists aluno_envios_criar on envios_fotos;
create policy aluno_envios_criar on envios_fotos for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
    and status = 'pendente' and resposta_coach is null and meu_aluno_pode_escrever());

drop policy if exists aluno_sos_criar on protocolos_sos;
create policy aluno_sos_criar on protocolos_sos for insert
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
    and meu_aluno_pode_escrever());

drop policy if exists aluno_sos_atualizar on protocolos_sos;
create policy aluno_sos_atualizar on protocolos_sos for update
  using (aluno_id = meu_aluno())
  with check (aluno_id = meu_aluno() and treinador_id = meu_treinador_aluno()
    and meu_aluno_pode_escrever());

drop policy if exists fotos_aluno_enviar on storage.objects;
create policy fotos_aluno_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'fotos-avaliacao'
  and (storage.foldername(name))[1] = meu_treinador_aluno()::text
  and (storage.foldername(name))[2] = meu_aluno()::text
  and meu_aluno_pode_escrever()
);

-- Aluna apaga as próprias fotos (rollback de envio incompleto e limpeza).
drop policy if exists fotos_aluno_apagar on storage.objects;
create policy fotos_aluno_apagar on storage.objects for delete to authenticated using (
  bucket_id = 'fotos-avaliacao'
  and (storage.foldername(name))[2] = meu_aluno()::text
);

-- ---------- 3) Desconto: motivo/obs internos nunca chegam à aluna ----------
drop policy if exists aluno_desconto_ler on descontos_aluno;

create or replace function meu_desconto()
returns table (id uuid, aluno_id uuid, tipo text, valor numeric, validade date)
language sql stable security definer set search_path = public as $$
  select d.id, d.aluno_id, d.tipo, d.valor, d.validade
  from descontos_aluno d
  where d.aluno_id = meu_aluno()
$$;

-- ---------- 4) Renovação: aluna vê só quais planos aparecem, sem preços ----------
create or replace function planos_renovacao()
returns table (plano text, aparece_renovacao boolean)
language sql stable security definer set search_path = public as $$
  select p.plano, p.aparece_renovacao
  from planos_config p
  where p.treinador_id = meu_treinador_aluno()
$$;

revoke all on function meu_desconto() from public;
revoke all on function planos_renovacao() from public;
revoke all on function meu_aluno_pode_escrever() from public;
grant execute on function meu_desconto() to authenticated;
grant execute on function planos_renovacao() to authenticated;
grant execute on function meu_aluno_pode_escrever() to authenticated;

-- ---------- 5) Peso em faixa válida ----------
do $$ begin
  alter table checkins add constraint checkins_peso_faixa
    check (peso is null or (peso >= 30 and peso <= 300));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table envios_fotos add constraint envios_fotos_peso_faixa
    check (peso is null or (peso >= 30 and peso <= 300));
exception when duplicate_object then null; end $$;

-- ---------- 6) Convite confere o e-mail e invalida os demais ao aceitar ----------
create or replace function aceitar_convite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  c convites;
  email_aluno text;
  email_login text;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select * into c from convites where token = p_token for update;
  if not found then raise exception 'Convite inválido'; end if;
  if c.usado_em is not null then raise exception 'Convite já usado'; end if;
  if c.expira_em < now() then raise exception 'Convite expirado'; end if;
  select email into email_aluno from alunos where id = c.aluno_id;
  select email into email_login from auth.users where id = auth.uid();
  if email_aluno is not null and email_login is not null
     and lower(email_aluno) <> lower(email_login) then
    raise exception 'Este convite é para outro e-mail. Entre com o e-mail cadastrado na GT.';
  end if;
  update alunos set user_id = auth.uid() where id = c.aluno_id and user_id is null;
  if not found then raise exception 'Este aluno já tem acesso'; end if;
  update convites set usado_em = now() where id = c.id;
  delete from convites where aluno_id = c.aluno_id and usado_em is null;
  return c.aluno_id;
end $$;
