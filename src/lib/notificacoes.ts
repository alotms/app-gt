// Notificações do App GT (Expo Notifications).
// Lembretes locais do Feedback Day (2x/semana, dias e horário da aluna) funcionam no celular.
// O token push é registrado para push remoto futuro — nenhum push é enviado agora, sem servidor.
// Na web (teste/demonstração) nada quebra: as preferências são só simuladas e salvas.
// Nunca notificação de cobrança constrangedora: lembrete é convite, não ameaça.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import type { PreferenciasNotificacao } from './dados.ts';

export const SUPORTA_NOTIFICACAO = Platform.OS === 'ios' || Platform.OS === 'android';

if (SUPORTA_NOTIFICACAO) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export type EstadoPermissao = 'granted' | 'denied' | 'undetermined' | 'web';

export async function estadoPermissao(): Promise<EstadoPermissao> {
  if (!SUPORTA_NOTIFICACAO) return 'web';
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

/** Pede a permissão do sistema (a explicação acolhedora fica na tela, antes deste pedido). */
export async function pedirPermissao(): Promise<EstadoPermissao> {
  if (!SUPORTA_NOTIFICACAO) return 'web';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('feedback-day', {
      name: 'Lembretes do Feedback Day',
      // eslint-disable-next-line import/namespace -- enum existe no build nativo; o stub web confunde o lint
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#c25a72',
    });
  }
  const atual = await Notifications.getPermissionsAsync();
  if (atual.status === 'granted') return 'granted';
  const { status } = await Notifications.requestPermissionsAsync();
  return status;
}

/**
 * Token Expo Push deste aparelho, para push remoto futuro.
 * Precisa de development build + projectId do EAS; sem isso retorna null (sem quebrar).
 */
export async function tokenPushDoAparelho(): Promise<string | null> {
  if (!SUPORTA_NOTIFICACAO) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

const ID_LEMBRETE = 'gt-feedback-day';

/** Agenda (ou cancela) os lembretes semanais do Feedback Day conforme as preferências. */
export async function agendarLembretes(prefs: PreferenciasNotificacao): Promise<number> {
  if (!SUPORTA_NOTIFICACAO) return 0;
  const agendadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    agendadas
      .filter(n => n.identifier.startsWith(ID_LEMBRETE))
      .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!prefs.ativo || !prefs.dias.length) return 0;
  for (const dia of prefs.dias) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${ID_LEMBRETE}-${dia}`,
      content: {
        title: 'Hoje é Feedback Day',
        body: 'Leva 30 segundos e mantém sua sequência viva. Um dia sim. Dois nunca.',
        data: { url: '/feedback' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: dia,
        hour: prefs.hora,
        minute: prefs.minuto,
        channelId: 'feedback-day',
      },
    });
  }
  return prefs.dias.length;
}

/** Toque no lembrete navega para a tela indicada (data.url). Retorna função de limpeza. */
export function aoTocarNotificacao(navegar: (url: string) => void): () => void {
  if (!SUPORTA_NOTIFICACAO) return () => undefined;
  const tratar = (resposta: Notifications.NotificationResponse | null) => {
    const url = resposta?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) navegar(url);
  };
  const sub = Notifications.addNotificationResponseReceivedListener(tratar);
  Notifications.getLastNotificationResponseAsync().then(tratar).catch(() => undefined);
  return () => sub.remove();
}
