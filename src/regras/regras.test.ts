/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hojeLocal, diasEntre, somarMeses, segundaDaSemana, mesesCompletos, inicioDoCiclo, semanasDoPeriodo,
  sequenciaAtual, recordeSequencia, constancia, calcularNivel, nomeNivel, saldoDoCiclo, scoreDeRisco,
  etapaDaRegua, proximoVencimento, linkWhatsApp,
} from './regras.ts';

test('hoje usa o fuso de Campo Grande, não UTC', () => {
  // 20/12/2026 às 23h30 em Campo Grande = 21/12 03h30 UTC
  assert.equal(hojeLocal(new Date('2026-12-21T03:30:00Z')), '2026-12-20');
});

test('datas: diferença, meses e segunda-feira', () => {
  assert.equal(diasEntre('2026-12-20', '2027-01-05'), 16);
  assert.equal(somarMeses('2027-01-31', 1), '2027-02-28');
  assert.equal(somarMeses('2026-12-10', 1, 10), '2027-01-10');
  assert.equal(somarMeses('2026-12-28', -3), '2026-09-28');
  assert.equal(segundaDaSemana('2026-12-20'), '2026-12-14'); // domingo -> segunda anterior
  assert.equal(segundaDaSemana('2026-12-21'), '2026-12-21');
  assert.equal(mesesCompletos('2026-07-25', '2026-12-20'), 4);
  assert.equal(mesesCompletos('2026-07-20', '2026-12-20'), 5);
});

test('ciclo começa no fim do plano menos a duração', () => {
  assert.equal(inicioDoCiclo({ inicio: '2026-01-10', fim_plano: '2027-01-10', plano: 'trimestral' }, '2026-12-20'), '2026-10-10');
  assert.equal(inicioDoCiclo({ inicio: '2026-11-01', fim_plano: '2027-03-01', plano: 'semestral' }, '2026-12-20'), '2026-11-01');
  assert.equal(inicioDoCiclo({ inicio: '2026-12-01', plano: 'mensal' }, '2026-12-20'), '2026-12-01');
});

test('sequência: a semana atual vazia não quebra', () => {
  const hoje = '2026-12-16'; // quarta
  const datas = ['2026-11-24', '2026-12-01', '2026-12-08']; // 3 semanas anteriores
  assert.equal(sequenciaAtual(datas, hoje), 3);
  assert.equal(sequenciaAtual([...datas, '2026-12-15'], hoje), 4);
  assert.equal(sequenciaAtual(['2026-11-24', '2026-12-08'], hoje), 1); // furo na semana de 01/12
  assert.equal(sequenciaAtual([], hoje), 0);
});

test('recorde de sequência', () => {
  assert.equal(recordeSequencia(['2026-10-05', '2026-10-12', '2026-10-19', '2026-11-02', '2026-11-09']), 3);
  assert.equal(recordeSequencia([]), 0);
});

test('constância: 2 previstos por semana, no máximo 2 contam', () => {
  assert.equal(semanasDoPeriodo('2026-12-01', '2026-12-20'), 3);
  const c = constancia(['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-09'], '2026-12-01', '2026-12-20');
  assert.deepEqual(c, { enviados: 3, previstos: 6, taxa: 0.5 });
});

test('níveis: entrada, Preto e Fosco', () => {
  assert.equal(calcularNivel(2, 0.95).atual.id, 'entrada');
  assert.equal(calcularNivel(3, 0.6).atual.id, 'preto');
  assert.equal(calcularNivel(5, 0.9).atual.id, 'preto');
  assert.equal(calcularNivel(5, 0.9).proximo?.id, 'fosco');
  assert.equal(calcularNivel(6, 0.8).atual.id, 'fosco');
  assert.equal(calcularNivel(6, 0.8).proximo, null);
  assert.equal(calcularNivel(8, 0.5).atual.id, 'entrada');
  assert.equal(nomeNivel('entrada', 'ela'), 'Rosa');
  assert.equal(nomeNivel('entrada', 'ele'), 'Amarelo');
});

test('saldo do ciclo', () => {
  assert.equal(saldoDoCiclo(1, 10, 10), 100);
  assert.equal(saldoDoCiclo(0.5, 7, 6), 56);
  assert.equal(saldoDoCiclo(0, null, null), 0);
});

test('score de risco segue a especificação', () => {
  const r = scoreDeRisco({ hoje: '2026-12-20', inicio: '2026-09-01', ultimoCheckin: '2026-12-08', pagoAte: '2026-12-10', ultimos2: [{ treino: 5, dieta: 4 }], fimPlano: null });
  // 12 dias sem feedback: (12-3)*5=45 -> 35; atraso 10: 6+20=26; aderência 4,5: 12,5 -> 13
  assert.equal(r.score, 74);
  assert.equal(r.faixa, 'vermelho');
  const ok = scoreDeRisco({ hoje: '2026-12-20', inicio: '2026-09-01', ultimoCheckin: '2026-12-19', pagoAte: '2027-01-10', ultimos2: [{ treino: 9, dieta: 8 }] });
  assert.equal(ok.score, 0);
  assert.equal(ok.faixa, 'verde');
  const fim = scoreDeRisco({ hoje: '2026-12-20', inicio: '2026-09-01', ultimoCheckin: '2026-12-19', fimPlano: '2026-12-28' });
  assert.equal(fim.score, 10);
});

test('régua de cobrança', () => {
  assert.equal(etapaDaRegua('2026-12-25', '2026-12-20'), null);
  assert.equal(etapaDaRegua('2026-12-23', '2026-12-20'), 'lembrete');
  assert.equal(etapaDaRegua('2026-12-20', '2026-12-20'), 'vence_hoje');
  assert.equal(etapaDaRegua('2026-12-15', '2026-12-20'), 'atraso_leve');
  assert.equal(etapaDaRegua('2026-12-10', '2026-12-20'), 'atraso');
  assert.equal(etapaDaRegua('2026-12-01', '2026-12-20'), 'atraso_grave');
});

test('pagamento avança o vencimento', () => {
  assert.equal(proximoVencimento('2026-12-10', '2026-12-20', 10), '2027-01-10');
  assert.equal(proximoVencimento('2026-12-25', '2026-12-20', 25, 3), '2027-03-25');
  assert.equal(proximoVencimento(null, '2026-12-20', 5), '2027-01-05');
});

test('link do WhatsApp', () => {
  assert.equal(linkWhatsApp('(67) 99999-0000', 'Oi'), 'https://wa.me/5567999990000?text=Oi');
  assert.equal(linkWhatsApp('', 'a b'), 'https://wa.me/?text=a%20b');
});

import { metricasPorEtapa, evolucaoGeral } from './regras.ts';

test('métricas por etapa do protocolo', () => {
  const etapas = [
    { id: 'b', nome: 'Déficit', inicio: '2026-11-02', objetivo: 'deficit' as const, calorias: 1600 },
    { id: 'a', nome: 'Adaptação', inicio: '2026-10-05', objetivo: 'manutencao' as const, calorias: 1900 },
  ];
  const ck = [
    { data: '2026-10-06', treino: 8, dieta: 7, peso: 70 },
    { data: '2026-10-20', treino: 6, dieta: 5, peso: 69.6 },
    { data: '2026-11-03', treino: 9, dieta: 8, peso: 69.4 },
    { data: '2026-11-17', treino: 9, dieta: 9, peso: 68.2 },
  ];
  const m = metricasPorEtapa(etapas, ck, '2026-11-20');
  assert.equal(m[0].etapa.id, 'a');                 // ordem cronológica
  assert.equal(m[0].fimEfetivo, '2026-11-01');      // termina na véspera da próxima
  assert.equal(m[0].variacaoPeso, -0.4);
  assert.equal(m[0].mediaTreino, 7);
  assert.equal(m[1].fimEfetivo, '2026-11-20');      // etapa atual vai até hoje
  assert.equal(m[1].variacaoPeso, -1.2);
  assert.equal(m[1].variacaoSemanal, -0.6);         // 1,2 kg em 14 dias
  assert.equal(m[1].feedbacks, 2);
});

test('evolução geral', () => {
  const g = evolucaoGeral('2026-10-05', [
    { data: '2026-10-06', treino: 8, dieta: 7, peso: 70 },
    { data: '2026-11-17', treino: 9, dieta: 9, peso: 68.2 },
    { data: '2026-11-18', treino: 9, dieta: 9, peso: null },
  ], '2026-11-20');
  assert.equal(g.pesoInicial, 70);
  assert.equal(g.pesoAtual, 68.2);
  assert.equal(g.variacao, -1.8);
  assert.equal(g.feedbacks, 3);
});

import { nivelamento } from './regras.ts';

test('nível do celular para a foto guia', () => {
  assert.deepEqual(nivelamento(0, -1, 0), { lateral: 0, frente: 0, alinhado: true });
  assert.equal(nivelamento(0.02, 0.99, -0.05).alinhado, true);   // sinais invertidos (Android) também valem
  assert.equal(nivelamento(0.17, -0.98, 0).lateral, 10);          // tombado ~10° para o lado
  assert.equal(nivelamento(0.17, -0.98, 0).alinhado, false);
  assert.equal(nivelamento(0, -0.94, 0.34).frente, 20);           // inclinado ~20° para trás
});
