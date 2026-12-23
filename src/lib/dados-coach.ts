// Camada de dados do painel do coach.
// Com o .env preenchido, lê e grava no Supabase (as regras de acesso garantem que o coach só vê os alunos do seu treinador).
// Sem ele, roda com alunas de exemplo em memória.
import * as Linking from 'expo-linking';
import { supabase } from './supabase.ts';
import { demoConfig, demoSalvarConfig, demoDescontos, demoSalvarDescontos, CONFIG_PADRAO, beneficiosValidos, niveisValidos, type Config, type DescontoAluno, type Pose } from './dados.ts';
import {
  hojeLocal, somarDias, somarMeses, proximoVencimento, DURACAO_MESES,
  type Data, type Plano, type Tema, type Etapa, type Objetivo,
} from '../regras/regras.ts';

export interface AlunoCoach {
  id: string; treinador_id: string; nome: string; whatsapp: string | null; email: string | null; tema: Tema; plano: Plano;
  dia_vencimento: number; valor_mensal: number; pago_ate: Data | null; inicio: Data; fim_plano: Data | null;
  status: 'ativa' | 'pausada' | 'cancelada'; user_id?: string | null;
}
export interface CheckinCoach { id: string; aluno_id: string; data: Data; treino: number; dieta: number; sono: number | null; energia: number | null; peso: number | null; treinos_semana: number | null; texto: string | null; resposta_coach: string | null }
export interface EnvioCoach {
  id: string; aluno_id: string; data: Data; peso: number | null; observacao: string | null; status: 'pendente' | 'avaliado';
  resposta_coach: string | null; caminhos: Record<Pose, string | null>; urls?: Record<Pose, string | null>;
}
export interface Pedido { id: string; aluno_id: string; tipo: 'sos' | 'conversa' | 'aula' | 'avaliacao' | 'renovacao'; opcoes: Record<string, unknown>; texto: string | null; status: 'pendente' | 'agendado' | 'resolvido'; criado_em: string }
export interface EtapaCoach extends Etapa { aluno_id: string; nota_para_aluno?: string | null }

export interface Panorama { alunos: AlunoCoach[]; checkins: CheckinCoach[]; envios: EnvioCoach[]; pedidos: Pedido[]; descontos: DescontoAluno[] }
export interface PlanoConfig { plano: Plano; valor_vista: number | null; parcelas: number | null; valor_parcela: number | null; aparece_renovacao: boolean }
export const PLANOS_ORDEM: Plano[] = ['mensal', 'trimestral', 'semestral', 'anual', 'presencial'];
export const NOME_PLANO: Record<Plano, string> = { mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual', presencial: 'Presencial' };
/** Planos sem nenhum preço pré-preenchido: campo vazio = a definir pela equipe. */
export const planosPadrao = (): PlanoConfig[] => PLANOS_ORDEM.map(plano => ({
  plano, valor_vista: null, parcelas: null, valor_parcela: null, aparece_renovacao: plano !== 'presencial',
}));
let demoPlanos: PlanoConfig[] = planosPadrao();

/** Desconto vigente hoje? (validade vazia = sem prazo) */
export function descontoAtivo(d: DescontoAluno | undefined, hoje: Data = hojeLocal()): d is DescontoAluno {
  return !!d && (!d.validade || d.validade >= hoje);
}
/** Valor mensal já com o desconto vigente. Vale na receita, na cobrança e na renovação. */
export function valorEfetivo(aluno: AlunoCoach, descontos: DescontoAluno[], hoje: Data = hojeLocal()): number {
  const d = descontos.find(x => x.aluno_id === aluno.id);
  if (!descontoAtivo(d, hoje)) return aluno.valor_mensal;
  const v = d.tipo === 'pct' ? aluno.valor_mensal * (1 - d.valor / 100) : aluno.valor_mensal - d.valor;
  return Math.max(0, Math.round(v * 100) / 100);
}
export interface Ficha { aluno: AlunoCoach; checkins: CheckinCoach[]; envios: EnvioCoach[]; etapas: EtapaCoach[]; pedidos: Pedido[] }
export type NovoAluno = Omit<AlunoCoach, 'id' | 'treinador_id' | 'user_id'>;
export type NovaEtapa = Omit<EtapaCoach, 'id' | 'aluno_id'>;

export class ErroCoach extends Error {}
const BUCKET = 'fotos-avaliacao';
const TREINADOR_DEMO = 'gt';
const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// ---------- Demonstração ----------
function gerarDemo() {
  const h = hojeLocal();
  const d = (n: number) => somarDias(h, n);
  const alunos: AlunoCoach[] = [
    { id: 'a1', treinador_id: TREINADOR_DEMO, nome: 'Ana Souza', whatsapp: '', email: 'ana@exemplo.com', tema: 'ela', plano: 'trimestral', dia_vencimento: 10, valor_mensal: 350, pago_ate: d(20), inicio: d(-155), fim_plano: d(8), status: 'ativa' },
    { id: 'a2', treinador_id: TREINADOR_DEMO, nome: 'Bruna Lima', whatsapp: '', email: 'bruna@exemplo.com', tema: 'ela', plano: 'mensal', dia_vencimento: 10, valor_mensal: 450, pago_ate: d(-10), inicio: d(-60), fim_plano: null, status: 'ativa' },
    { id: 'a3', treinador_id: TREINADOR_DEMO, nome: 'Carla Mendes', whatsapp: '', email: 'carla@exemplo.com', tema: 'ela', plano: 'anual', dia_vencimento: 15, valor_mensal: 270, pago_ate: d(26), inicio: d(-280), fim_plano: d(85), status: 'ativa' },
    { id: 'a4', treinador_id: TREINADOR_DEMO, nome: 'Daniela Rocha', whatsapp: '', email: 'dani@exemplo.com', tema: 'ela', plano: 'semestral', dia_vencimento: 25, valor_mensal: 350, pago_ate: d(2), inicio: d(-120), fim_plano: d(60), status: 'ativa' },
    { id: 'a5', treinador_id: TREINADOR_DEMO, nome: 'Lucas Pereira', whatsapp: '', email: 'lucas@exemplo.com', tema: 'ele', plano: 'trimestral', dia_vencimento: 5, valor_mensal: 400, pago_ate: d(15), inicio: d(-95), fim_plano: d(12), status: 'ativa' },
    { id: 'a6', treinador_id: TREINADOR_DEMO, nome: 'Fernanda Alves', whatsapp: '', email: 'fe@exemplo.com', tema: 'ela', plano: 'mensal', dia_vencimento: 5, valor_mensal: 450, pago_ate: d(-25), inicio: d(-200), fim_plano: null, status: 'pausada' },
  ];
  // Check-ins: [aluno, dias de histórico, último check-in há N dias, peso inicial, kg por semana, nota base]
  const perfis: Array<[string, number, number, number, number, number]> = [
    ['a1', 150, 2, 73, -0.24, 8], ['a2', 60, 12, 81, -0.1, 5], ['a3', 200, 1, 64, -0.08, 9],
    ['a4', 120, 5, 69, -0.15, 6], ['a5', 95, 3, 88, 0.15, 8],
  ];
  const checkins: CheckinCoach[] = [];
  for (const [aid, hist, ultimo, p0, ritmo, nota] of perfis) {
    for (let dia = -hist; dia <= -ultimo; dia += 3 + ((dia * 7) & 1)) {
      const semanas = (dia + hist) / 7;
      checkins.push({
        id: id(), aluno_id: aid, data: d(dia), treino: Math.min(10, nota + (dia % 2 ? 1 : 0)), dieta: Math.max(3, nota - 1 + (dia % 3 ? 0 : 1)),
        sono: 7, energia: 7, peso: Number((p0 + ritmo * semanas).toFixed(1)), treinos_semana: 4, texto: null, resposta_coach: 'Boa semana, segue firme.',
      });
    }
  }
  const ult = (aid: string) => checkins.filter(c => c.aluno_id === aid).sort((a, b) => b.data.localeCompare(a.data))[0];
  ult('a1').texto = 'Semana boa, só exagerei no sábado.'; ult('a1').resposta_coach = null;
  ult('a4').texto = 'Senti o joelho no agachamento.'; ult('a4').resposta_coach = null;
  ult('a5').resposta_coach = null;
  const envios: EnvioCoach[] = [
    { id: 'e1', aluno_id: 'a1', data: d(-1), peso: 67.9, observacao: 'Sinto que a cintura afinou.', status: 'pendente', resposta_coach: null, caminhos: { frente: null, lado: null, costas: null } },
    { id: 'e2', aluno_id: 'a5', data: d(-2), peso: 90.1, observacao: null, status: 'pendente', resposta_coach: null, caminhos: { frente: null, lado: null, costas: null } },
    { id: 'e3', aluno_id: 'a1', data: d(-35), peso: 69.2, observacao: null, status: 'avaliado', resposta_coach: 'Ótima evolução. Novo ajuste de calorias.', caminhos: { frente: null, lado: null, costas: null } },
  ];
  const etapas: EtapaCoach[] = [
    { id: 't1', aluno_id: 'a1', nome: 'Adaptação', inicio: d(-150), objetivo: 'manutencao', calorias: 1900, proteina_g: 120, carbo_g: 210, gordura_g: 60, foco_treino: 'Técnica e base, 4x por semana' },
    { id: 't2', aluno_id: 'a1', nome: 'Déficit 1', inicio: d(-84), objetivo: 'deficit', calorias: 1650, proteina_g: 130, carbo_g: 160, gordura_g: 55, foco_treino: 'Glúteo e posterior, 5x por semana' },
    { id: 't3', aluno_id: 'a1', nome: 'Déficit 2', inicio: d(-35), objetivo: 'deficit', calorias: 1550, proteina_g: 135, carbo_g: 140, gordura_g: 50, foco_treino: 'Força e cardio zona 2' },
    { id: 't4', aluno_id: 'a5', nome: 'Ganho de massa', inicio: d(-95), objetivo: 'ganho', calorias: 2900, proteina_g: 180, carbo_g: 350, gordura_g: 80, foco_treino: 'Hipertrofia, 5x por semana' },
  ];
  const pedidos: Pedido[] = [
    { id: 'p1', aluno_id: 'a4', tipo: 'sos', opcoes: { 'O que houve': 'Dor ou lesão' }, texto: 'Joelho incomodando desde quinta.', status: 'pendente', criado_em: `${d(-1)}T10:00:00` },
    { id: 'p2', aluno_id: 'a3', tipo: 'aula', opcoes: { Foco: 'Técnica dos exercícios', Período: 'Manhã', Dias: 'Seg, Qua' }, texto: null, status: 'pendente', criado_em: `${d(0)}T07:30:00` },
  ];
  return { alunos, checkins, envios, etapas, pedidos };
}
let demo = gerarDemo();

// ---------- Leitura ----------
const COLS_ALUNO = 'id,treinador_id,user_id,nome,whatsapp,email,tema,plano,dia_vencimento,valor_mensal,pago_ate,inicio,fim_plano,status';
const COLS_CK = 'id,aluno_id,data,treino,dieta,sono,energia,peso,treinos_semana,texto,resposta_coach';
type LinhaEnvio = { id: string; aluno_id: string; data: Data; peso: number | null; observacao: string | null; status: 'pendente' | 'avaliado'; resposta_coach: string | null; foto_frente: string; foto_lado: string; foto_costas: string };
const deEnvio = (r: LinhaEnvio): EnvioCoach => ({ id: r.id, aluno_id: r.aluno_id, data: r.data, peso: r.peso, observacao: r.observacao, status: r.status, resposta_coach: r.resposta_coach, caminhos: { frente: r.foto_frente, lado: r.foto_lado, costas: r.foto_costas } });

/** Tudo o que a tela "Hoje" precisa: alunos, check-ins dos últimos 60 dias, fotos e pedidos pendentes. */
export async function panorama(): Promise<Panorama> {
  if (!supabase) {
    const desde = somarDias(hojeLocal(), -60);
    return { alunos: [...demo.alunos], checkins: demo.checkins.filter(c => c.data >= desde), envios: demo.envios.filter(e => e.status === 'pendente'), pedidos: demo.pedidos.filter(p => p.status !== 'resolvido'), descontos: demoDescontos() };
  }
  const desde = somarDias(hojeLocal(), -60);
  const [a, c, e, p, ds] = await Promise.all([
    supabase.from('alunos').select(COLS_ALUNO).order('nome'),
    supabase.from('checkins').select(COLS_CK).gte('data', desde).order('data', { ascending: false }),
    supabase.from('envios_fotos').select('id,aluno_id,data,peso,observacao,status,resposta_coach,foto_frente,foto_lado,foto_costas').eq('status', 'pendente').order('criado_em'),
    supabase.from('pedidos').select('id,aluno_id,tipo,opcoes,texto,status,criado_em').neq('status', 'resolvido').order('criado_em'),
    supabase.from('descontos_aluno').select('id,aluno_id,tipo,valor,motivo,obs,validade'),
  ]);
  const erro = a.error || c.error || e.error || p.error || ds.error;
  if (erro) throw new ErroCoach('Não consegui carregar o painel. Verifique a internet e tente de novo.');
  return { alunos: a.data as AlunoCoach[], checkins: c.data as CheckinCoach[], envios: (e.data as LinhaEnvio[]).map(deEnvio), pedidos: p.data as Pedido[], descontos: (ds.data ?? []) as DescontoAluno[] };
}

/** Ficha completa de um aluno, com links temporários (15 minutos) para todas as fotos. */
export async function ficha(alunoId: string): Promise<Ficha> {
  if (!supabase) {
    const aluno = demo.alunos.find(a => a.id === alunoId);
    if (!aluno) throw new ErroCoach('Aluno não encontrado.');
    return {
      aluno,
      checkins: demo.checkins.filter(c => c.aluno_id === alunoId).sort((x, y) => y.data.localeCompare(x.data)),
      envios: demo.envios.filter(e => e.aluno_id === alunoId).sort((x, y) => y.data.localeCompare(x.data)),
      etapas: demo.etapas.filter(t => t.aluno_id === alunoId).sort((x, y) => x.inicio.localeCompare(y.inicio)),
      pedidos: demo.pedidos.filter(p => p.aluno_id === alunoId),
    };
  }
  const [a, c, e, t, p] = await Promise.all([
    supabase.from('alunos').select(COLS_ALUNO).eq('id', alunoId).single(),
    supabase.from('checkins').select(COLS_CK).eq('aluno_id', alunoId).order('data', { ascending: false }).limit(300),
    supabase.from('envios_fotos').select('id,aluno_id,data,peso,observacao,status,resposta_coach,foto_frente,foto_lado,foto_costas').eq('aluno_id', alunoId).order('data', { ascending: false }).limit(24),
    supabase.from('etapas').select('id,aluno_id,nome,inicio,fim,objetivo,calorias,proteina_g,carbo_g,gordura_g,foco_treino,nota_para_aluno').eq('aluno_id', alunoId).order('inicio'),
    supabase.from('pedidos').select('id,aluno_id,tipo,opcoes,texto,status,criado_em').eq('aluno_id', alunoId).order('criado_em', { ascending: false }).limit(30),
  ]);
  const erro = a.error || c.error || e.error || t.error || p.error;
  if (erro) throw new ErroCoach('Não consegui carregar a ficha do aluno.');
  const envios = (e.data as LinhaEnvio[]).map(deEnvio);
  const caminhos = envios.flatMap(v => Object.values(v.caminhos).filter((x): x is string => !!x));
  if (caminhos.length) {
    const { data: urls, error: erroUrls } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 900);
    if (erroUrls) throw new ErroCoach('Não consegui gerar os links temporários das fotos.');
    const mapa = new Map((urls ?? []).map(u => [u.path, u.signedUrl]));
    for (const v of envios) v.urls = { frente: mapa.get(v.caminhos.frente ?? '') ?? null, lado: mapa.get(v.caminhos.lado ?? '') ?? null, costas: mapa.get(v.caminhos.costas ?? '') ?? null };
  }
  return { aluno: a.data as AlunoCoach, checkins: c.data as CheckinCoach[], envios, etapas: t.data as EtapaCoach[], pedidos: p.data as Pedido[] };
}

// ---------- Escrita ----------
async function treinadorDoCoach(): Promise<string> {
  if (!supabase) return TREINADOR_DEMO;
  const { data: u, error: erroUser } = await supabase.auth.getUser();
  if (erroUser || !u.user) throw new ErroCoach('Este login não é de coach.');
  const { data, error } = await supabase.from('coaches').select('treinador_id').eq('user_id', u.user.id).single();
  if (error) throw new ErroCoach('Não consegui identificar seu treinador.');
  if (!data) throw new ErroCoach('Este login não é de coach.');
  return data.treinador_id as string;
}

export async function salvarAluno(dados: NovoAluno, alunoId?: string): Promise<string> {
  const limpo = { ...dados, nome: dados.nome.trim(), whatsapp: dados.whatsapp?.replace(/\D/g, '') || null, email: dados.email?.trim().toLowerCase() || null };
  if (!limpo.nome) throw new ErroCoach('Informe o nome.');
  if (!limpo.fim_plano) limpo.fim_plano = somarMeses(limpo.inicio, DURACAO_MESES[limpo.plano]);
  if (!supabase) {
    if (alunoId) { demo.alunos = demo.alunos.map(a => (a.id === alunoId ? { ...a, ...limpo } : a)); return alunoId; }
    const novo = { ...limpo, id: id(), treinador_id: TREINADOR_DEMO };
    demo.alunos.push(novo); return novo.id;
  }
  if (alunoId) {
    const { data, error } = await supabase.from('alunos').update(limpo).eq('id', alunoId).select('id');
    if (error || !data?.length) throw new ErroCoach('Não consegui salvar. Nada foi alterado.');
    return alunoId;
  }
  const { data, error } = await supabase.from('alunos').insert({ ...limpo, treinador_id: await treinadorDoCoach() }).select('id').single();
  if (error || !data) throw new ErroCoach('Não consegui cadastrar.');
  return data.id as string;
}

/** Gera um convite de uso único (7 dias) e devolve o link para mandar no WhatsApp. */
export async function criarConvite(aluno: AlunoCoach): Promise<string> {
  let token = `demo-${id()}`;
  if (supabase) {
    // Convite novo invalida os anteriores ainda não usados do mesmo aluno.
    const { error: erroAntigos } = await supabase.from('convites').delete().eq('aluno_id', aluno.id).is('usado_em', null);
    if (erroAntigos) throw new ErroCoach('Não consegui invalidar os convites anteriores.');
    const { data, error } = await supabase.from('convites').insert({ aluno_id: aluno.id, treinador_id: aluno.treinador_id }).select('token').single();
    if (error || !data) throw new ErroCoach('Não consegui gerar o convite.');
    token = data.token as string;
  }
  const base = process.env.EXPO_PUBLIC_APP_URL;
  return base ? `${base.replace(/\/$/, '')}/convite/${token}` : Linking.createURL(`/convite/${token}`);
}

export async function responderCheckin(checkinId: string, texto: string): Promise<void> {
  if (!supabase) { demo.checkins = demo.checkins.map(c => (c.id === checkinId ? { ...c, resposta_coach: texto } : c)); return; }
  const { data, error } = await supabase.from('checkins').update({ resposta_coach: texto }).eq('id', checkinId).select('id');
  if (error || !data?.length) throw new ErroCoach('Não consegui salvar a resposta. Nada foi alterado.');
}

/** Marca o envio de fotos como avaliado e, se vier uma etapa, abre a nova etapa do protocolo (fechando a anterior na véspera). */
export async function avaliarEnvio(envio: EnvioCoach, resposta: string, etapa: NovaEtapa | null): Promise<void> {
  if (!supabase) {
    demo.envios = demo.envios.map(e => (e.id === envio.id ? { ...e, status: 'avaliado', resposta_coach: resposta } : e));
    if (etapa) demo.etapas.push({ ...etapa, id: id(), aluno_id: envio.aluno_id });
    return;
  }
  const treinador = await treinadorDoCoach();
  if (envio.status === 'avaliado') throw new ErroCoach('Este envio já foi avaliado.');
  if (etapa) {
    // Idempotente: se já existe etapa deste envio (retry após falha), não duplica.
    const { data: existente, error: erroExistente } = await supabase.from('etapas')
      .select('id').eq('envio_fotos_id', envio.id).limit(1);
    if (erroExistente) throw new ErroCoach('Não consegui conferir as etapas existentes.');
    if (!existente?.length) {
      const { data: abertas, error: erroAbertas } = await supabase.from('etapas').select('id,inicio').eq('aluno_id', envio.aluno_id).is('fim', null);
      if (erroAbertas) throw new ErroCoach('Não consegui conferir a etapa atual.');
      for (const t of abertas ?? []) {
        if ((t.inicio as string) < etapa.inicio) {
          const { data: fechada, error: erroFechar } = await supabase.from('etapas')
            .update({ fim: somarDias(etapa.inicio, -1) }).eq('id', t.id).select('id');
          if (erroFechar || !fechada?.length) throw new ErroCoach('Não consegui fechar a etapa anterior. Nada foi avaliado ainda.');
        }
      }
      const { error } = await supabase.from('etapas').insert({ ...etapa, aluno_id: envio.aluno_id, treinador_id: treinador, envio_fotos_id: envio.id });
      if (error) throw new ErroCoach('Não consegui criar a nova etapa.');
    }
  }
  const { data: atualizado, error } = await supabase.from('envios_fotos')
    .update({ status: 'avaliado', resposta_coach: resposta, avaliado_em: new Date().toISOString() })
    .eq('id', envio.id).eq('status', 'pendente').select('id');
  if (error || !atualizado?.length) throw new ErroCoach('Não consegui marcar como avaliado. Confira a ficha antes de repetir.');
}

/** Registra um pagamento e avança o "pago até". mesesPagos = 1 para parcela mensal, ou a duração do plano se foi à vista. */
export async function registrarPagamento(aluno: AlunoCoach, mesesPagos = 1): Promise<Data> {
  const novo = proximoVencimento(aluno.pago_ate, hojeLocal(), aluno.dia_vencimento, mesesPagos);
  if (!supabase) { demo.alunos = demo.alunos.map(a => (a.id === aluno.id ? { ...a, pago_ate: novo } : a)); return novo; }
  const { data: pgto, error: erroPgto } = await supabase.from('pagamentos')
    .insert({ aluno_id: aluno.id, treinador_id: aluno.treinador_id, valor: aluno.valor_mensal * mesesPagos, competencia: aluno.pago_ate })
    .select('id').single();
  if (erroPgto || !pgto) throw new ErroCoach('Não consegui registrar o pagamento. Nada foi alterado.');
  const { data: atualizado, error } = await supabase.from('alunos').update({ pago_ate: novo }).eq('id', aluno.id).select('id');
  if (error || !atualizado?.length) {
    await supabase.from('pagamentos').delete().eq('id', pgto.id);
    throw new ErroCoach('Não consegui avançar o vencimento. O pagamento foi desfeito; tente de novo.');
  }
  return novo;
}

export async function mudarPedido(pedidoId: string, status: Pedido['status']): Promise<void> {
  if (!supabase) { demo.pedidos = demo.pedidos.map(p => (p.id === pedidoId ? { ...p, status } : p)); return; }
  const { data, error } = await supabase.from('pedidos').update({ status }).eq('id', pedidoId).select('id');
  if (error || !data?.length) throw new ErroCoach('Não consegui atualizar o pedido. Nada foi alterado.');
}

export const OBJETIVOS: Objetivo[] = ['deficit', 'manutencao', 'ganho', 'recomposicao'];


// ---------- Planos, Descontos e Configurações ----------
export async function lerPlanos(): Promise<PlanoConfig[]> {
  if (!supabase) return demoPlanos.map(x => ({ ...x }));
  const { data, error } = await supabase.from('planos_config')
    .select('plano,valor_vista,parcelas,valor_parcela,aparece_renovacao');
  if (error) throw new ErroCoach('Não consegui carregar os planos. Confira se a migration 0006 já rodou no Supabase.');
  const mapa = new Map((data ?? []).map((r: PlanoConfig) => [r.plano, r]));
  return planosPadrao().map(p => mapa.get(p.plano) ?? p);
}

export async function salvarPlanos(planos: PlanoConfig[]): Promise<void> {
  if (!supabase) { demoPlanos = planos.map(x => ({ ...x })); return; }
  const treinador = await treinadorDoCoach();
  const { error } = await supabase.from('planos_config').upsert(
    planos.map(p => ({ ...p, treinador_id: treinador, atualizado_em: new Date().toISOString() })),
    { onConflict: 'treinador_id,plano' },
  );
  if (error) throw new ErroCoach('Não consegui salvar os planos.');
}

export async function salvarDesconto(d: Omit<DescontoAluno, 'id'>): Promise<void> {
  if (!(d.valor > 0)) throw new ErroCoach('Informe um valor de desconto maior que zero.');
  if (d.tipo === 'pct' && d.valor > 100) throw new ErroCoach('Desconto em % não passa de 100.');
  if (!supabase) {
    const lista = demoDescontos().filter(x => x.aluno_id !== d.aluno_id);
    lista.push({ ...d, id: id() });
    demoSalvarDescontos(lista);
    return;
  }
  const { error } = await supabase.from('descontos_aluno').upsert(
    { ...d, treinador_id: await treinadorDoCoach(), atualizado_em: new Date().toISOString() },
    { onConflict: 'aluno_id' },
  );
  if (error) throw new ErroCoach('Não consegui salvar o desconto.');
}

export async function removerDesconto(alunoId: string): Promise<void> {
  if (!supabase) { demoSalvarDescontos(demoDescontos().filter(x => x.aluno_id !== alunoId)); return; }
  const { data, error } = await supabase.from('descontos_aluno').delete().eq('aluno_id', alunoId).select('id');
  if (error || !data?.length) throw new ErroCoach('Não consegui remover o desconto. Nada foi alterado.');
}

export async function lerConfigCoach(): Promise<Config> {
  if (!supabase) return demoConfig();
  const treinador = await treinadorDoCoach();
  const { data, error } = await supabase.from('config_treinador')
    .select('whatsapp,niveis,lema,versao_termo,mostrar_calorias,beneficios').eq('treinador_id', treinador).maybeSingle();
  if (error) throw new ErroCoach('Não consegui carregar as configurações. Confira se a migration 0006 já rodou no Supabase.');
  if (!data) return CONFIG_PADRAO;
  return {
    whatsapp: data.whatsapp || CONFIG_PADRAO.whatsapp,
    niveis: niveisValidos(data.niveis),
    lema: typeof data.lema === 'string' && data.lema ? data.lema : CONFIG_PADRAO.lema,
    versao_termo: typeof data.versao_termo === 'string' && data.versao_termo ? data.versao_termo : CONFIG_PADRAO.versao_termo,
    mostrar_calorias: data.mostrar_calorias !== false,
    // Só benefícios já salvos; campo vazio = nenhum benefício prometido.
    beneficios: beneficiosValidos(data.beneficios),
  };
}

export async function salvarConfigCoach(c: Config): Promise<void> {
  const whatsapp = (c.whatsapp ?? '').replace(/\D/g, '');
  if (whatsapp && (whatsapp.length < 12 || whatsapp.length > 13)) {
    throw new ErroCoach('WhatsApp precisa ter DDI + DDD + número, só dígitos (ex.: 556781092732).');
  }
  const limpa: Config = { ...c, whatsapp: whatsapp || null, lema: c.lema.trim() || CONFIG_PADRAO.lema, versao_termo: c.versao_termo.trim() || CONFIG_PADRAO.versao_termo };
  if (!supabase) { demoSalvarConfig(limpa); return; }
  const { data, error } = await supabase.from('config_treinador').upsert({
    treinador_id: await treinadorDoCoach(),
    whatsapp: limpa.whatsapp, lema: limpa.lema, versao_termo: limpa.versao_termo,
    mostrar_calorias: limpa.mostrar_calorias, beneficios: limpa.beneficios,
  }, { onConflict: 'treinador_id' }).select('treinador_id');
  if (error || !data?.length) throw new ErroCoach('Não consegui salvar as configurações. Nada foi alterado.');
}
