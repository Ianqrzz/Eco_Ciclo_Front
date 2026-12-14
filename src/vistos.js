/*
 * "Atualizada" no painel do cidadão: guardamos no navegador o último status que o morador viu
 * de cada solicitação. Se o status mudar (ex.: a prefeitura aceitou), o cartão ganha a etiqueta
 * até ele abrir o detalhe. Sem armazenamento disponível, a etiqueta apenas não aparece.
 */

function chave(usuarioId) {
  return `ecociclo.vistos.${usuarioId}`;
}

/** @returns {Record<number, string> | null} null quando o morador nunca abriu o painel neste navegador */
export function lerVistos(usuarioId) {
  try {
    return JSON.parse(localStorage.getItem(chave(usuarioId)) ?? 'null');
  } catch {
    return null;
  }
}

export function salvarVistos(usuarioId, vistos) {
  try {
    localStorage.setItem(chave(usuarioId), JSON.stringify(vistos));
  } catch {
    // sem armazenamento: só não marcamos "Atualizada"
  }
}

export function marcarComoVista(usuarioId, solicitacao) {
  const vistos = lerVistos(usuarioId) ?? {};
  vistos[solicitacao.id] = solicitacao.status;
  salvarVistos(usuarioId, vistos);
}
