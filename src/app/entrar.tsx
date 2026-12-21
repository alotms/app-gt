import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { enviarCodigo, confirmarCodigo, aceitarConvite, demoEntrarComoCoach } from '../lib/dados.ts';
import { MODO_DEMO } from '../lib/supabase.ts';
import { Botao, Tela, Texto, Titulo } from '../ui/base.tsx';
import { FONTES } from '../lib/tema.ts';

export default function Entrar() {
  const app = useApp();
  const { convite } = useLocalSearchParams<{ convite?: string }>();
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [etapa, setEtapa] = useState<'email' | 'codigo'>(MODO_DEMO ? 'codigo' : 'email');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const campo = {
    backgroundColor: app.cores.cartao2, borderColor: app.cores.linha, borderWidth: 1, borderRadius: 12,
    minHeight: 52, paddingHorizontal: 14, color: app.cores.texto, fontFamily: FONTES.texto, fontSize: 17,
  } as const;

  async function pedirCodigo() {
    setErro(null); setOcupado(true);
    try { await enviarCodigo(email); setEtapa('codigo'); } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  }
  async function confirmar() {
    setErro(null); setOcupado(true);
    try {
      await confirmarCodigo(email, codigo);
      if (convite) await aceitarConvite(String(convite));
      await app.recarregar();
      router.replace('/');
    } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  }

  return (
    <Tela>
      <View style={{ height: 40 }} />
      <Titulo tamanho={52}>App <Titulo tamanho={52} cor={app.cores.destaque}>GT</Titulo></Titulo>
      <Texto mudo>{convite ? 'Seu convite chegou. Entre com seu e-mail para ativar.' : 'Entre com o e-mail cadastrado na GT. Sem senha: mandamos um código.'}</Texto>
      {MODO_DEMO ? (
        <>
          <Texto mudo tamanho={13}>Modo demonstração: nenhum servidor ligado. Toque em entrar para ver o app com dados de exemplo.</Texto>
          <Botao titulo="Entrar como aluna" onPress={confirmar} ocupado={ocupado} />
          <Botao titulo="Entrar como coach (painel)" tipo="secundario" onPress={async () => { demoEntrarComoCoach(); await app.recarregar(); router.replace('/'); }} />
        </>
      ) : etapa === 'email' ? (
        <>
          <TextInput style={campo} value={email} onChangeText={setEmail} placeholder="seu@email.com" placeholderTextColor={app.cores.mudo}
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" accessibilityLabel="E-mail" />
          <Botao titulo="Receber código" onPress={pedirCodigo} ocupado={ocupado} desativado={!/\S+@\S+\.\S+/.test(email)} />
        </>
      ) : (
        <>
          <Texto>Enviamos um código para {email}.</Texto>
          <TextInput style={[campo, { letterSpacing: 6, fontSize: 24 }]} value={codigo} onChangeText={setCodigo} placeholder="000000"
            placeholderTextColor={app.cores.mudo} keyboardType="number-pad" maxLength={8} autoComplete="one-time-code" accessibilityLabel="Código" />
          <Botao titulo="Entrar" onPress={confirmar} ocupado={ocupado} desativado={codigo.trim().length < 6} />
          <Botao titulo="Trocar e-mail" tipo="secundario" onPress={() => { setEtapa('email'); setCodigo(''); }} />
        </>
      )}
      {erro ? <Texto style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
    </Tela>
  );
}
