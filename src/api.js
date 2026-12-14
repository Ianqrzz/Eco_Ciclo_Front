// Em produção (Vercel) vem da variável VITE_API_URL; a barra final é removida para não gerar "//".
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');

/*
- Valores aceitos pelo backend (módulo "solicitacao"):
- - tipoResiduo: MOVEIS, ELETRODOMESTICOS, ELETRONICOS, RECICLAVEIS, ENTULHO_REFORMA, PNEUS, ROUPAS
- - status: PENDENTE, EM_ANALISE, ACEITA, AGENDADA, EM_ANDAMENTO, CONCLUIDA, CANCELADA, REJEITADA
 */

export class ApiError extends Error {}

/** Lê os formatos de erro do backend: validação, BusinessException e ProblemDetail. */
async function lerErro(resposta) {
  try {
    const texto = await resposta.text();
    try {
      const corpo = JSON.parse(texto);
      if (corpo?.fieldsMessage) return corpo.fieldsMessage;
      if (corpo?.message) return corpo.message;
      if (corpo?.detail) return corpo.detail;
      if (corpo?.error) return corpo.error;
    } catch {
      if (texto && texto.trim()) return texto;
    }
  } catch {
    // corpo vazio ou não-legível
  }
  if (resposta.status === 413) return 'A foto deve ter no máximo 5 MB.';
  if (resposta.status === 400 || resposta.status === 401) return 'E-mail ou senha inválidos.';
  return 'Não foi possível concluir. Tente novamente.';
}

async function requisicao(caminho, init) {
  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, init);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Sem conexão com o servidor. Verifique sua internet.');
  }
  if (!resposta.ok) throw new ApiError(await lerErro(resposta));

  const texto = await resposta.text();
  if (!texto || !texto.trim()) {
    return null;
  }
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

/**
- Cria a solicitação com a foto (POST multipart: parte "solicitacao" em JSON + parte "foto").
- @param {{ moradorId: number, enderecoColeta: object, item: object, foto: File }} dados
 */
export function criarSolicitacao({ moradorId, enderecoColeta, item, foto }) {
  const dados = { moradorId, enderecoColeta, itens: [item] };
  const form = new FormData();
  form.append('solicitacao', new Blob([JSON.stringify(dados)], { type: 'application/json' }));
  form.append('foto', foto);
  return requisicao('/api/v1/solicitacoes-coleta', { method: 'POST', body: form });
}

export function buscarSolicitacao(id) {
  return requisicao(`/api/v1/solicitacoes-coleta/${id}`);
}

/**
 * Solicitações do próprio morador, mais recentes primeiro (painel do cidadão).
 * O backend devolve uma página ({ content, page }); aqui volta só a lista.
 */
export async function listarSolicitacoesMorador(moradorId) {
  const pagina = await requisicao(`/api/v1/solicitacoes-coleta/morador/${moradorId}?size=100&sort=dataSolicitacao,desc`);
  return pagina?.content ?? [];
}

export function cancelarSolicitacao(id, moradorId) {
  return requisicao(`/api/v1/solicitacoes-coleta/${id}/cancelar?moradorId=${moradorId}`, { method: 'PATCH' });
}

/**
- Autentica o usuário (POST /usuario/login).
- @param {{ email: string, senha: string }} credenciais
- @returns {Promise<{ id: number, nome: string, email: string, perfil: 'MORADOR' | 'PREFEITURA' | 'EQUIPE_MUNICIPAL' }>}
 */
export function loginUsuario({ email, senha }) {
  return requisicao('/usuario/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha }),
  });
}

/**
- Cadastra um novo cidadão (POST /morador/save).
- Regras do backend: nome com 3+ caracteres; senha de 8 a 20 caracteres com maiúscula,
- minúscula e caractere especial; telefone só com dígitos (10 ou 11).
- @param {{ nome: string, email: string, senha: string, telefone: string }} dados
 */
export function cadastrarMorador({ nome, email, senha, telefone }) {
  return requisicao('/morador/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome,
      email,
      senha,
      telefone: telefone.replace(/\D/g, ''),
      perfil: 'MORADOR',
    }),
  });
}

/* ==========================================================================
 * RECUPERAÇÃO DE SENHA (código de 6 dígitos enviado por e-mail)
 * Os três endpoints respondem 204 sem corpo; falhas chegam como ApiError.
 * ========================================================================== */

/**
 * Passo 1: pede o envio do código. O backend responde igual exista o e-mail ou não.
 * @param {string} email
 */
export function solicitarRecuperacaoSenha(email) {
  return requisicao('/usuario/recuperar-senha', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

/**
 * Passo 2: confere o código sem consumi-lo.
 * @param {{ email: string, codigo: string }} dados
 */
export function validarCodigoRecuperacao({ email, codigo }) {
  return requisicao('/usuario/recuperar-senha/validar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, codigo }),
  });
}

/**
 * Passo 3: troca a senha e consome o código.
 * @param {{ email: string, codigo: string, novaSenha: string }} dados
 */
export function redefinirSenha({ email, codigo, novaSenha }) {
  return requisicao('/usuario/redefinir-senha', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, codigo, novaSenha }),
  });
}

/* ==========================================================================
- MÓDULO EXCLUSIVO DA PREFEITURA / EQUIPE MUNICIPAL (RF03 e RF04)
- ========================================================================== */

/**
- RF03: Lista todas as solicitações no painel exclusivo da prefeitura com filtros e paginação.
- @param {object} filtro { status, tipoResiduo, bairro, dataInicio, dataFim, tipoData, termo }
- @param {number} [pagina=0]
- @param {number} [tamanho=10]
- @param {string} [ordenacao='dataSolicitacao,desc']
- @param {{ signal?: AbortSignal }} [opcoes]
 */
export function listarSolicitacoesPrefeitura(
  filtro = {},
  pagina = 0,
  tamanho = 10,
  ordenacao = 'dataSolicitacao,desc',
  opcoes = {},
) {
  const params = new URLSearchParams();
  if (filtro.status) params.append('status', filtro.status);
  if (filtro.tipoResiduo) params.append('tipoResiduo', filtro.tipoResiduo);
  if (filtro.bairro?.trim()) params.append('bairro', filtro.bairro.trim());
  if (filtro.termo?.trim()) params.append('termo', filtro.termo.trim());
  if (filtro.dataInicio) params.append('dataInicio', filtro.dataInicio);
  if (filtro.dataFim) params.append('dataFim', filtro.dataFim);
  if ((filtro.dataInicio || filtro.dataFim) && filtro.tipoData) {
    params.append('tipoData', filtro.tipoData);
  }
  if (pagina != null) params.append('page', pagina);
  if (tamanho != null) params.append('size', tamanho);
  if (ordenacao) params.append('sort', ordenacao);

  const query = params.toString() ? `?${params.toString()}` : '';
  return requisicao(`/api/v1/painel-prefeitura/solicitacoes${query}`, { signal: opcoes.signal });
}

/**
- RF03: Obtém detalhes completos de uma solicitação no painel da Prefeitura.
- @param {number|string} id
 */
export function obterDetalhesSolicitacaoPrefeitura(id) {
  return requisicao(`/api/v1/painel-prefeitura/solicitacoes/${id}`);
}

/**
- RF03: Obtém as estatísticas consolidadas de solicitações para os KPIs do painel da Prefeitura.
- @param {object} [filtro] { dataInicio, dataFim, tipoData }
- @param {{ signal?: AbortSignal }} [opcoes]
 */
export function obterEstatisticasPrefeitura(filtro = {}, opcoes = {}) {
  const params = new URLSearchParams();
  if (filtro.dataInicio) params.append('dataInicio', filtro.dataInicio);
  if (filtro.dataFim) params.append('dataFim', filtro.dataFim);
  if ((filtro.dataInicio || filtro.dataFim) && filtro.tipoData) {
    params.append('tipoData', filtro.tipoData);
  }
  const query = params.toString() ? `?${params.toString()}` : '';
  return requisicao(`/api/v1/painel-prefeitura/estatisticas${query}`, { signal: opcoes.signal });
}

/**
- RF04: Permite à Equipe Municipal aceitar uma solicitação de coleta.
- @param {number|string} id
- @param {string} [observacoesEquipe]
 */
export function aceitarSolicitacaoPrefeitura(id, observacoesEquipe = '') {
  return requisicao(`/api/v1/painel-prefeitura/solicitacoes/${id}/aceitar`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ observacoesEquipe: observacoesEquipe || undefined }),
  });
}

/**
- RF04: Permite à Equipe Municipal rejeitar uma solicitação de coleta com motivo obrigatório.
- @param {number|string} id
- @param {string} motivoRejeicao
 */
export function rejeitarSolicitacaoPrefeitura(id, motivoRejeicao) {
  return requisicao(`/api/v1/painel-prefeitura/solicitacoes/${id}/rejeitar`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivoRejeicao }),
  });
}

/**
- RF04: Permite à Equipe Municipal mudar o status de uma coleta.
- @param {number|string} id
- @param {{ novoStatus: string, observacoesEquipe?: string, motivoCancelamento?: string }} dados
 */
export function atualizarStatusPrefeitura(id, { novoStatus, observacoesEquipe = '', motivoCancelamento = '' }) {
  const corpo = { novoStatus };
  if (observacoesEquipe?.trim()) corpo.observacoesEquipe = observacoesEquipe.trim();
  if (motivoCancelamento?.trim()) corpo.motivoCancelamento = motivoCancelamento.trim();

  return requisicao(`/api/v1/painel-prefeitura/solicitacoes/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

/**
- RF04: Permite à Equipe Municipal agendar data e responsável para a coleta.
- @param {number|string} id
- @param {{ dataAgendada: string, responsavelEquipe: string, observacoesEquipe?: string }} dados
 */
export function agendarSolicitacaoPrefeitura(id, { dataAgendada, responsavelEquipe, observacoesEquipe = '' }) {
  return requisicao(`/api/v1/painel-prefeitura/solicitacoes/${id}/agendar`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataAgendada,
      responsavelEquipe,
      observacoesEquipe: observacoesEquipe || undefined,
    }),
  });
}

/**
- RF04: Permite à Equipe Municipal agendar em lote múltiplas coletas.
- @param {{ solicitacoesIds: number[], dataAgendada: string, responsavelEquipe: string, observacoesEquipe?: string }} dados
 */
export function agendarEmLotePrefeitura({ solicitacoesIds, dataAgendada, responsavelEquipe, observacoesEquipe = '' }) {
  return requisicao('/api/v1/painel-prefeitura/solicitacoes/agendar-lote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      solicitacoesIds,
      dataAgendada,
      responsavelEquipe,
      observacoesEquipe: observacoesEquipe || undefined,
    }),
  });
}

/* ==========================================================================
- MÓDULO DE NOTIFICAÇÕES AUTOMÁTICAS DO CIDADÃO (Agendamento de Coleta)
- ========================================================================== */

/**
- Lista todas as notificações do usuário ordenadas da mais recente para a mais antiga.
- @param {number|string} usuarioId
 */
export function listarNotificacoesUsuario(usuarioId) {
  return requisicao(`/api/notificacoes/usuario/${usuarioId}`);
}

/**
- Retorna a quantidade de notificações ainda não lidas pelo usuário (para o badge do sino).
- @param {number|string} usuarioId
 * @returns {Promise<{ naoLidas: number }>}
 */
export function contarNotificacoesNaoLidas(usuarioId) {
  return requisicao(`/api/notificacoes/usuario/${usuarioId}/nao-lidas/count`);
}

/**
- Marca uma notificação específica como lida ao ser clicada pelo cidadão.
- @param {number|string} notificacaoId
 */
export function marcarNotificacaoComoLida(notificacaoId) {
  return requisicao(`/api/notificacoes/${notificacaoId}/ler`, {
    method: 'PATCH',
  });
}

/**
- Marca todas as notificações pendentes do usuário como lidas de uma só vez.
- @param {number|string} usuarioId
 */
export function marcarTodasNotificacoesComoLidas(usuarioId) {
  return requisicao(`/api/notificacoes/usuario/${usuarioId}/ler-todas`, {
    method: 'PATCH',
  });
}