import { useEffect, useState } from 'react';
import { Alert, Image, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useApp } from '../lib/contexto.tsx';
import { enviarFotos, meusEnviosFotos, pesoValido, ultimasFotos, PESO_MIN, PESO_MAX, POSES, type EnvioFotos, type FotoEscolhida, type Pose } from '../lib/dados.ts';
import { CameraGuia } from '../ui/camera-guia.tsx';
import { FONTES } from '../lib/tema.ts';
import { Botao, Carregando, Cartao, Tela, TelaErro, Texto, Titulo } from '../ui/base.tsx';

const NOME: Record<Pose, string> = { frente: 'Frente', lado: 'Lado', costas: 'Costas' };

const DICAS: Array<[string, string]> = [
  ['Celular na vertical, na altura da cintura', 'Apoie num tripé ou numa pilha de livros, a 2 a 3 metros. Use o timer ou peça ajuda. Nada de selfie no espelho.'],
  ['Corpo inteiro no quadro', 'Da cabeça aos pés, com um pouco de espaço em cima e embaixo. Sem zoom e sem filtro.'],
  ['Luz de frente, fundo liso', 'Fique de frente para a janela ou a luz, sem contraluz, diante de uma parede clara.'],
  ['Postura natural', 'Pés na largura do quadril, braços soltos e um pouco afastados do corpo, olhar para a frente. Não contraia nem prenda a respiração.'],
  ['Sempre do mesmo jeito', 'Mesmo lugar, mesma roupa (top e short ou biquíni; para eles, short ou sunga), de manhã, em jejum, depois de ir ao banheiro.'],
];

export default function Fotos() {
  const app = useApp();
  const c = app.cores;
  const [fotos, setFotos] = useState<Partial<Record<Pose, FotoEscolhida>>>({});
  const [peso, setPeso] = useState('');
  const [obs, setObs] = useState('');
  const [autorizou, setAutorizou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [envios, setEnvios] = useState<EnvioFotos[]>([]);
  const [guias, setGuias] = useState<Record<Pose, string | null> | null>(null);
  const [camera, setCamera] = useState<Pose | null>(null);

  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    if (!app.aluno) return;
    meusEnviosFotos(app.aluno.id).then(setEnvios)
      .catch(e => setErro(`Não consegui carregar seus envios anteriores: ${(e as Error).message}`));
    ultimasFotos(app.aluno.id).then(setGuias)
      .catch(() => setErro('Não consegui carregar a foto guia. Você ainda pode enviar as fotos normalmente.'));
  }, [app.aluno, recarga]);
  // Refresh direto em /fotos na web: espera a sessão carregar em vez de expulsar.
  if (app.carregando) return <Carregando />;
  if (app.erro) return <TelaErro mensagem={app.erro} onRetry={() => { void app.recarregar(); }} />;
  if (!app.aluno || !app.consentiu || app.aluno.status !== 'ativa') return <Redirect href="/" />;

  async function escolher(pose: Pose, origem: 'camera' | 'galeria') {
    setErro(null);
    try {
      const perm = origem === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setErro(origem === 'camera' ? 'Libere a câmera nas configurações do celular.' : 'Libere o acesso às fotos nas configurações do celular.'); return; }
      const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, exif: false, allowsEditing: false };
      const r = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
      if (r.canceled || !r.assets?.length) return;
      const a = r.assets[0];
      setFotos(f => ({ ...f, [pose]: { uri: a.uri, mimeType: a.mimeType } }));
    } catch {
      setErro('Não consegui abrir a câmera/galeria neste aparelho. Tente de novo ou escolha outra foto.');
    }
  }

  function tocarSlot(pose: Pose) {
    if (Platform.OS === 'web') { escolher(pose, 'galeria'); return; }
    Alert.alert(`Foto de ${NOME[pose].toLowerCase()}`, undefined, [
      { text: 'Tirar com a foto guia', onPress: () => setCamera(pose) },
      { text: 'Escolher da galeria', onPress: () => escolher(pose, 'galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  const completas = POSES.every(p => fotos[p]);
  async function enviar() {
    if (!completas || !autorizou) return;
    setOcupado(true); setErro(null);
    try {
      const p = peso.trim() ? Number(peso.replace(',', '.')) : null;
      if (!pesoValido(p)) { setErro(`Confira o peso: use um valor entre ${PESO_MIN} e ${PESO_MAX} kg, ou deixe vazio.`); setOcupado(false); return; }
      await enviarFotos(app.aluno!, fotos as Record<Pose, FotoEscolhida>, p, obs.trim() || null);
      if (router.canGoBack()) router.back(); else router.replace('/inicio');
    } catch (e) { setErro((e as Error).message); setOcupado(false); }
  }

  const campo = { backgroundColor: c.cartao2, borderColor: c.linha, borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 12, color: c.texto, fontFamily: FONTES.texto, fontSize: 16 } as const;
  const ultimo = envios[0];

  return (
    <Tela>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/inicio'))} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Texto mudo forte>← Voltar</Texto>
      </Pressable>
      <Titulo>Enviar fotos para <Titulo cor={c.destaque}>atualização</Titulo></Titulo>
      <Texto mudo>Com fotos no mesmo padrão, a equipe compara sua evolução de verdade e ajusta o seu protocolo.</Texto>

      {ultimo ? (
        <Cartao>
          <Texto forte>Último envio: {ultimo.data.split('-').reverse().slice(0, 2).join('/')}</Texto>
          <Texto mudo>{ultimo.status === 'avaliado' ? (ultimo.resposta_coach ? `Resposta da equipe: ${ultimo.resposta_coach}` : 'Avaliado pela equipe.') : 'A equipe está avaliando.'}</Texto>
        </Cartao>
      ) : null}

      <Cartao>
        <Titulo tamanho={24}>Como tirar as fotos</Titulo>
        {DICAS.map(([t, d], i) => (
          <View key={t} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.linha }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.destaque, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: c.sobreDestaque, fontFamily: FONTES.negrito, fontSize: 14 }}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1 }}><Texto forte>{t}</Texto><Texto mudo tamanho={14}>{d}</Texto></View>
          </View>
        ))}
      </Cartao>

      <Titulo tamanho={28}>Suas 3 fotos</Titulo>
      <Texto mudo tamanho={14}>{Platform.OS === 'web' ? 'No app do celular, a câmera mostra uma foto guia para você ficar sempre na mesma posição.' : guias ? 'Toque numa foto e escolha "Tirar com a foto guia": sua foto anterior aparece por cima para você se encaixar.' : 'Toque numa foto e escolha "Tirar com a foto guia": uma silhueta, o nível do celular e um timer ajudam no enquadramento.'}</Texto>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {POSES.map(p => (
          <Pressable key={p} onPress={() => tocarSlot(p)} accessibilityRole="button" accessibilityLabel={`Adicionar foto de ${NOME[p]}`}
            style={{ flex: 1, aspectRatio: 3 / 4, borderRadius: 14, borderWidth: 2, borderStyle: fotos[p] ? 'solid' : 'dashed', borderColor: fotos[p] ? c.destaqueClaro : c.linha, backgroundColor: c.cartao, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {fotos[p] ? <Image source={{ uri: fotos[p]!.uri }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" /> : null}
            {fotos[p]
              ? <View style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: '#fff', fontSize: 11, fontFamily: FONTES.textoForte }}>{NOME[p]}</Text></View>
              : <><Texto mudo forte tamanho={13}>{NOME[p]}</Texto><Texto tamanho={13} style={{ color: c.destaqueClaro }}>+ adicionar</Texto></>}
          </Pressable>
        ))}
      </View>

      <View style={{ gap: 6 }}><Texto forte>Peso de hoje (kg)</Texto>
        <TextInput style={campo} value={peso} onChangeText={setPeso} keyboardType="decimal-pad" placeholder="68,5" placeholderTextColor={c.mudo} accessibilityLabel="Peso de hoje" /></View>
      <View style={{ gap: 6 }}><Texto forte>Algo que a equipe deva saber? (opcional)</Texto>
        <TextInput style={[campo, { minHeight: 80, paddingTop: 12, textAlignVertical: 'top' }]} value={obs} onChangeText={setObs} multiline placeholder="Ex.: senti dor no joelho, mudei o horário de treino" placeholderTextColor={c.mudo} accessibilityLabel="Observação" /></View>

      <Pressable onPress={() => setAutorizou(v => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: autorizou }} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 44 }}>
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: c.destaque, backgroundColor: autorizou ? c.destaque : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
          {autorizou ? <Text style={{ color: c.sobreDestaque, fontFamily: FONTES.negrito }}>✓</Text> : null}
        </View>
        <Texto tamanho={14} style={{ flex: 1 }}>Autorizo a equipe GT a ver estas fotos para avaliar minha evolução. Elas ficam guardadas com segurança e não são publicadas sem a minha autorização.</Texto>
      </Pressable>

      <Botao titulo="Enviar para avaliação" onPress={enviar} ocupado={ocupado} desativado={!completas || !autorizou} />
      {!completas ? <Texto mudo tamanho={13}>Adicione as 3 fotos para enviar.</Texto> : null}
      {erro ? <><Texto style={{ color: '#ff6b6b' }}>{erro}</Texto><Botao titulo="Recarregar envios anteriores" tipo="secundario" onPress={() => { setErro(null); setRecarga(v => v + 1); }} /></> : null}
      {camera ? (
        <CameraGuia visivel pose={camera} anterior={guias?.[camera] ?? null} onFechar={() => setCamera(null)}
          onFoto={uri => { setFotos(f => ({ ...f, [camera]: { uri, mimeType: 'image/jpeg' } })); setCamera(null); }} />
      ) : null}
    </Tela>
  );
}
