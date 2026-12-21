import { useCallback, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import {
  excluirMinhaConta, minhasPreferenciasNotificacao, registrarTokenPush, salvarPreferenciasNotificacao,
  type PreferenciasNotificacao,
} from '../lib/dados.ts';
import { agendarLembretes, estadoPermissao, pedirPermissao, tokenPushDoAparelho, SUPORTA_NOTIFICACAO, type EstadoPermissao } from '../lib/notificacoes.ts';
import { MODO_DEMO } from '../lib/supabase.ts';
import { FONTES } from '../lib/tema.ts';
import { Botao, Carregando, Cartao, Tela, Texto, Titulo } from '../ui/base.tsx';

const DIAS: Array<[number, string]> = [[1, 'Dom'], [2, 'Seg'], [3, 'Ter'], [4, 'Qua'], [5, 'Qui'], [6, 'Sex'], [7, 'Sáb']];
const HORARIOS = [7, 9, 12, 17, 19, 21];

// Privacidade (LGPD), lembretes do Feedback Day e exclusão de conta.
// Texto em rascunho, aguardando revisão do advogado antes do piloto.
export default function Privacidade() {
  const app = useApp();
  const c = app.cores;
  const [prefs, setPrefs] = useState<PreferenciasNotificacao | null>(null);
  const [permissao, setPermissao] = useState<EstadoPermissao | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmacao, setConfirmacao] = useState('');

  useFocusEffect(useCallback(() => {
    if (!app.aluno) return;
    minhasPreferenciasNotificacao(app.aluno.id).then(setPrefs).catch(() => setPrefs(null));
    estadoPermissao().then(setPermissao).catch(() => setPermissao(null));
  }, [app.aluno]));

  if (app.carregando) return <Carregando />;
  if (!app.aluno) return <Redirect href="/" />;
  const aluno = app.aluno;

  async function salvar(novas: PreferenciasNotificacao) {
    setPrefs(novas); setAviso(null); setErro(null);
    try {
      await salvarPreferenciasNotificacao(aluno, novas);
      const n = await agendarLembretes(novas);
      setAviso(SUPORTA_NOTIFICACAO
        ? (novas.ativo && n ? `Lembretes salvos: ${n} por semana, às ${novas.hora}h.` : 'Lembretes desligados. Você pode religar quando quiser.')
        : 'Preferências salvas. No celular, os lembretes chegam como notificação; aqui na web é só a simulação.');
    } catch (e) { setErro((e as Error).message); }
  }

  async function ativarNotificacoes() {
    setOcupado(true); setErro(null); setAviso(null);
    try {
      const estado = await pedirPermissao();
      setPermissao(estado);
      if (estado === 'granted') {
        const token = await tokenPushDoAparelho();
        if (token) await registrarTokenPush(aluno, token, Platform.OS);
        if (prefs) await agendarLembretes(prefs);
        setAviso('Notificações ativadas neste aparelho. Só lembretes do Feedback Day e recados da equipe.');
      } else if (estado === 'web') {
        setAviso('Na web não há notificação do aparelho. No app do celular, este botão pede a permissão do sistema.');
      } else {
        setAviso('Sem problema: sem permissão, nenhum lembrete chega. Você pode ativar depois nas configurações do celular.');
      }
    } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  }

  async function excluir() {
    setOcupado(true); setErro(null);
    try {
      await excluirMinhaConta();
      await app.recarregar();
      router.replace('/');
    } catch (e) { setErro((e as Error).message); setOcupado(false); }
  }

  const chip = (ativo: boolean) => ({
    minHeight: 48, minWidth: 52, paddingHorizontal: 12, borderRadius: 999, alignItems: 'center' as const, justifyContent: 'center' as const,
    borderWidth: 1, borderColor: ativo ? c.destaque : c.linha, backgroundColor: ativo ? c.destaque : c.cartao2,
  });
  const chipTexto = (ativo: boolean) => ({
    fontFamily: FONTES.textoForte, fontSize: 15, color: ativo ? c.sobreDestaque : c.texto,
  });

  return (
    <Tela>
      <Botao titulo="← Voltar" tipo="secundario" onPress={() => router.back()} />
      <View>
        <Titulo>Privacidade e lembretes</Titulo>
        <Texto mudo tamanho={14}>Seus dados, suas regras. Aqui você controla os lembretes e pode apagar tudo, se quiser.</Texto>
      </View>

      <Cartao>
        <Titulo tamanho={26}>Lembretes do Feedback Day</Titulo>
        <Texto tamanho={14}>
          Duas vezes por semana, no dia e horário que você escolher, a gente te lembra do Feedback Day —
          leva 30 segundos e mantém sua sequência viva. Nada de cobrança nem pressão: é só um empurrãozinho carinhoso.
        </Texto>
        <Texto mudo tamanho={13}>
          {permissao === 'granted' ? 'Notificações ativadas neste aparelho.'
            : permissao === 'denied' ? 'Notificações desligadas no sistema. Para religar, use as configurações do celular.'
            : permissao === 'web' ? 'Você está na web: aqui as preferências ficam salvas como simulação; a notificação de verdade chega no app do celular.'
            : 'Permissão ainda não pedida neste aparelho.'}
        </Texto>
        <Botao titulo="Ativar notificações neste aparelho" tipo="secundario" ocupado={ocupado} onPress={ativarNotificacoes} />
        {prefs ? (
          <>
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: prefs.ativo }}
              onPress={() => salvar({ ...prefs, ativo: !prefs.ativo })}
              style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 52, height: 30, borderRadius: 15, padding: 3, backgroundColor: prefs.ativo ? c.destaque : c.cartao2, alignItems: prefs.ativo ? 'flex-end' : 'flex-start' }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#f2f0f0' }} />
              </View>
              <Text style={{ fontFamily: FONTES.textoForte, fontSize: 15, color: c.texto }}>
                {prefs.ativo ? 'Lembretes ligados' : 'Lembretes desligados'}
              </Text>
            </Pressable>
            <Texto forte tamanho={14}>Dias da semana (escolha 2)</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DIAS.map(([dia, nome]) => {
                const ativo = prefs.dias.includes(dia);
                return (
                  <Pressable key={dia} accessibilityRole="checkbox" accessibilityState={{ checked: ativo }} style={chip(ativo)}
                    onPress={() => {
                      const dias = ativo ? prefs.dias.filter(d => d !== dia) : [...prefs.dias, dia].sort((a, b) => a - b).slice(-2);
                      salvar({ ...prefs, dias });
                    }}>
                    <Text style={chipTexto(ativo)}>{nome}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Texto forte tamanho={14}>Horário</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {HORARIOS.map(h => (
                <Pressable key={h} accessibilityRole="radio" accessibilityState={{ selected: prefs.hora === h }} style={chip(prefs.hora === h)}
                  onPress={() => salvar({ ...prefs, hora: h, minuto: 0 })}>
                  <Text style={chipTexto(prefs.hora === h)}>{h}h</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : <Carregando />}
      </Cartao>

      <Cartao>
        <Titulo tamanho={26}>O que o App GT guarda de você</Titulo>
        <Texto forte tamanho={14}>Dados de cadastro</Texto>
        <Texto tamanho={14}>Nome, e-mail, WhatsApp, plano e datas do seu acompanhamento.</Texto>
        <Texto forte tamanho={14}>Dados de saúde (com seu consentimento)</Texto>
        <Texto tamanho={14}>Peso, notas de treino, dieta, sono e energia, treinos marcados e as fotos de avaliação que você envia. As fotos ficam em pasta privada: só você e a equipe da GT veem, por links temporários.</Texto>
        <Texto forte tamanho={14}>Uso do app</Texto>
        <Texto tamanho={14}>Feedback Days, pedidos (SOS, conversa, aula, avaliação, renovação), protocolos SOS, pagamentos registrados pela equipe e o token de notificação deste aparelho.</Texto>
        <Texto forte tamanho={14}>Para quê</Texto>
        <Texto tamanho={14}>Ajustar seu treino e sua dieta, calcular sequência, nível e Fatura, te lembrar do Feedback Day e te dar suporte. Não vendemos nem compartilhamos seus dados com terceiros para publicidade.</Texto>
        <Texto forte tamanho={14}>Seus direitos (LGPD)</Texto>
        <Texto tamanho={14}>Você pode pedir para ver, corrigir ou apagar seus dados, e retirar o consentimento, a qualquer momento — pelo app ou falando com a equipe no WhatsApp.</Texto>
        <Texto mudo tamanho={12}>
          Política de privacidade em rascunho (versão do termo {app.config?.versao_termo ?? '2027-01'}), aguardando revisão do advogado antes do piloto.
        </Texto>
      </Cartao>

      <Cartao style={{ borderWidth: 1, borderColor: '#ff6b6b' }}>
        <Titulo tamanho={26}>Excluir minha conta e meus dados</Titulo>
        <Texto tamanho={14}>
          Isso apaga para sempre: seu cadastro, Feedback Days, pesos, fotos de avaliação, pedidos, protocolos,
          pagamentos registrados, nível e sequência. Não dá para desfazer nem recuperar depois.
          Seu plano com a GT não é cancelado por aqui — para isso, fale com a equipe.
        </Texto>
        <Texto mudo tamanho={13}>Para confirmar, digite EXCLUIR abaixo.</Texto>
        <TextInput value={confirmacao} onChangeText={setConfirmacao} autoCapitalize="characters"
          placeholder="EXCLUIR" placeholderTextColor={c.mudo} accessibilityLabel="Digite EXCLUIR para confirmar"
          style={{ backgroundColor: c.cartao2, borderColor: c.linha, borderWidth: 1, borderRadius: 12, minHeight: 52, paddingHorizontal: 12, color: c.texto, fontFamily: FONTES.textoForte, fontSize: 16 }} />
        <Botao titulo={MODO_DEMO ? 'Excluir tudo (simulação da demonstração)' : 'Excluir minha conta e meus dados'}
          desativado={confirmacao.trim().toUpperCase() !== 'EXCLUIR'} ocupado={ocupado} onPress={excluir} />
      </Cartao>

      {aviso ? <Texto tamanho={14}>{aviso}</Texto> : null}
      {erro ? <Texto tamanho={14} style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
    </Tela>
  );
}
