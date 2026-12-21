// App GT · Edge Function: excluir minha conta e meus dados (LGPD)
// Publicar com: supabase functions deploy excluir-conta
// A service_role existe SÓ aqui dentro (variável do servidor Supabase), nunca no app.
// Fluxo: identifica a aluna pelo login dela, apaga as fotos do Storage,
// apaga a linha em `alunos` (o resto cai em cascata) e apaga o login.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const BUCKET = 'fotos-avaliacao';

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ erro: 'Método não permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !serviceRole) return json({ erro: 'Servidor não configurado' }, 500);

  const autorizacao = req.headers.get('Authorization') ?? '';
  if (!autorizacao) return json({ erro: 'Faça login primeiro' }, 401);

  let corpo: { confirmar?: string } = {};
  try { corpo = await req.json(); } catch { /* corpo vazio cai na confirmação abaixo */ }
  if (corpo.confirmar !== 'EXCLUIR') return json({ erro: 'Confirmação ausente' }, 400);

  // Quem está pedindo: o login da própria aluna (chave anon + token dela).
  const comoAluna = createClient(url, anon, { global: { headers: { Authorization: autorizacao } } });
  const { data: quem, error: erroQuem } = await comoAluna.auth.getUser();
  if (erroQuem || !quem.user) return json({ erro: 'Login inválido' }, 401);
  const userId = quem.user.id;

  const admin = createClient(url, serviceRole);

  const { data: aluno, error: erroAluno } = await admin
    .from('alunos').select('id,treinador_id').eq('user_id', userId).maybeSingle();
  if (erroAluno) return json({ erro: 'Não consegui localizar seu cadastro' }, 500);
  if (!aluno) return json({ erro: 'Sem aluno vinculado a este login' }, 404);

  // 1) Fotos do Storage: pasta <treinador_id>/<aluno_id>/<envio_id>/...
  const prefixo = `${aluno.treinador_id}/${aluno.id}`;
  const caminhos: string[] = [];
  const { data: envios } = await admin.storage.from(BUCKET).list(prefixo, { limit: 1000 });
  for (const envio of envios ?? []) {
    const { data: arquivos } = await admin.storage.from(BUCKET).list(`${prefixo}/${envio.name}`, { limit: 100 });
    for (const arquivo of arquivos ?? []) caminhos.push(`${prefixo}/${envio.name}/${arquivo.name}`);
  }
  if (caminhos.length) {
    const { error } = await admin.storage.from(BUCKET).remove(caminhos);
    if (error) return json({ erro: 'Não consegui apagar suas fotos. Nada foi excluído ainda.' }, 500);
  }

  // 2) Dados: apagar o aluno derruba checkins, treinos, pedidos, fotos (linhas),
  //    etapas, SOS, pagamentos, consentimentos, preferências e tokens em cascata.
  const { error: erroDelete } = await admin.from('alunos').delete().eq('id', aluno.id);
  if (erroDelete) return json({ erro: 'Não consegui apagar seus dados. Fale com a equipe.' }, 500);

  // 3) Login.
  const { error: erroAuth } = await admin.auth.admin.deleteUser(userId);
  if (erroAuth) return json({ erro: 'Dados apagados, mas o login não foi removido. Fale com a equipe.' }, 500);

  return json({ ok: true, fotos_apagadas: caminhos.length });
});
