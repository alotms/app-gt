import { Cartao, Tela, Texto, Titulo } from '../../ui/base.tsx';

// Próximas etapas do cronograma. O visual de referência está no protótipo.
export default function TelaFatura() {
  return (
    <Tela>
      <Titulo>Fatura</Titulo>
      <Cartao>
        <Texto forte>Em construção</Texto>
        <Texto mudo>Esta tela entra nas próximas etapas do projeto.</Texto>
      </Cartao>
    </Tela>
  );
}
