import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  meuAluno, minhaConfig, meusCheckins, meusTreinos, estaLogado, jaConsentiu, souCoach,
  type Aluno, type Checkin, type Config,
} from './dados.ts';
import {
  hojeLocal, inicioDoCiclo, constancia, sequenciaAtual, recordeSequencia, mesesCompletos, calcularNivel,
  saldoDoCiclo, media, nomeNivel, segundaDaSemana, somarDias, type RegraNivel,
} from '../regras/regras.ts';
import { cores, type Cores } from './tema.ts';

export interface Resumo {
  hoje: string; inicioCiclo: string; enviados: number; previstos: number; taxa: number;
  sequencia: number; recorde: number; meses: number; nivel: RegraNivel; proximo: RegraNivel | null;
  nomeNivel: string; nomeProximo: string | null; saldo: number; mediaTreino: number | null; mediaDieta: number | null;
  mediaSono: number | null; variacaoPeso: number | null; semanas12: number[]; feedbackHoje: boolean;
}

interface Estado {
  carregando: boolean; logado: boolean; coach: boolean; aluno: Aluno | null; config: Config | null; consentiu: boolean;
  checkins: Checkin[]; treinos: string[]; resumo: Resumo | null; cores: Cores; erro: string | null;
  recarregar: () => Promise<void>;
}

const Ctx = createContext<Estado | null>(null);

export function calcularResumo(aluno: Aluno, checkins: Checkin[], niveis: RegraNivel[]): Resumo {
  const hoje = hojeLocal();
  const ini = inicioDoCiclo(aluno, hoje);
  const datas = checkins.map(c => c.data);
  const doCiclo = checkins.filter(c => c.data >= ini && c.data <= hoje);
  const k = constancia(datas, ini, hoje);
  const meses = mesesCompletos(aluno.inicio, hoje);
  const { atual, proximo } = calcularNivel(meses, k.taxa, niveis);
  const mt = media(doCiclo.map(c => c.treino)), md = media(doCiclo.map(c => c.dieta));
  const pesos = [...doCiclo].sort((a, b) => a.data.localeCompare(b.data)).map(c => c.peso).filter((p): p is number => typeof p === 'number');
  const segAtual = segundaDaSemana(hoje);
  const semanas12 = Array.from({ length: 12 }, (_, i) => {
    const s = somarDias(segAtual, -(11 - i) * 7), f = somarDias(s, 6);
    return datas.filter(d => d >= s && d <= f).length;
  });
  return {
    hoje, inicioCiclo: ini, enviados: k.enviados, previstos: k.previstos, taxa: k.taxa,
    sequencia: sequenciaAtual(datas, hoje), recorde: recordeSequencia(datas), meses,
    nivel: atual, proximo, nomeNivel: nomeNivel(atual.id, aluno.tema), nomeProximo: proximo ? nomeNivel(proximo.id, aluno.tema) : null,
    saldo: saldoDoCiclo(k.taxa, mt, md), mediaTreino: mt, mediaDieta: md, mediaSono: media(doCiclo.map(c => c.sono)),
    variacaoPeso: pesos.length > 1 ? Number((pesos[pesos.length - 1] - pesos[0]).toFixed(1)) : null,
    semanas12, feedbackHoje: datas.includes(hoje),
  };
}

export function ProvedorApp({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Omit<Estado, 'recarregar' | 'resumo' | 'cores'>>({
    carregando: true, logado: false, coach: false, aluno: null, config: null, consentiu: false, checkins: [], treinos: [], erro: null,
  });

  const recarregar = useCallback(async () => {
    try {
      const logado = await estaLogado();
      if (!logado) { setS(x => ({ ...x, carregando: false, logado: false, coach: false, aluno: null })); return; }
      if (await souCoach()) { setS(x => ({ ...x, carregando: false, logado: true, coach: true, aluno: null, erro: null })); return; }
      const aluno = await meuAluno();
      if (!aluno) { setS(x => ({ ...x, carregando: false, logado: true, coach: false, aluno: null })); return; }
      const config = await minhaConfig(aluno.treinador_id);
      const [checkins, treinos, consentiu] = await Promise.all([meusCheckins(aluno.id), meusTreinos(aluno.id), jaConsentiu(aluno, config.versao_termo)]);
      setS({ carregando: false, logado: true, coach: false, aluno, config, consentiu, checkins, treinos, erro: null });
    } catch (e) {
      setS(x => ({ ...x, carregando: false, erro: e instanceof Error ? e.message : 'Erro ao carregar.' }));
    }
  }, []);

  useEffect(() => { recarregar(); }, [recarregar]);

  const valor = useMemo<Estado>(() => ({
    ...s,
    recarregar,
    resumo: s.aluno && s.config ? calcularResumo(s.aluno, s.checkins, s.config.niveis) : null,
    cores: cores(s.aluno?.tema ?? 'ela'),
  }), [s, recarregar]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useApp(): Estado {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fora do ProvedorApp');
  return v;
}
