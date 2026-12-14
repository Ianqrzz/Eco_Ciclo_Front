/**
 * Textos de cada status do backend (enum StatusSolicitacao), usados no painel do cidadão
 * e na tela de detalhe da solicitação.
 * - selo: texto da etiqueta de status
 * - tom: cor da etiqueta (classe .status--<tom>)
 */
export const STATUS = {
  PENDENTE: { titulo: 'Coleta solicitada!', texto: 'Estamos buscando um coletor próximo de você.', selo: 'Aguardando coletor', tom: 'pendente' },
  EM_ANALISE: { titulo: 'Coleta solicitada!', texto: 'A prefeitura está analisando sua solicitação.', selo: 'Em análise', tom: 'pendente' },
  ACEITA: { titulo: 'Coletor confirmado', texto: 'Sua coleta foi aceita. O cancelamento não está mais disponível.', selo: 'Aceita', tom: 'aceita' },
  AGENDADA: { titulo: 'Coleta agendada', texto: 'Sua coleta tem data marcada. O cancelamento não está mais disponível.', selo: 'Agendada', tom: 'aceita' },
  EM_ANDAMENTO: { titulo: 'Coleta a caminho', texto: 'A equipe está a caminho para recolher o material.', selo: 'Em andamento', tom: 'aceita' },
  CONCLUIDA: { titulo: 'Coleta concluída', texto: 'Seu resíduo já ganhou um novo destino. Obrigado!', selo: 'Concluída', tom: 'concluida' },
  CANCELADA: { titulo: 'Solicitação cancelada', texto: 'Tudo certo. Nenhum coletor havia aceitado sua solicitação.', selo: 'Cancelada', tom: 'cancelada' },
  REJEITADA: { titulo: 'Solicitação recusada', texto: 'A prefeitura não pôde atender esta solicitação.', selo: 'Recusada', tom: 'cancelada' },
};

/** Etiqueta curta e classe de cor de cada status, iguais às do painel da prefeitura. */
export const ETIQUETA_STATUS = {
  PENDENTE: { rotulo: 'Pendente', classe: 'status--pendente' },
  EM_ANALISE: { rotulo: 'Em Análise', classe: 'status--em-analise' },
  ACEITA: { rotulo: 'Aceita', classe: 'status--aceita' },
  AGENDADA: { rotulo: 'Agendada', classe: 'status--agendada' },
  EM_ANDAMENTO: { rotulo: 'Em Andamento', classe: 'status--em-andamento' },
  CONCLUIDA: { rotulo: 'Concluída', classe: 'status--concluida' },
  CANCELADA: { rotulo: 'Cancelada', classe: 'status--cancelada' },
  REJEITADA: { rotulo: 'Recusada', classe: 'status--rejeitada' },
};

/** Indicadores do painel do cidadão: os mesmos cartões do painel da prefeitura. */
export const FILTROS_STATUS = [
  { valor: '', rotulo: 'Todas', status: null, cor: '' },
  { valor: 'PENDENTE', rotulo: 'Pendentes', status: ['PENDENTE'], cor: 'pendente' },
  { valor: 'EM_ANALISE', rotulo: 'Em Análise', status: ['EM_ANALISE'], cor: 'analise' },
  { valor: 'ACEITA', rotulo: 'Aceitas', status: ['ACEITA'], cor: 'aceita' },
  { valor: 'AGENDADA', rotulo: 'Agendadas', status: ['AGENDADA'], cor: 'agendada' },
  { valor: 'EM_ANDAMENTO', rotulo: 'Em Andamento', status: ['EM_ANDAMENTO'], cor: 'andamento' },
  { valor: 'CONCLUIDA', rotulo: 'Concluídas', status: ['CONCLUIDA'], cor: 'concluida' },
  { valor: 'ENCERRADAS', rotulo: 'Canceladas / Recusadas', status: ['CANCELADA', 'REJEITADA'], cor: 'cancelada' },
];

export function formatarDataHora(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const dois = (n) => String(n).padStart(2, '0');
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} · ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
