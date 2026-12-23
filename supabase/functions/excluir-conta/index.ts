// App GT · Edge Function: excluir minha conta e meus dados (LGPD)
// Publicar com: supabase functions deploy excluir-conta
// (ou pelo painel do Supabase, no projeto AppGT: Edge Functions > Deploy new function > colar este arquivo)
// A service_role existe SÓ aqui dentro (variável do servidor Supabase), nunca no app.
// Fluxo: identifica a aluna pelo login dela, apaga as fotos do Storage,
// apaga a linha em `alunos` (o resto cai em cascata) e apaga o login.
// Se qualquer listagem/remoção de fotos falhar, nada é excluído e o erro volta claro.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const BUCKET = 'fotos-avaliacao';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Método não permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !serviceRole) return json({ erro: 'Servidor não configurado. Nada foi excluído.' }, 500);

  const autorizacao = req.headers.get('Authorization') ?? '';
  if (!autorizacao) return json({ erro: 'Faça login primeiro' }, 401);

  let corpo: { confirmar?: string } = {};
  try { corpo = await req.json(); } catch { /* corpo vazio cai na confirmação abaixo */ }
  if (corpo.confirmar !== 'EXCLUIR') return json({ erro: 'Confirmação ausente' }, 400);

  const comoAluna = createClient(url, anon, { global: { headers: { Authorization: autorizacao } } });
  const { data: quem, error: erroQuem } = await comoAluna.auth.getUser();
  if (erroQuem || !quem.user) return json({ erro: 'Login inválido' }, 401);
  const userId = quem.user.id;

  const admin = createClient(url, serviceRole);

  const { data: coach, error: erroCoach } = await admin
    .from('coaches').select('user_id').eq('user_id', userId).maybeSingle();
  if (erroCoach) return json({ erro: 'Não consegui verificar seu acesso. Nada foi excluído.' }, 500);
  if (coach) return json({ erro: 'Este login é de coach e não é excluído por aqui. Fale com a equipe.' }, 403);

  const { data: aluno, error: erroAluno } = await admin
    .from('alunos').select('id,treinador_id').eq('user_id', userId).maybeSingle();
  if (erroAluno) return json({ erro: 'Não consegui localizar seu cadastro. Nada foi excluído.' }, 500);

  let fotosApagadas = 0;
  if (aluno) {
    const prefixo = `${aluno.treinador_id}/${aluno.id}`;
    const caminhos: string[] = [];
    const { data: envios, error: erroLista } = await admin.storage.from(BUCKET).list(prefixo, { limit: 1000 });
    if (erroLista) return json({ erro: 'Não consegui listar suas fotos. Nada foi excluído ainda.' }, 500);
    for (const envio of envios ?? []) {
      if (!envio.name) continue;
      const { data: arquivos, error: erroArquivos } = await admin.storage
        .from(BUCKET).list(`${prefixo}/${envio.name}`, { limit: 1000 });
      if (erroArquivos) return json({ erro: 'Não consegui listar suas fotos. Nada foi excluído ainda.' }, 500);
      for (const arquivo of arquivos ?? []) {
        if (arquivo.name) caminhos.push(`${prefixo}/${envio.name}/${arquivo.name}`);
      }
    }
    for (let i = 0; i < caminhos.length; i += 100) {
      const lote = caminhos.slice(i, i + 100);
      const { data: removidas, error } = await admin.storage.from(BUCKET).remove(lote);
      if (error || (removidas?.length ?? 0) < lote.length) {
        return json({ erro: 'Não consegui apagar todas as suas fotos. Nada dos seus dados foi excluído ainda.' }, 500);
      }
      fotosApagadas += lote.length;
    }

    const { data: apagado, error: erroDelete } = await admin
      .from('alunos').delete().eq('id', aluno.id).select('id');
    if (erroDelete || !apagado?.length) {
      return json({ erro: 'Suas fotos foram apagadas, mas os dados não. Fale com a equipe para concluir a exclusão.' }, 500);
    }
  }

  const { error: erroAuth } = await admin.auth.admin.deleteUser(userId);
  if (erroAuth) return json({ erro: 'Dados apagados, mas o login não foi removido. Fale com a equipe.' }, 500);

  return json({ ok: true, fotos_apagadas: fotosApagadas });
});
