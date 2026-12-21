import { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Accelerometer } from 'expo-sensors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../lib/contexto.tsx';
import { FONTES } from '../lib/tema.ts';
import { nivelamento, type Nivelamento } from '../regras/regras.ts';
import type { Pose } from '../lib/dados.ts';

const NOME: Record<Pose, string> = { frente: 'de frente', lado: 'de lado', costas: 'de costas' };

/**
 * Câmera com foto guia: mostra a foto anterior da mesma pose em transparência (ou uma silhueta na primeira vez),
 * um indicador de nível do celular e um timer de 10 segundos para a aluna se posicionar.
 */
export function CameraGuia({ visivel, pose, anterior, onFoto, onFechar }: {
  visivel: boolean; pose: Pose; anterior: string | null; onFoto: (uri: string) => void; onFechar: () => void;
}) {
  const { cores } = useApp();
  const insets = useSafeAreaInsets();
  const cam = useRef<CameraView>(null);
  const [perm, pedirPerm] = useCameraPermissions();
  const [nivel, setNivel] = useState<Nivelamento | null>(null);
  const [contagem, setContagem] = useState<number | null>(null);
  const [opacidade, setOpacidade] = useState(0.35);
  const [frontal, setFrontal] = useState(false);

  useEffect(() => {
    if (!visivel) return;
    let sub: { remove: () => void } | null = null;
    Accelerometer.isAvailableAsync().then(ok => {
      if (!ok) return;
      Accelerometer.setUpdateInterval(200);
      sub = Accelerometer.addListener(({ x, y, z }) => setNivel(nivelamento(x, y, z)));
    }).catch(() => {});
    return () => { sub?.remove(); setContagem(null); };
  }, [visivel]);

  useEffect(() => {
    if (contagem === null) return;
    if (contagem === 0) { disparar(); return; }
    const t = setTimeout(() => setContagem(c => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [contagem]);

  async function disparar() {
    setContagem(null);
    try {
      const foto = await cam.current?.takePictureAsync({ quality: 0.7, exif: false });
      if (foto?.uri) onFoto(foto.uri);
    } catch { /* a aluna pode tentar de novo */ }
  }

  const botao = (titulo: string, onPress: () => void, principal = false) => (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={{ minHeight: 52, paddingHorizontal: 18, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: principal ? cores.destaque : 'rgba(0,0,0,0.55)', borderWidth: principal ? 0 : 1, borderColor: 'rgba(255,255,255,0.4)' }}>
      <Text style={{ color: principal ? cores.sobreDestaque : '#fff', fontFamily: FONTES.textoForte, fontSize: 16 }}>{titulo}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visivel} animationType="slide" onRequestClose={onFechar} supportedOrientations={['portrait']}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {!perm?.granted ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
            <Text style={{ color: '#fff', fontFamily: FONTES.texto, fontSize: 16, textAlign: 'center' }}>Para tirar a foto com a guia, o App GT precisa usar a câmera.</Text>
            {botao('Permitir câmera', () => { pedirPerm(); }, true)}
            {botao('Voltar', onFechar)}
          </View>
        ) : (
          <>
            <CameraView ref={cam} style={{ flex: 1 }} facing={frontal ? 'front' : 'back'} />

            {/* Foto guia: a anterior em transparência, ou uma silhueta */}
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              {anterior ? (
                <Image source={{ uri: anterior }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: opacidade, transform: frontal ? [{ scaleX: -1 }] : undefined }} />
              ) : (
                <View style={{ alignItems: 'center', opacity: 0.7 }}>
                  <View style={{ width: 70, height: 70, borderRadius: 35, borderWidth: 3, borderStyle: 'dashed', borderColor: '#fff' }} />
                  <View style={{ width: 150, height: 260, marginTop: 8, borderRadius: 40, borderWidth: 3, borderStyle: 'dashed', borderColor: '#fff' }} />
                  <View style={{ flexDirection: 'row', gap: 20 }}>
                    <View style={{ width: 50, height: 200, borderRadius: 25, borderWidth: 3, borderStyle: 'dashed', borderColor: '#fff' }} />
                    <View style={{ width: 50, height: 200, borderRadius: 25, borderWidth: 3, borderStyle: 'dashed', borderColor: '#fff' }} />
                  </View>
                </View>
              )}
              {/* faixas de enquadramento: cabeça e pés dentro */}
              <View style={{ position: 'absolute', top: '6%', left: 0, right: 0, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.5)' }} />
              <View style={{ position: 'absolute', bottom: '6%', left: 0, right: 0, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.5)' }} />
            </View>

            {/* Topo: pose, nível e fechar */}
            <View style={{ position: 'absolute', top: insets.top + 10, left: 12, right: 12, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontFamily: FONTES.titulo, fontSize: 30 }}>Foto {NOME[pose]}</Text>
                {botao('Fechar', onFechar)}
              </View>
              <View style={{ alignSelf: 'flex-start', backgroundColor: nivel ? (nivel.alinhado ? '#1f8f4e' : '#b7791f') : 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }} accessibilityLiveRegion="polite">
                <Text style={{ color: '#fff', fontFamily: FONTES.textoForte, fontSize: 14 }}>
                  {!nivel ? 'Deixe o celular em pé, na altura da cintura'
                    : nivel.alinhado ? 'Celular reto. Pode tirar.'
                    : nivel.lateral > 3 ? `Endireite para os lados (${nivel.lateral}°)` : `Deixe o celular em pé, sem inclinar (${nivel.frente}°)`}
                </Text>
              </View>
              <Text style={{ color: '#fff', fontFamily: FONTES.texto, fontSize: 13, textShadowColor: '#000', textShadowRadius: 4 }}>
                {anterior ? 'Encaixe o corpo na foto anterior: mesma distância e mesma posição.' : 'Encaixe o corpo inteiro na silhueta, da cabeça aos pés entre as linhas.'}
              </Text>
            </View>

            {contagem !== null ? (
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontFamily: FONTES.titulo, fontSize: 140, textShadowColor: '#000', textShadowRadius: 10 }}>{contagem}</Text>
              </View>
            ) : null}

            {/* Base: transparência da guia, câmera, timer e disparo */}
            <View style={{ position: 'absolute', bottom: insets.bottom + 16, left: 12, right: 12, gap: 10 }}>
              {anterior ? (
                <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
                  {[0, 0.2, 0.35, 0.5].map(o => (
                    <Pressable key={o} onPress={() => setOpacidade(o)} accessibilityRole="button" accessibilityLabel={`Transparência da guia ${Math.round(o * 100)}%`}
                      style={{ minHeight: 40, minWidth: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: opacidade === o ? cores.destaque : 'rgba(0,0,0,0.55)' }}>
                      <Text style={{ color: opacidade === o ? cores.sobreDestaque : '#fff', fontFamily: FONTES.textoForte, fontSize: 13 }}>{o === 0 ? 'Sem guia' : `${Math.round(o * 100)}%`}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                {botao(frontal ? 'Câmera traseira' : 'Câmera frontal', () => setFrontal(f => !f))}
                {contagem === null ? botao('Timer 10 s', () => setContagem(10)) : botao('Cancelar timer', () => setContagem(null))}
                {botao('Tirar agora', disparar, true)}
              </View>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}
