import type { Tema } from '../regras/regras.ts';

export const FONTES = {
  titulo: 'BebasNeue_400Regular',
  texto: 'Montserrat_400Regular',
  textoForte: 'Montserrat_600SemiBold',
  negrito: 'Montserrat_700Bold',
};

export interface Cores {
  fundo: string; cartao: string; cartao2: string; texto: string; mudo: string; linha: string;
  destaque: string; destaqueClaro: string; sobreDestaque: string; selecionado: string;
}

const BASE = { fundo: '#0b0b0b', cartao: '#161616', cartao2: '#1f1f1f', texto: '#f2f0f0', mudo: '#9d9898', linha: '#2a2a2a' };

/** Cores do tema. A cor de destaque pode vir de config_treinador. */
export function cores(tema: Tema, destaque?: string): Cores {
  if (tema === 'ele') {
    return { ...BASE, destaque: destaque ?? '#f0b90b', destaqueClaro: '#ffd23f', sobreDestaque: '#0b0b0b', selecionado: '#2b2408' };
  }
  return { ...BASE, destaque: destaque ?? '#c25a72', destaqueClaro: '#ff8fa6', sobreDestaque: '#ffffff', selecionado: '#2a1519' };
}
