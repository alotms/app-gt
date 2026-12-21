// Regras de negócio do App GT.
// Funções puras, sem dependências: usadas pelo app do aluno, pelo painel do coach e pelos testes.
// Datas sempre no formato 'AAAA-MM-DD', no fuso local da GT (America/Campo_Grande).

export type Data = string;
export type Plano = 'mensal' | 'trimestral' | 'semestral' | 'anual' | 'presencial';
export type NivelId = 'entrada' | 'preto' | 'fosco';
export type Tema = 'ela' | 'ele';
export type FaixaRisco = 'verde' | 'amarelo' | 'vermelho';
export type EtapaRegua = 'lembrete' | 'vence_hoje' | 'atraso_leve' | 'atraso' | 'atraso_grave';

export const FUSO_GT = 'America/Campo_Grande';
export const DURACAO_MESES: Record<Plano, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12, presencial: 1 };

// ---------- Datas ----------

/** Hoje no fuso da GT. Nunca usar toISOString para "hoje": em UTC o dia vira antes da meia-noite local. */
export function hojeLocal(agora: Date = new Date(), fuso: string = FUSO_GT): Data {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

function partes(d: Data): [number, number, number] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error(`Data inválida: ${d}`);
  const [a, m, dia] = d.split('-').map(Number);
  return [a, m, dia];
}
function emDiasUTC(d: Data): number {
  const [a, m, dia] = partes(d);
  return Date.UTC(a, m - 1, dia) / 864e5;
}
function deDiasUTC(n: number): Data {
  const x = new Date(n * 864e5);
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
}

/** Dias de `de` até `ate` (positivo se `ate` vem depois). */
export function diasEntre(de: Data, ate: Data): number {
  return Math.round(emDiasUTC(ate) - emDiasUTC(de));
}
export function somarDias(d: Data, n: number): Data {
  return deDiasUTC(emDiasUTC(d) + n);
}
/** Soma meses mantendo o dia (ou o último dia do mês, se não existir). */
export function somarMeses(d: Data, n: number, dia?: number): Data {
  const [a, m, dd] = partes(d);
  const alvo = new Date(Date.UTC(a, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia ?? dd, ultimo));
  return deDiasUTC(alvo.getTime() / 864e5);
}
/** Segunda-feira da semana da data (semana de segunda a domingo). */
export function segundaDaSemana(d: Data): Data {
  const n = emDiasUTC(d);
  const diaSemana = new Date(n * 864e5).getUTCDay(); // 0 = domingo
  return deDiasUTC(n - ((diaSemana + 6) % 7));
}
/** Meses completos entre duas datas. */
export function mesesCompletos(de: Data, ate: Data): number {
  const [a1, m1, d1] = partes(de);
  const [a2, m2, d2] = partes(ate);
  let m = (a2 - a1) * 12 + (m2 - m1);
  if (d2 < d1) m -= 1;
  return Math.max(0, m);
}

// ---------- Ciclo e sequência ----------

export interface AlunoCiclo { inicio: Data; fim_plano?: Data | null; plano: Plano }

/** Início do ciclo atual: fim do plano menos a duração do plano, nunca antes do início do aluno. */
export function inicioDoCiclo(a: AlunoCiclo, hoje: Data): Data {
  let ini = a.inicio;
  if (a.fim_plano) {
    const c = somarMeses(a.fim_plano, -DURACAO_MESES[a.plano]);
    if (diasEntre(ini, c) > 0) ini = c;
  }
  if (diasEntre(hoje, ini) > 0) ini = somarDias(hoje, -30);
  return ini;
}

/** Semanas de calendário (segunda a domingo) tocadas pelo período, incluindo a atual. */
export function semanasDoPeriodo(de: Data, ate: Data): number {
  return Math.floor(diasEntre(segundaDaSemana(de), segundaDaSemana(ate)) / 7) + 1;
}

/**
 * Sequência atual: semanas seguidas com pelo menos 1 Feedback Day, contando para trás.
 * A semana atual sem feedback ainda não quebra a sequência (o aluno tem até domingo).
 */
export function sequenciaAtual(datasCheckin: Data[], hoje: Data): number {
  const semanas = new Set(datasCheckin.map(segundaDaSemana));
  let s = segundaDaSemana(hoje);
  if (!semanas.has(s)) s = somarDias(s, -7);
  let n = 0;
  while (semanas.has(s)) { n++; s = somarDias(s, -7); }
  return n;
}

/** Maior sequência de semanas seguidas com feedback. */
export function recordeSequencia(datasCheckin: Data[]): number {
  const sem = [...new Set(datasCheckin.map(segundaDaSemana))].sort();
  let best = 0, run = 0, ant: Data | null = null;
  for (const s of sem) {
    run = ant && diasEntre(ant, s) === 7 ? run + 1 : 1;
    best = Math.max(best, run);
    ant = s;
  }
  return best;
}

// ---------- Constância, nível e saldo ----------

export interface Constancia { enviados: number; previstos: number; taxa: number }

/** Constância no período: Feedback Days enviados / previstos (2 por semana). Conta no máximo 2 por semana. */
export function constancia(datasCheckin: Data[], de: Data, ate: Data, porSemana = 2): Constancia {
  const previstos = semanasDoPeriodo(de, ate) * porSemana;
  const porSem = new Map<Data, number>();
  for (const d of datasCheckin) {
    if (diasEntre(de, d) < 0 || diasEntre(d, ate) < 0) continue;
    const s = segundaDaSemana(d);
    porSem.set(s, Math.min(porSemana, (porSem.get(s) ?? 0) + 1));
  }
  const enviados = [...porSem.values()].reduce((x, y) => x + y, 0);
  return { enviados, previstos, taxa: previstos ? Math.min(1, enviados / previstos) : 0 };
}

export interface RegraNivel { id: NivelId; meses: number; taxa: number }
/** Padrão da GT. Na versão final vem de config_treinador. */
export const NIVEIS_PADRAO: RegraNivel[] = [
  { id: 'entrada', meses: 0, taxa: 0 },
  { id: 'preto', meses: 3, taxa: 0.6 },
  { id: 'fosco', meses: 6, taxa: 0.8 },
];

export function calcularNivel(meses: number, taxa: number, regras: RegraNivel[] = NIVEIS_PADRAO): { atual: RegraNivel; proximo: RegraNivel | null } {
  const ordenadas = [...regras].sort((a, b) => a.meses - b.meses);
  let i = 0;
  ordenadas.forEach((r, k) => { if (meses >= r.meses && taxa >= r.taxa) i = k; });
  return { atual: ordenadas[i], proximo: ordenadas[i + 1] ?? null };
}

/** Nome exibido do nível. O nível de entrada muda conforme o tema. */
export function nomeNivel(id: NivelId, tema: Tema): string {
  if (id === 'entrada') return tema === 'ele' ? 'Amarelo' : 'Rosa';
  return id === 'preto' ? 'Preto' : 'Fosco';
}

const media = (v: Array<number | null | undefined>): number | null => {
  const n = v.filter((x): x is number => typeof x === 'number' && !Number.isNaN(x));
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
};
export { media };

/** Saldo do ciclo = constância × 60 + média treino × 2 + média dieta × 2, de 0 a 100. */
export function saldoDoCiclo(taxa: number, mediaTreino: number | null, mediaDieta: number | null): number {
  const s = Math.min(1, Math.max(0, taxa)) * 60 + (mediaTreino ?? 0) * 2 + (mediaDieta ?? 0) * 2;
  return Math.max(0, Math.min(100, Math.round(s)));
}

// ---------- Score de risco (só o coach vê) ----------

export interface EntradaRisco {
  hoje: Data;
  inicio: Data;
  ultimoCheckin?: Data | null;
  pagoAte?: Data | null;
  ultimos2?: Array<{ treino: number; dieta: number }>;
  fimPlano?: Data | null;
}
export interface Risco { score: number; faixa: FaixaRisco; motivos: string[] }

export function scoreDeRisco(e: EntradaRisco): Risco {
  const motivos: string[] = [];
  let s = 0;
  const base = e.ultimoCheckin ?? e.inicio;
  const sem = diasEntre(base, e.hoje);
  if (sem > 3) { s += Math.min(35, (sem - 3) * 5); motivos.push(`${sem} dias sem Feedback Day`); }
  if (e.pagoAte) {
    const atraso = diasEntre(e.pagoAte, e.hoje);
    if (atraso > 0) { s += Math.min(30, 6 + atraso * 2); motivos.push(`${atraso} dias em atraso`); }
  }
  const u = (e.ultimos2 ?? []).slice(0, 2);
  if (u.length) {
    const m = u.reduce((x, c) => x + (c.treino + c.dieta) / 2, 0) / u.length;
    if (m < 7) { s += Math.min(25, Math.round((7 - m) * 5)); motivos.push(`aderência ${m.toFixed(1).replace('.', ',')}`); }
  }
  if (e.fimPlano) {
    const f = diasEntre(e.hoje, e.fimPlano);
    if (f < 0) { s += 10; motivos.push('plano vencido'); }
    else if (f <= 15) { s += 10; motivos.push(`plano termina em ${f} dias`); }
  }
  const score = Math.min(100, s);
  return { score, faixa: score >= 60 ? 'vermelho' : score >= 35 ? 'amarelo' : 'verde', motivos };
}

// ---------- Cobrança ----------

/** Etapa da régua de cobrança pelo número de dias até (positivo) ou desde (negativo) o vencimento. */
export function etapaDaRegua(pagoAte: Data, hoje: Data): EtapaRegua | null {
  const d = diasEntre(hoje, pagoAte);
  if (d > 3) return null;
  if (d > 0) return 'lembrete';
  if (d === 0) return 'vence_hoje';
  if (d >= -6) return 'atraso_leve';
  if (d >= -14) return 'atraso';
  return 'atraso_grave';
}

/**
 * Novo "pago até" depois de registrar um pagamento.
 * Parcela mensal: avança 1 mês. Plano pago à vista: passe mesesPagos = duração do plano.
 */
export function proximoVencimento(pagoAte: Data | null, hoje: Data, diaVencimento: number, mesesPagos = 1): Data {
  const base = pagoAte ?? hoje;
  return somarMeses(base, mesesPagos, diaVencimento);
}

// ---------- WhatsApp ----------

/** Link wa.me com mensagem pronta. Número brasileiro sem DDI ganha 55. Sem número, o WhatsApp pede o contato. */
export function linkWhatsApp(numero: string | null | undefined, texto: string): string {
  let n = String(numero ?? '').replace(/\D/g, '');
  if (n && n.length <= 11) n = '55' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? '';
}

// ---------- Evolução: etapas do protocolo e linha do tempo ----------

export type Objetivo = 'deficit' | 'manutencao' | 'ganho' | 'recomposicao';
export const NOME_OBJETIVO: Record<Objetivo, string> = { deficit: 'Déficit calórico', manutencao: 'Manutenção', ganho: 'Ganho de massa', recomposicao: 'Recomposição' };

/** Uma etapa do protocolo definida pelo coach: vale de `inicio` até `fim` (ou até a próxima etapa, ou hoje). */
export interface Etapa {
  id: string; nome: string; inicio: Data; fim?: Data | null; objetivo: Objetivo; calorias: number;
  proteina_g?: number | null; carbo_g?: number | null; gordura_g?: number | null; foco_treino?: string | null;
}
export interface CheckinEvolucao { data: Data; treino: number; dieta: number; peso: number | null }

export interface MetricaEtapa {
  etapa: Etapa; fimEfetivo: Data; dias: number;
  feedbacks: number; constancia: number;
  pesoInicio: number | null; pesoFim: number | null; variacaoPeso: number | null; variacaoSemanal: number | null;
  mediaTreino: number | null; mediaDieta: number | null;
}

const arred1 = (x: number) => Math.round(x * 10) / 10;

/** Métricas de cada etapa a partir dos Feedback Days registrados nela. Etapas em ordem cronológica. */
export function metricasPorEtapa(etapas: Etapa[], checkins: CheckinEvolucao[], hoje: Data): MetricaEtapa[] {
  const ord = [...etapas].sort((a, b) => a.inicio.localeCompare(b.inicio));
  return ord.map((e, i) => {
    const prox = ord[i + 1];
    let fim = e.fim ?? (prox ? somarDias(prox.inicio, -1) : hoje);
    if (diasEntre(hoje, fim) > 0) fim = hoje;
    const doPeriodo = checkins.filter(c => c.data >= e.inicio && c.data <= fim).sort((a, b) => a.data.localeCompare(b.data));
    const pesos = doPeriodo.filter(c => typeof c.peso === 'number') as Array<CheckinEvolucao & { peso: number }>;
    const pIni = pesos.length ? pesos[0].peso : null;
    const pFim = pesos.length ? pesos[pesos.length - 1].peso : null;
    const dias = diasEntre(e.inicio, fim) + 1;
    const varP = pesos.length > 1 ? arred1(pFim! - pIni!) : null;
    const diasPeso = pesos.length > 1 ? diasEntre(pesos[0].data, pesos[pesos.length - 1].data) : 0;
    return {
      etapa: e, fimEfetivo: fim, dias,
      feedbacks: doPeriodo.length,
      constancia: constancia(doPeriodo.map(c => c.data), e.inicio, fim).taxa,
      pesoInicio: pIni, pesoFim: pFim, variacaoPeso: varP,
      variacaoSemanal: varP !== null && diasPeso >= 7 ? arred1(varP / (diasPeso / 7)) : null,
      mediaTreino: media(doPeriodo.map(c => c.treino)), mediaDieta: media(doPeriodo.map(c => c.dieta)),
    };
  });
}

export interface EvolucaoGeral { pesoInicial: number | null; pesoAtual: number | null; variacao: number | null; semanas: number; constancia: number; feedbacks: number }

/** Visão geral desde o início do aluno. */
export function evolucaoGeral(inicio: Data, checkins: CheckinEvolucao[], hoje: Data): EvolucaoGeral {
  const ord = [...checkins].filter(c => c.data >= inicio && c.data <= hoje).sort((a, b) => a.data.localeCompare(b.data));
  const pesos = ord.map(c => c.peso).filter((p): p is number => typeof p === 'number');
  return {
    pesoInicial: pesos[0] ?? null, pesoAtual: pesos.length ? pesos[pesos.length - 1] : null,
    variacao: pesos.length > 1 ? arred1(pesos[pesos.length - 1] - pesos[0]) : null,
    semanas: semanasDoPeriodo(inicio, hoje), constancia: constancia(ord.map(c => c.data), inicio, hoje).taxa, feedbacks: ord.length,
  };
}

// ---------- Foto guia: nível do celular ----------

export interface Nivelamento { lateral: number; frente: number; alinhado: boolean }

/**
 * Inclinação do celular em pé (retrato) a partir do acelerômetro, em graus.
 * Usa valores absolutos para funcionar igual no iPhone e no Android (os sinais dos eixos diferem).
 * Alinhado: até 3° para os lados e até 5° para frente ou para trás.
 */
export function nivelamento(x: number, y: number, z: number, tolLateral = 3, tolFrente = 5): Nivelamento {
  const vertical = Math.max(Math.abs(y), 1e-6);
  const lateral = Math.round((Math.atan2(Math.abs(x), vertical) * 180) / Math.PI);
  const frente = Math.round((Math.atan2(Math.abs(z), vertical) * 180) / Math.PI);
  return { lateral, frente, alinhado: lateral <= tolLateral && frente <= tolFrente };
}
