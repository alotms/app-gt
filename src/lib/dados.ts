// Camada de dados do app do aluno.
// Com o .env preenchido, fala com o Supabase. Sem ele, roda em modo demonstração com dados de exemplo em memória.
import { supabase } from './supabase.ts';
import { hojeLocal, somarDias, type Data, type Plano, type Tema, type RegraNivel, NIVEIS_PADRAO } from '../regras/regras.ts';

export interface Aluno {
  id: string; treinador_id: string; nome: string; tema: Tema; plano: Plano; dia_vencimento: number;
  inicio: Data; fim_plano: Data | null; pago_ate: Data | null; status: 'ativa' | 'pausada' | 'cancelada';
}
export interface Checkin {
  data: Data; treino: number; dieta: number; sono: number | null; energia: number | null;
  peso: number | null; treinos_semana: number | null; texto: string | null; resposta_coach?: string | null;
}
export interface Config { whatsapp: string | null; niveis: RegraNivel[]; lema: string; versao_termo: string }
export type NovoCheckin = Omit<Checkin, 'data' | 'resposta_coach'>;

export class ErroApp extends Error {}

// ---------- Modo demonstração ----------
function demoInicial() {
  const hoje = hojeLocal();
  const checkins: Checkin[] = [];
  for (let w = 11; w >= 0; w--) {
    if (w === 7) continue;
    const base = somarDias(hoje, -w * 7 - 6);
    const n = w === 3 || w === 0 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      checkins.push({ data: somarDias(base, k * 3), treino: 7 + ((w + k) % 3), dieta: 6 + ((w * 2 + k) % 3), sono: 7, energia: 7, peso: Number((71.4 - (11 - w) * 0.32).toFixed(1)), treinos_semana: 4, texto: null });
    }
  }
  return {
    logado: false,
    coach: false,
    consentiu: false,
    aluno: { id: 'demo', treinador_id: 'gt', nome: 'Ana Exemplo', tema: 'ela' as Tema, plano: 'trimestral' as Plano, dia_vencimento: 10, inicio: somarDias(hoje, -155), fim_plano: somarDias(hoje, 8), pago_ate: somarDias(hoje, 20), status: 'ativa' as const },
    checkins,
    treinos: [] as Data[],
    envios: [] as EnvioFotos[],
  };
}
const demo = demoInicial();

// ---------- API ----------
export async function estaLogado(): Promise<boolean> {
  if (!supabase) return demo.logado;
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

export async function enviarCodigo(email: string): Promise<void> {
  if (!supabase) { demo.logado = false; return; }
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw new ErroApp('Não consegui enviar o código. Confira o e-mail e tente de novo.');
}

export async function confirmarCodigo(email: string, codigo: string): Promise<void> {
  if (!supabase) { demo.logado = true; return; }
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: 'email' });
  if (error) throw new ErroApp('Código incorreto ou expirado.');
}

export async function aceitarConvite(token: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('aceitar_convite', { p_token: token });
  if (error) throw new ErroApp(error.message || 'Convite inválido.');
}

export async function sair(): Promise<void> {
  if (!supabase) { demo.logado = false; demo.coach = false; return; }
  await supabase.auth.signOut();
}

/** Cadastro do aluno logado. null = login sem aluno vinculado (falta aceitar o convite). */
export async function meuAluno(): Promise<Aluno | null> {
  if (!supabase) return demo.aluno;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await supabase.from('alunos')
    .select('id,treinador_id,nome,tema,plano,dia_vencimento,inicio,fim_plano,pago_ate,status')
    .eq('user_id', u.user.id).maybeSingle();
  if (error) throw new ErroApp('Não consegui carregar seu cadastro.');
  return data as Aluno | null;
}

export async function minhaConfig(treinadorId: string): Promise<Config> {
  const padrao: Config = { whatsapp: null, niveis: NIVEIS_PADRAO, lema: 'Um dia sim. Dois nunca.', versao_termo: '2027-01' };
  if (!supabase) return padrao;
  const { data } = await supabase.from('config_treinador').select('whatsapp,niveis,lema,versao_termo').eq('treinador_id', treinadorId).maybeSingle();
  return data ? { ...padrao, ...data } as Config : padrao;
}

export async function meusCheckins(alunoId: string): Promise<Checkin[]> {
  if (!supabase) return [...demo.checkins].sort((a, b) => b.data.localeCompare(a.data));
  const { data, error } = await supabase.from('checkins')
    .select('data,treino,dieta,sono,energia,peso,treinos_semana,texto,resposta_coach')
    .eq('aluno_id', alunoId).order('data', { ascending: false }).limit(200);
  if (error) throw new ErroApp('Não consegui carregar seus Feedback Days.');
  return (data ?? []) as Checkin[];
}

export async function enviarCheckin(aluno: Aluno, c: NovoCheckin): Promise<void> {
  const data = hojeLocal();
  if (!supabase) {
    demo.checkins = demo.checkins.filter(x => x.data !== data).concat({ ...c, data });
    return;
  }
  const { error } = await supabase.from('checkins').insert({ ...c, data, aluno_id: aluno.id, treinador_id: aluno.treinador_id });
  if (error) {
    if (error.code === '23505') throw new ErroApp('Você já enviou o Feedback Day de hoje.');
    throw new ErroApp('Não consegui enviar. Verifique a internet e tente de novo.');
  }
}

export async function meusTreinos(alunoId: string): Promise<Data[]> {
  if (!supabase) return [...demo.treinos];
  const { data } = await supabase.from('treinos').select('data').eq('aluno_id', alunoId).order('data', { ascending: false }).limit(400);
  return (data ?? []).map((r: { data: Data }) => r.data);
}

/** "Treinei hoje": um por dia. Retorna false se já estava marcado. */
export async function marcarTreinoHoje(aluno: Aluno): Promise<boolean> {
  const data = hojeLocal();
  if (!supabase) {
    if (demo.treinos.includes(data)) return false;
    demo.treinos.push(data);
    return true;
  }
  const { error } = await supabase.from('treinos').insert({ data, aluno_id: aluno.id, treinador_id: aluno.treinador_id });
  if (error?.code === '23505') return false;
  if (error) throw new ErroApp('Não consegui marcar o treino.');
  return true;
}

export async function jaConsentiu(aluno: Aluno, versao: string): Promise<boolean> {
  if (!supabase) return demo.consentiu;
  const { data } = await supabase.from('consentimentos').select('id').eq('aluno_id', aluno.id).eq('versao_termo', versao).limit(1);
  return !!data?.length;
}

export async function registrarConsentimento(aluno: Aluno, versao: string): Promise<void> {
  if (!supabase) { demo.consentiu = true; return; }
  const { error } = await supabase.from('consentimentos').insert({ aluno_id: aluno.id, treinador_id: aluno.treinador_id, versao_termo: versao });
  if (error) throw new ErroApp('Não consegui registrar seu aceite.');
}

/** Só no modo demonstração: alterna Ela/Ele para testar os dois temas. */
export function demoTrocarTema(): void {
  demo.aluno = { ...demo.aluno, tema: demo.aluno.tema === 'ela' ? 'ele' : 'ela', nome: demo.aluno.tema === 'ela' ? 'Lucas Exemplo' : 'Ana Exemplo' };
}

// ---------- Fotos para atualização do protocolo ----------
export type Pose = 'frente' | 'lado' | 'costas';
export const POSES: Pose[] = ['frente', 'lado', 'costas'];
export interface FotoEscolhida { uri: string; mimeType?: string | null }
export interface EnvioFotos { id: string; data: Data; peso: number | null; observacao: string | null; status: 'pendente' | 'avaliado'; resposta_coach: string | null }

const BUCKET = 'fotos-avaliacao';
const novoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export async function meusEnviosFotos(alunoId: string): Promise<EnvioFotos[]> {
  if (!supabase) return [...demo.envios].reverse();
  const { data, error } = await supabase.from('envios_fotos')
    .select('id,data,peso,observacao,status,resposta_coach').eq('aluno_id', alunoId).order('criado_em', { ascending: false }).limit(24);
  if (error) throw new ErroApp('Não consegui carregar seus envios de fotos.');
  return (data ?? []) as EnvioFotos[];
}

/** Sobe as 3 fotos para a pasta privada do aluno e registra o envio. Se algo falhar, apaga o que subiu. */
export async function enviarFotos(aluno: Aluno, fotos: Record<Pose, FotoEscolhida>, peso: number | null, observacao: string | null): Promise<void> {
  const envioId = novoId();
  if (!supabase) {
    demo.envios.push({ id: envioId, data: hojeLocal(), peso, observacao, status: 'pendente', resposta_coach: null });
    return;
  }
  const caminhos = {} as Record<Pose, string>;
  try {
    for (const pose of POSES) {
      const f = fotos[pose];
      const tipo = f.mimeType && f.mimeType.startsWith('image/') ? f.mimeType : 'image/jpeg';
      const ext = tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : tipo === 'image/heic' ? 'heic' : 'jpg';
      const caminho = `${aluno.treinador_id}/${aluno.id}/${envioId}/${pose}.${ext}`;
      const bytes = await (await fetch(f.uri)).arrayBuffer();
      const { error } = await supabase.storage.from(BUCKET).upload(caminho, bytes, { contentType: tipo, upsert: false });
      if (error) throw error;
      caminhos[pose] = caminho;
    }
    const { error } = await supabase.from('envios_fotos').insert({
      treinador_id: aluno.treinador_id, aluno_id: aluno.id, data: hojeLocal(), peso, observacao,
      foto_frente: caminhos.frente, foto_lado: caminhos.lado, foto_costas: caminhos.costas, autorizou: true,
    });
    if (error) throw error;
  } catch {
    const enviados = Object.values(caminhos);
    if (enviados.length) await supabase.storage.from(BUCKET).remove(enviados);
    throw new ErroApp('Não consegui enviar as fotos. Verifique a internet e tente de novo.');
  }
}

// ---------- Coach ----------
/** true se o login atual é de um coach (Gabriel, Thaila). */
export async function souCoach(): Promise<boolean> {
  if (!supabase) return demo.coach;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { data } = await supabase.from('coaches').select('user_id').eq('user_id', u.user.id).maybeSingle();
  return !!data;
}

/** Só no modo demonstração: entra direto no painel do coach. */
export function demoEntrarComoCoach(): void { demo.logado = true; demo.coach = true; }

/** Links temporários (1 hora) das fotos do último envio do aluno, para usar como foto guia. */
export async function ultimasFotos(alunoId: string): Promise<Record<Pose, string | null> | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('envios_fotos').select('foto_frente,foto_lado,foto_costas')
    .eq('aluno_id', alunoId).order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;
  const caminhos = [data.foto_frente, data.foto_lado, data.foto_costas] as string[];
  const { data: urls } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 3600);
  const u = (i: number) => urls?.find(x => x.path === caminhos[i])?.signedUrl ?? null;
  return { frente: u(0), lado: u(1), costas: u(2) };
}
