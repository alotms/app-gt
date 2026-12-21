// Camada de dados do painel do coach.
// Com o .env preenchido, lê e grava no Supabase (as regras de acesso garantem que o coach só vê os alunos do seu treinador).
// Sem ele, roda com alunas de exemplo em memória.
import * as Linking from 'expo-linking';
import { supabase } from './supabase.ts';
import type { Pose } from './dados.ts';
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

export interface Panorama { alunos: AlunoCoach[]; checkins: CheckinCoach[]; envios: EnvioCoach[]; pedidos: Pedido[] }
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
    return { alunos: [...demo.alunos], checkins: demo.checkins.filter(c => c.data >= desde), envios: demo.envios.filter(e => e.status === 'pendente'), pedidos: demo.pedidos.filter(p => p.status !== 'resolvido') };
  }
  const desde = somarDias(hojeLocal(), -60);
  const [a, c, e, p] = await Promise.all([
    supabase.from('alunos').select(COLS_ALUNO).order('nome'),
    supabase.from('checkins').select(COLS_CK).gte('data', desde).order('data', { ascending: false }),
    supabase.from('envios_fotos').select('id,aluno_id,data,peso,observacao,status,resposta_coach,foto_frente,foto_lado,foto_costas').eq('status', 'pendente').order('criado_em'),
    supabase.from('pedidos').select('id,aluno_id,tipo,opcoes,texto,status,criado_em').neq('status', 'resolvido').order('criado_em'),
  ]);
  const erro = a.error || c.error || e.error || p.error;
  if (erro) throw new ErroCoach('Não consegui carregar o painel. Verifique a internet.');
  return { alunos: a.data as AlunoCoach[], checkins: c.data as CheckinCoach[], envios: (e.data as LinhaEnvio[]).map(deEnvio), pedidos: p.data as Pedido[] };
}

/** Ficha completa de um aluno, com links temporários (1 hora) para as fotos. */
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
  const caminhos = envios.slice(0, 4).flatMap(v => Object.values(v.caminhos).filter((x): x is string => !!x));
  if (caminhos.length) {
    const { data: urls } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 3600);
    const mapa = new Map((urls ?? []).map(u => [u.path, u.signedUrl]));
    for (const v of envios) v.urls = { frente: mapa.get(v.caminhos.frente ?? '') ?? null, lado: mapa.get(v.caminhos.lado ?? '') ?? null, costas: mapa.get(v.caminhos.costas ?? '') ?? null };
  }
  return { aluno: a.data as AlunoCoach, checkins: c.data as CheckinCoach[], envios, etapas: t.data as EtapaCoach[], pedidos: p.data as Pedido[] };
}

// ---------- Escrita ----------
async function treinadorDoCoach(): Promise<string> {
  if (!supabase) return TREINADOR_DEMO;
  const { data: u } = await supabase.auth.getUser();
  const { data } = await supabase.from('coaches').select('treinador_id').eq('user_id', u.user?.id ?? '').single();
  if (!data) throw new ErroCoach('Este login não é de coach.');
  return data.treinador_id as string;
}

export async function salvarAluno(dados: NovoAluno, alunoId?: string): Promise<string> {
  const limpo = { ...dados, nome: dados.nome.trim(), whatsapp: dados.whatsapp?.replace(/\D/g, '') || null, email: dados.email?.trim().toLowerCase() || null };
  if (!limpo.nome) throw new ErroCoach('Informe o nome.');
  if (!limpo.fim_plano && DURACAO_MESES[limpo.plano] > 1) limpo.fim_plano = somarMeses(limpo.inicio, DURACAO_MESES[limpo.plano]);
  if (!supabase) {
    if (alunoId) { demo.alunos = demo.alunos.map(a => (a.id === alunoId ? { ...a, ...limpo } : a)); return alunoId; }
    const novo = { ...limpo, id: id(), treinador_id: TREINADOR_DEMO };
    demo.alunos.push(novo); return novo.id;
  }
  if (alunoId) {
    const { error } = await supabase.from('alunos').update(limpo).eq('id', alunoId);
    if (error) throw new ErroCoach('Não consegui salvar.');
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
    const { data, error } = await supabase.from('convites').insert({ aluno_id: aluno.id, treinador_id: aluno.treinador_id }).select('token').single();
    if (error || !data) throw new ErroCoach('Não consegui gerar o convite.');
    token = data.token as string;
  }
  const base = process.env.EXPO_PUBLIC_APP_URL;
  return base ? `${base.replace(/\/$/, '')}/convite/${token}` : Linking.createURL(`/convite/${token}`);
}

export async function responderCheckin(checkinId: string, texto: string): Promise<void> {
  if (!supabase) { demo.checkins = demo.checkins.map(c => (c.id === checkinId ? { ...c, resposta_coach: texto } : c)); return; }
  const { error } = await supabase.from('checkins').update({ resposta_coach: texto }).eq('id', checkinId);
  if (error) throw new ErroCoach('Não consegui salvar a resposta.');
}

/** Marca o envio de fotos como avaliado e, se vier uma etapa, abre a nova etapa do protocolo (fechando a anterior na véspera). */
export async function avaliarEnvio(envio: EnvioCoach, resposta: string, etapa: NovaEtapa | null): Promise<void> {
  if (!supabase) {
    demo.envios = demo.envios.map(e => (e.id === envio.id ? { ...e, status: 'avaliado', resposta_coach: resposta } : e));
    if (etapa) demo.etapas.push({ ...etapa, id: id(), aluno_id: envio.aluno_id });
    return;
  }
  const treinador = await treinadorDoCoach();
  if (etapa) {
    const { data: abertas } = await supabase.from('etapas').select('id,inicio').eq('aluno_id', envio.aluno_id).is('fim', null);
    for (const t of abertas ?? []) if ((t.inicio as string) < etapa.inicio) await supabase.from('etapas').update({ fim: somarDias(etapa.inicio, -1) }).eq('id', t.id);
    const { error } = await supabase.from('etapas').insert({ ...etapa, aluno_id: envio.aluno_id, treinador_id: treinador, envio_fotos_id: envio.id });
    if (error) throw new ErroCoach('Não consegui criar a nova etapa.');
  }
  const { error } = await supabase.from('envios_fotos').update({ status: 'avaliado', resposta_coach: resposta, avaliado_em: new Date().toISOString() }).eq('id', envio.id);
  if (error) throw new ErroCoach('Não consegui marcar como avaliado.');
}

/** Registra um pagamento e avança o "pago até". mesesPagos = 1 para parcela mensal, ou a duração do plano se foi à vista. */
export async function registrarPagamento(aluno: AlunoCoach, mesesPagos = 1): Promise<Data> {
  const novo = proximoVencimento(aluno.pago_ate, hojeLocal(), aluno.dia_vencimento, mesesPagos);
  if (!supabase) { demo.alunos = demo.alunos.map(a => (a.id === aluno.id ? { ...a, pago_ate: novo } : a)); return novo; }
  const { error } = await supabase.from('alunos').update({ pago_ate: novo }).eq('id', aluno.id);
  if (error) throw new ErroCoach('Não consegui registrar o pagamento.');
  await supabase.from('pagamentos').insert({ aluno_id: aluno.id, treinador_id: aluno.treinador_id, valor: aluno.valor_mensal * mesesPagos, competencia: aluno.pago_ate });
  return novo;
}

export async function mudarPedido(pedidoId: string, status: Pedido['status']): Promise<void> {
  if (!supabase) { demo.pedidos = demo.pedidos.map(p => (p.id === pedidoId ? { ...p, status } : p)); return; }
  const { error } = await supabase.from('pedidos').update({ status }).eq('id', pedidoId);
  if (error) throw new ErroCoach('Não consegui atualizar o pedido.');
}

export const OBJETIVOS: Objetivo[] = ['deficit', 'manutencao', 'ganho', 'recomposicao'];
