import { router } from 'expo-router';
import { Botao, Tela, Texto, Titulo } from '../ui/base.tsx';

export default function NaoEncontrado() {
  return (
    <Tela>
      <Titulo>Página não encontrada</Titulo>
      <Texto mudo>Esse link não existe ou mudou de lugar. Volte para o início do App GT.</Texto>
      <Botao titulo="Voltar para o início" onPress={() => router.replace('/')} />
    </Tela>
  );
}
