// Camada de dados do app do aluno.
// Com o .env preenchido, fala com o Supabase. Sem ele, roda em modo demonstração com dados de exemplo em memória.
import { supabase } from './supabase.ts';
import { hojeLocal, somarDias, type Data, type Plano, type Tema, type RegraNivel, type Etapa, type NivelId, NIVEIS_PADRAO } from '../regras/regras.ts';

export interface Aluno {
  id: string; treinador_id: string; nome: string; tema: Tema; plano: Plano; dia_vencimento: number;
  inicio: Data; fim_plano: Data | null; pago_ate: Data | null; status: 'ativa' | 'pausada' | 'cancelada';
}
export interface Checkin {
  data: Data; treino: number; dieta: number; sono: number | null; energia: number | null;
  peso: number | null; treinos_semana: number | null; texto: string | null; resposta_coach?: string | null;
}
export type BeneficiosNiveis = Record<NivelId, string[]>;
export interface Config {
  whatsapp: string | null; niveis: RegraNivel[]; lema: string; versao_termo: string;
  mostrar_calorias: boolean; beneficios: BeneficiosNiveis;
}
export interface DescontoAluno { id: string; aluno_id: string; tipo: 'pct' | 'rs'; valor: number; motivo: string | null; obs: string | null; validade: Data | null }
/** WhatsApp oficial da GT (o mesmo da landing), sem o 9. A config do treinador pode trocar depois. */
export const WHATSAPP_GT_PADRAO = '556781092732';
export type TipoPedido = 'sos' | 'conversa' | 'aula' | 'avaliacao' | 'renovacao';
export interface PagamentoAluno { id: string; data: Data; competencia: Data | null }
export interface PedidoAluno { id: string; tipo: TipoPedido; opcoes: Record<string, string | string[]>; texto: string | null; status: 'pendente' | 'agendado' | 'resolvido'; criado_em: string }
export type CenarioSos = 'viagem' | 'festa' | 'tpm' | 'corrida' | 'doente' | 'ansiedade';
export interface ProtocoloSos { id: string; cenario: CenarioSos; inicio: Data; dias_feitos: number[]; concluido_em: string | null; criado_em: string }
export type NovoCheckin = Omit<Checkin, 'data' | 'resposta_coach'>;

export class ErroApp extends Error {}

// ---------- Modo demonstração ----------
function demoInicial() {
  const hoje = hojeLocal();
  const checkins: Checkin[] = [];
  for (let w = 21; w >= 0; w--) {
    if (w === 7) continue; // semana sem feedback: a sequência atual é de 7 semanas
    const base = somarDias(hoje, -w * 7 - 6);
    const n = w === 3 || w === 0 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      checkins.push({ data: somarDias(base, k * 3), treino: 7 + ((w + k) % 3), dieta: 6 + ((w * 2 + k) % 3), sono: 7, energia: 7, peso: Number((73 - (21 - w) * 0.24).toFixed(1)), treinos_semana: 4, texto: null });
    }
  }
  return {
    logado: false,
    coach: false,
    config: { whatsapp: WHATSAPP_GT_PADRAO, niveis: NIVEIS_PADRAO, lema: 'Um dia sim. Dois nunca.', versao_termo: '2027-01', mostrar_calorias: true, beneficios: { entrada: [], preto: [], fosco: [] } } as Config,
    consentiu: false,
    aluno: { id: 'demo', treinador_id: 'gt', nome: 'Ana Exemplo', tema: 'ela' as Tema, plano: 'trimestral' as Plano, dia_vencimento: 10, inicio: somarDias(hoje, -155), fim_plano: somarDias(hoje, 8), pago_ate: somarDias(hoje, 20), status: 'ativa' as const },
    checkins,
    treinos: [] as Data[],
    pedidos: [] as PedidoAluno[],
    descontos: [
      { id: 'demo-d1', aluno_id: 'a3', tipo: 'pct' as const, valor: 10, motivo: 'Fidelidade', obs: 'Aluna há mais de 9 meses', validade: null },
      { id: 'demo-d2', aluno_id: 'a4', tipo: 'rs' as const, valor: 50, motivo: 'Indicação', obs: 'Indicou 2 amigas', validade: somarDias(hoje, 40) },
    ] as DescontoAluno[],
    protocolosSos: [] as ProtocoloSos[],
    prefsNotificacao: { ativo: true, dias: [2, 5], hora: 19, minuto: 0 } as PreferenciasNotificacao,
    tokenPush: null as string | null,
    pagamentos: [
      { id: 'demo-p1', data: somarDias(hoje, -80), competencia: somarDias(hoje, -80) },
      { id: 'demo-p2', data: somarDias(hoje, -50), competencia: somarDias(hoje, -50) },
      { id: 'demo-p3', data: somarDias(hoje, -20), competencia: somarDias(hoje, -20) },
    ] as PagamentoAluno[],
    envios: [
      { id: 'demo-e1', data: somarDias(hoje, -150), peso: 73, observacao: null, status: 'avaliado' as const, resposta_coach: 'Ponto de partida registrado.' },
      { id: 'demo-e2', data: somarDias(hoje, -35), peso: 69.2, observacao: null, status: 'avaliado' as const, resposta_coach: 'Ótima evolução. Novo ajuste de calorias.' },
      { id: 'demo-e3', data: somarDias(hoje, -1), peso: 67.9, observacao: 'Sinto que a cintura afinou.', status: 'pendente' as const, resposta_coach: null },
    ] as EnvioFotos[],
    etapas: [
      { id: 'demo-t1', nome: 'Adaptação', inicio: somarDias(hoje, -150), objetivo: 'manutencao' as const, calorias: 1900, proteina_g: 120, carbo_g: 210, gordura_g: 60, foco_treino: 'Técnica e base, 4x por semana', nota_para_aluno: 'Fase para aprender os exercícios e acertar a rotina.' },
      { id: 'demo-t2', nome: 'Déficit 1', inicio: somarDias(hoje, -84), objetivo: 'deficit' as const, calorias: 1650, proteina_g: 130, carbo_g: 160, gordura_g: 55, foco_treino: 'Glúteo e posterior, 5x por semana', nota_para_aluno: 'Início do déficit, mantendo a força.' },
      { id: 'demo-t3', nome: 'Déficit 2', inicio: somarDias(hoje, -35), objetivo: 'deficit' as const, calorias: 1550, proteina_g: 135, carbo_g: 140, gordura_g: 50, foco_treino: 'Força e cardio zona 2', nota_para_aluno: 'Ajuste fino depois da avaliação por fotos.' },
    ] as EtapaAluno[],
  };
}
const demo = demoInicial();

// ---------- API ----------
export async function estaLogado(): Promise<boolean> {
  if (!supabase) return demo.logado;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new ErroApp('Não consegui verificar seu login. Verifique a internet e tente de novo.');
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

export const CONFIG_PADRAO: Config = {
  whatsapp: WHATSAPP_GT_PADRAO, niveis: NIVEIS_PADRAO, lema: 'Um dia sim. Dois nunca.',
  versao_termo: '2026-12', mostrar_calorias: true,
  // Sem benefício salvo pelo coach, nenhum benefício é prometido à aluna.
  beneficios: { entrada: [], preto: [], fosco: [] },
};

/** Níveis vindos do banco, validados: json malformado cai no padrão em vez de quebrar a tela. */
export function niveisValidos(bruto: unknown): RegraNivel[] {
  if (!Array.isArray(bruto)) return NIVEIS_PADRAO;
  const ids: NivelId[] = ['entrada', 'preto', 'fosco'];
  const limpos = bruto.filter((n): n is RegraNivel => !!n && typeof n === 'object'
    && ids.includes((n as RegraNivel).id)
    && Number.isFinite((n as RegraNivel).meses) && (n as RegraNivel).meses >= 0
    && Number.isFinite((n as RegraNivel).taxa) && (n as RegraNivel).taxa >= 0 && (n as RegraNivel).taxa <= 1);
  const unicos = ids.map(id => limpos.find(n => n.id === id)).filter((n): n is RegraNivel => !!n);
  return unicos.length === 3 ? unicos : NIVEIS_PADRAO;
}

export function beneficiosValidos(bruto: unknown): BeneficiosNiveis {
  const ben = (bruto ?? {}) as Partial<BeneficiosNiveis>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []);
  return { entrada: lista(ben.entrada), preto: lista(ben.preto), fosco: lista(ben.fosco) };
}

/** Config como a aluna lê (whatsapp, calorias, benefícios). Preços de planos NÃO ficam aqui: são coach-only. */
export async function minhaConfig(treinadorId: string): Promise<Config> {
  if (!supabase) return demo.config;
  const { data, error } = await supabase.from('config_treinador')
    .select('whatsapp,niveis,lema,versao_termo,mostrar_calorias,beneficios').eq('treinador_id', treinadorId).maybeSingle();
  if (error) throw new ErroApp('Não consegui carregar as configurações da GT. Verifique a internet e tente de novo.');
  if (!data) return CONFIG_PADRAO;
  return {
    whatsapp: data.whatsapp || WHATSAPP_GT_PADRAO,
    niveis: niveisValidos(data.niveis),
    lema: typeof data.lema === 'string' && data.lema ? data.lema : CONFIG_PADRAO.lema,
    versao_termo: typeof data.versao_termo === 'string' && data.versao_termo ? data.versao_termo : CONFIG_PADRAO.versao_termo,
    mostrar_calorias: data.mostrar_calorias !== false,
    beneficios: beneficiosValidos(data.beneficios),
  };
}

/** Só demo: o painel do coach edita a mesma config que a aluna lê. */
export function demoSalvarConfig(c: Config): void { demo.config = c; }
export function demoConfig(): Config { return demo.config; }
/** Só demo: descontos compartilhados entre painel do coach e visão da aluna. */
export function demoDescontos(): DescontoAluno[] { return demo.descontos; }
export function demoSalvarDescontos(d: DescontoAluno[]): void { demo.descontos = d; }

/** Desconto do próprio aluno (RLS: só o dele), para avisar na Fatura. Sem exibir preço do plano. */
export async function meuDesconto(alunoId: string): Promise<DescontoAluno | null> {
  if (!supabase) {
    const d = demo.descontos.find(x => x.aluno_id === alunoId);
    return d ? { ...d, motivo: null, obs: null } : null;
  }
  // RPC da migration 0008: devolve só tipo/valor/validade. Motivo e obs são internos do coach.
  const rpc = await supabase.rpc('meu_desconto');
  if (!rpc.error) {
    const linha = Array.isArray(rpc.data) ? rpc.data[0] : rpc.data;
    return linha ? { ...(linha as DescontoAluno), motivo: null, obs: null } : null;
  }
  // Banco ainda sem a 0008: lê a tabela sem pedir motivo/obs.
  const { data, error } = await supabase.from('descontos_aluno')
    .select('id,aluno_id,tipo,valor,validade').eq('aluno_id', alunoId).maybeSingle();
  if (error) throw new ErroApp('Não consegui carregar seu desconto.');
  return data ? { ...(data as DescontoAluno), motivo: null, obs: null } : null;
}

/** Planos que aparecem na renovação (toggle do painel), sem preços. Sem a 0008, todos aparecem. */
export async function planosQueAparecemNaRenovacao(): Promise<Plano[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('planos_renovacao');
  if (error || !Array.isArray(data)) return null;
  return (data as Array<{ plano: Plano; aparece_renovacao: boolean }>)
    .filter(r => r.aparece_renovacao).map(r => r.plano);
}

export async function meusCheckins(alunoId: string): Promise<Checkin[]> {
  if (!supabase) return [...demo.checkins].sort((a, b) => b.data.localeCompare(a.data));
  const { data, error } = await supabase.from('checkins')
    .select('data,treino,dieta,sono,energia,peso,treinos_semana,texto,resposta_coach')
    .eq('aluno_id', alunoId).order('data', { ascending: false }).limit(1000);
  if (error) throw new ErroApp('Não consegui carregar seus Feedback Days.');
  return (data ?? []) as Checkin[];
}

export const PESO_MIN = 30;
export const PESO_MAX = 300;
export function pesoValido(peso: number | null): boolean {
  return peso === null || (Number.isFinite(peso) && peso >= PESO_MIN && peso <= PESO_MAX);
}

export async function enviarCheckin(aluno: Aluno, c: NovoCheckin): Promise<void> {
  if (!pesoValido(c.peso)) throw new ErroApp(`Confira o peso: use um valor entre ${PESO_MIN} e ${PESO_MAX} kg, ou deixe vazio.`);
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
  const { data, error } = await supabase.from('treinos').select('data').eq('aluno_id', alunoId).order('data', { ascending: false }).limit(1000);
  if (error) throw new ErroApp('Não consegui carregar seus treinos marcados.');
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
  const comRevogacao = await supabase.from('consentimentos').select('id')
    .eq('aluno_id', aluno.id).eq('versao_termo', versao).is('revogado_em', null).limit(1);
  if (!comRevogacao.error) return !!comRevogacao.data?.length;
  // Banco ainda sem a coluna revogado_em (migration 0008).
  const { data, error } = await supabase.from('consentimentos').select('id')
    .eq('aluno_id', aluno.id).eq('versao_termo', versao).limit(1);
  if (error) throw new ErroApp('Não consegui verificar seu consentimento.');
  return !!data?.length;
}

/** Retira o consentimento: o app volta a pedir o termo e para de tratar dados de saúde até novo aceite. */
export async function revogarConsentimento(aluno: Aluno): Promise<void> {
  if (!supabase) { demo.consentiu = false; return; }
  const { data, error } = await supabase.from('consentimentos')
    .update({ revogado_em: new Date().toISOString() })
    .eq('aluno_id', aluno.id).is('revogado_em', null).select('id');
  if (error) throw new ErroApp('Não consegui registrar a retirada do consentimento. Confira se a migration 0008 já rodou no Supabase ou fale com a equipe.');
  if (!data?.length) throw new ErroApp('Nenhum consentimento ativo encontrado para retirar.');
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
export interface EnvioFotos { id: string; data: Data; peso: number | null; observacao: string | null; status: 'pendente' | 'avaliado'; resposta_coach: string | null; urls?: Record<Pose, string | null> }

const BUCKET = 'fotos-avaliacao';
const novoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export async function meusEnviosFotos(alunoId: string): Promise<EnvioFotos[]> {
  if (!supabase) return [...demo.envios].reverse();
  const { data, error } = await supabase.from('envios_fotos')
    .select('id,data,peso,observacao,status,resposta_coach,foto_frente,foto_lado,foto_costas').eq('aluno_id', alunoId).order('criado_em', { ascending: false }).limit(24);
  if (error) throw new ErroApp('Não consegui carregar seus envios de fotos.');
  const linhas = (data ?? []) as Array<EnvioFotos & { foto_frente: string; foto_lado: string; foto_costas: string }>;
  const caminhos = linhas.flatMap(v => [v.foto_frente, v.foto_lado, v.foto_costas]).filter(Boolean);
  const mapa = new Map<string, string>();
  if (caminhos.length) {
    const { data: urls, error: erroUrls } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 900);
    if (erroUrls) throw new ErroApp('Não consegui gerar os links temporários das suas fotos.');
    for (const u of urls ?? []) if (u.path && u.signedUrl) mapa.set(u.path, u.signedUrl);
  }
  return linhas.map(({ foto_frente, foto_lado, foto_costas, ...v }) => ({
    ...v,
    urls: { frente: mapa.get(foto_frente) ?? null, lado: mapa.get(foto_lado) ?? null, costas: mapa.get(foto_costas) ?? null },
  }));
}

/** Etapa do protocolo como a aluna vê na linha do tempo (com a nota do coach para ela). */
export interface EtapaAluno extends Etapa { nota_para_aluno?: string | null }

/** Etapas do protocolo do aluno logado, em ordem cronológica. A RLS garante que são só as dele. */
export async function minhasEtapas(alunoId: string): Promise<EtapaAluno[]> {
  if (!supabase) return [...demo.etapas];
  const { data, error } = await supabase.from('etapas')
    .select('id,nome,inicio,fim,objetivo,calorias,proteina_g,carbo_g,gordura_g,foco_treino,nota_para_aluno')
    .eq('aluno_id', alunoId).order('inicio');
  if (error) throw new ErroApp('Não consegui carregar suas etapas.');
  return (data ?? []) as EtapaAluno[];
}

/** Sobe as 3 fotos para a pasta privada do aluno e registra o envio. Se algo falhar, apaga o que subiu. */
export async function enviarFotos(aluno: Aluno, fotos: Record<Pose, FotoEscolhida>, peso: number | null, observacao: string | null): Promise<void> {
  if (!pesoValido(peso)) throw new ErroApp(`Confira o peso: use um valor entre ${PESO_MIN} e ${PESO_MAX} kg, ou deixe vazio.`);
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
    if (enviados.length) {
      const { error: erroLimpeza } = await supabase.storage.from(BUCKET).remove(enviados);
      if (erroLimpeza) {
        throw new ErroApp('Não consegui enviar as fotos e a limpeza das fotos parciais falhou. Avise a equipe GT para apagar o envio incompleto da sua pasta.');
      }
    }
    throw new ErroApp('Não consegui enviar as fotos. Verifique a internet e tente de novo.');
  }
}

// ---------- Coach ----------
/** true se o login atual é de um coach (Gabriel, Thaila). */
export async function souCoach(): Promise<boolean> {
  if (!supabase) return demo.coach;
  const { data: u, error: erroUser } = await supabase.auth.getUser();
  if (erroUser) throw new ErroApp('Não consegui verificar seu login. Verifique a internet e tente de novo.');
  if (!u.user) return false;
  const { data, error } = await supabase.from('coaches').select('user_id').eq('user_id', u.user.id).maybeSingle();
  if (error) throw new ErroApp('Não consegui verificar seu acesso de coach.');
  return !!data;
}

/** Só no modo demonstração: entra direto no painel do coach. */
export function demoEntrarComoCoach(): void { demo.logado = true; demo.coach = true; }

/** Links temporários (15 minutos) das fotos do último envio do aluno, para usar como foto guia. */
export async function ultimasFotos(alunoId: string): Promise<Record<Pose, string | null> | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('envios_fotos').select('foto_frente,foto_lado,foto_costas')
    .eq('aluno_id', alunoId).order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new ErroApp('Não consegui carregar sua foto guia.');
  if (!data) return null;
  const caminhos = [data.foto_frente, data.foto_lado, data.foto_costas] as string[];
  const { data: urls, error: erroUrls } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 900);
  if (erroUrls) throw new ErroApp('Não consegui gerar o link temporário da foto guia.');
  const u = (i: number) => urls?.find(x => x.path === caminhos[i])?.signedUrl ?? null;
  return { frente: u(0), lado: u(1), costas: u(2) };
}

// ---------- Fale com a GT: pedidos ----------
/** Registra o pedido no painel do coach. Quem chama abre o WhatsApp sem depender disto. */
export async function registrarPedido(aluno: Aluno, tipo: TipoPedido, opcoes: Record<string, string | string[]>, texto: string | null): Promise<void> {
  if (!supabase) {
    demo.pedidos.push({ id: novoId(), tipo, opcoes, texto, status: 'pendente', criado_em: new Date().toISOString() });
    return;
  }
  const { error } = await supabase.from('pedidos').insert({
    treinador_id: aluno.treinador_id, aluno_id: aluno.id, tipo, opcoes, texto, status: 'pendente',
  });
  if (error) throw new ErroApp('Não consegui registrar o pedido. Verifique a internet e tente de novo.');
}

export async function meusPedidos(alunoId: string): Promise<PedidoAluno[]> {
  if (!supabase) return [...demo.pedidos].reverse();
  const { data, error } = await supabase.from('pedidos')
    .select('id,tipo,opcoes,texto,status,criado_em').eq('aluno_id', alunoId).order('criado_em', { ascending: false }).limit(20);
  if (error) throw new ErroApp('Não consegui carregar seus pedidos.');
  return (data ?? []) as PedidoAluno[];
}

/** Pagamentos do próprio aluno (RLS aluno_pagamentos: só os dele). Sem valores na tela: preço é conversa com a equipe. */
export async function meusPagamentos(alunoId: string): Promise<PagamentoAluno[]> {
  if (!supabase) return [...demo.pagamentos].reverse();
  const { data, error } = await supabase.from('pagamentos')
    .select('id,data,competencia').eq('aluno_id', alunoId).order('data', { ascending: false }).limit(24);
  if (error) throw new ErroApp('Não consegui carregar seus pagamentos.');
  return (data ?? []) as PagamentoAluno[];
}

// ---------- SOS Anti-Recaída: protocolos de 7 dias ----------
export async function meusProtocolosSos(alunoId: string): Promise<ProtocoloSos[]> {
  if (!supabase) return [...demo.protocolosSos].reverse();
  const { data, error } = await supabase.from('protocolos_sos')
    .select('id,cenario,inicio,dias_feitos,concluido_em,criado_em').eq('aluno_id', alunoId)
    .order('criado_em', { ascending: false }).limit(12);
  if (error) throw new ErroApp('Não consegui carregar seu protocolo SOS.');
  return (data ?? []) as ProtocoloSos[];
}

export async function iniciarProtocoloSos(aluno: Aluno, cenario: CenarioSos): Promise<ProtocoloSos> {
  const inicio = hojeLocal();
  if (!supabase) {
    const p: ProtocoloSos = { id: novoId(), cenario, inicio, dias_feitos: [], concluido_em: null, criado_em: new Date().toISOString() };
    demo.protocolosSos.push(p);
    return p;
  }
  const { data, error } = await supabase.from('protocolos_sos')
    .insert({ treinador_id: aluno.treinador_id, aluno_id: aluno.id, cenario, inicio })
    .select('id,cenario,inicio,dias_feitos,concluido_em,criado_em').single();
  if (error || !data) throw new ErroApp('Não consegui começar o protocolo. Verifique a internet e tente de novo.');
  return data as ProtocoloSos;
}

/** Marca/desmarca um dia (1 a 7). Com os 7 dias feitos, o protocolo conclui. */
export async function alternarDiaSos(aluno: Aluno, protocolo: ProtocoloSos, dia: number): Promise<ProtocoloSos> {
  const feitos = protocolo.dias_feitos.includes(dia)
    ? protocolo.dias_feitos.filter(d => d !== dia)
    : [...protocolo.dias_feitos, dia].sort((x, y) => x - y);
  const concluido = feitos.length >= 7 ? new Date().toISOString() : null;
  if (!supabase) {
    const p = demo.protocolosSos.find(x => x.id === protocolo.id);
    if (p) { p.dias_feitos = feitos; p.concluido_em = concluido; return { ...p }; }
    return { ...protocolo, dias_feitos: feitos, concluido_em: concluido };
  }
  const { data, error } = await supabase.from('protocolos_sos')
    .update({ dias_feitos: feitos, concluido_em: concluido })
    .eq('id', protocolo.id).eq('aluno_id', aluno.id)
    .select('id,cenario,inicio,dias_feitos,concluido_em,criado_em').single();
  if (error || !data) throw new ErroApp('Não consegui salvar o dia. Verifique a internet e tente de novo.');
  return data as ProtocoloSos;
}

// ---------- Notificações e LGPD ----------
/** dias: 1=domingo ... 7=sábado (padrão do Expo Notifications). Padrão: segunda e quinta, 19h. */
export interface PreferenciasNotificacao { ativo: boolean; dias: number[]; hora: number; minuto: number }
export const PREFS_NOTIFICACAO_PADRAO: PreferenciasNotificacao = { ativo: true, dias: [2, 5], hora: 19, minuto: 0 };

export async function minhasPreferenciasNotificacao(alunoId: string): Promise<PreferenciasNotificacao> {
  if (!supabase) return { ...demo.prefsNotificacao, dias: [...demo.prefsNotificacao.dias] };
  const { data, error } = await supabase.from('preferencias_notificacao')
    .select('ativo,dias,hora,minuto').eq('aluno_id', alunoId).maybeSingle();
  if (error) throw new ErroApp('Não consegui carregar suas preferências de lembrete.');
  return data ? (data as PreferenciasNotificacao) : PREFS_NOTIFICACAO_PADRAO;
}

export async function salvarPreferenciasNotificacao(aluno: Aluno, prefs: PreferenciasNotificacao): Promise<void> {
  if (!supabase) { demo.prefsNotificacao = { ...prefs, dias: [...prefs.dias] }; return; }
  const { error } = await supabase.from('preferencias_notificacao').upsert(
    { aluno_id: aluno.id, treinador_id: aluno.treinador_id, ...prefs, atualizado_em: new Date().toISOString() },
    { onConflict: 'aluno_id' },
  );
  if (error) throw new ErroApp('Não consegui salvar os lembretes. Confira se a migration 0007 já rodou no Supabase.');
}

/** Token push do aparelho (para push remoto futuro; nenhum envio é feito agora). */
export async function registrarTokenPush(aluno: Aluno, token: string, plataforma: string): Promise<void> {
  if (!supabase) { demo.tokenPush = token; return; }
  const { error } = await supabase.from('tokens_push').upsert(
    { aluno_id: aluno.id, treinador_id: aluno.treinador_id, token, plataforma, atualizado_em: new Date().toISOString() },
    { onConflict: 'token' },
  );
  if (error) throw new ErroApp('Não consegui registrar este aparelho para notificações.');
}

/**
 * Excluir conta e dados (LGPD). No banco real chama a Edge Function `excluir-conta`,
 * que apaga as fotos do Storage e os dados com service_role (só lá dentro).
 * No demo, simula: limpa a sessão e volta para a entrada.
 */
export async function excluirMinhaConta(): Promise<void> {
  if (!supabase) {
    demo.logado = false; demo.coach = false; demo.consentiu = false;
    demo.checkins = []; demo.treinos = []; demo.pedidos = []; demo.envios = [];
    demo.protocolosSos = []; demo.tokenPush = null;
    return;
  }
  const { data, error } = await supabase.functions.invoke('excluir-conta', { body: { confirmar: 'EXCLUIR' } });
  if (error) {
    // Distingue função ainda não publicada de erro de verdade, sem fingir que excluiu.
    const ctx = (error as { context?: Response }).context;
    let detalhe = '';
    try { detalhe = ctx ? ((await ctx.clone().json()) as { erro?: string }).erro ?? '' : ''; } catch { /* corpo não-JSON */ }
    if (ctx?.status === 404 || /not found|failed to send|fetch/i.test(error.message)) {
      throw new ErroApp('A exclusão automática ainda não está publicada no servidor. Nada foi apagado. Fale com a equipe GT pelo WhatsApp para excluir sua conta e seus dados.');
    }
    throw new ErroApp(detalhe || 'Não consegui excluir agora. Nada foi apagado. Tente de novo ou fale com a equipe pelo WhatsApp.');
  }
  if (!data?.ok) throw new ErroApp('O servidor não confirmou a exclusão. Nada foi apagado. Fale com a equipe GT pelo WhatsApp.');
  await supabase.auth.signOut().catch(() => undefined);
}

/** Melhor esforço: nunca lança. true = pedido gravado no painel; false = só o WhatsApp levou a mensagem. */
export async function registrarPedidoMelhorEsforco(aluno: Aluno, tipo: TipoPedido, opcoes: Record<string, string | string[]>, texto: string | null): Promise<boolean> {
  try { await registrarPedido(aluno, tipo, opcoes, texto); return true; } catch { return false; }
}
