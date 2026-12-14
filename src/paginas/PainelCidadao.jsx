import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, listarSolicitacoesMorador } from '../api';
import { Erro, Marca, NotificacaoBell, SemSessao } from '../componentes';
import { RESIDUOS, infoResiduo } from '../residuos';
import { ROTA_SOLICITAR, lerUsuario, sair } from '../sessao';
import { ETIQUETA_STATUS, FILTROS_STATUS, STATUS } from '../status';
import { lerVistos, marcarComoVista, salvarVistos } from '../vistos';

/** Mesmo intervalo do sino de notificações: mudanças feitas pela prefeitura aparecem sozinhas. */
const INTERVALO_ATUALIZACAO_MS = 15000;
const POR_PAGINA = 9;

function formatarData(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  const dois = (n) => String(n).padStart(2, '0');
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** Texto sem acento e em minúsculas, para a busca ignorar "São José" x "sao jose". */
function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function nomeMaterial(item) {
  return infoResiduo(item.tipoResiduo)?.nome ?? item.tipoResiduoDescricao ?? item.tipoResiduo;
}

export default function PainelCidadao() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [usuario] = useState(lerUsuario);

  const [solicitacoes, setSolicitacoes] = useState(null);
  const [vistos, setVistos] = useState(() => (usuario ? lerVistos(usuario.id) : null));
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(state?.criada ?? null);
  const [pagina, setPagina] = useState(0);

  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroTermo, setFiltroTermo] = useState('');
  const [filtroResiduo, setFiltroResiduo] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  const carregar = useCallback(async () => {
    if (!usuario) return;
    setCarregando(true);
    try {
      const lista = await listarSolicitacoesMorador(usuario.id);
      setSolicitacoes(lista);
      setErro(null);
      setVistos((atuais) => {
        // Primeira visita: tudo que já existe conta como visto.
        // Depois, só entram as solicitações novas (as criadas pelo próprio morador).
        const base = atuais ?? {};
        const proximos = { ...base };
        let mudou = atuais === null;
        for (const s of lista) {
          if (!(s.id in proximos)) {
            proximos[s.id] = s.status;
            mudou = true;
          }
        }
        if (mudou) salvarVistos(usuario.id, proximos);
        return mudou ? proximos : base;
      });
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível carregar suas solicitações.');
    } finally {
      setCarregando(false);
    }
  }, [usuario]);

  useEffect(() => {
    // A primeira carga também é assíncrona: o setState acontece depois da resposta do servidor.
    const primeira = setTimeout(carregar, 0);
    const intervalo = setInterval(carregar, INTERVALO_ATUALIZACAO_MS);
    window.addEventListener('focus', carregar);
    return () => {
      clearTimeout(primeira);
      clearInterval(intervalo);
      window.removeEventListener('focus', carregar);
    };
  }, [carregar]);

  if (!usuario) return <SemSessao />;

  const lista = solicitacoes ?? [];
  const atualizada = (s) => vistos !== null && s.id in vistos && vistos[s.id] !== s.status;
  const totalAtualizadas = lista.filter(atualizada).length;
  const contagem = (f) => (f.status ? lista.filter((s) => f.status.includes(s.status)).length : lista.length);

  const grupoStatus = FILTROS_STATUS.find((f) => f.valor === filtroStatus)?.status ?? (filtroStatus ? [filtroStatus] : null);
  const termo = normalizar(filtroTermo.trim());
  const filtradas = lista.filter((s) => {
    if (grupoStatus && !grupoStatus.includes(s.status)) return false;
    if (filtroResiduo && !s.itens?.some((i) => i.tipoResiduo === filtroResiduo)) return false;
    const dia = s.dataSolicitacao?.slice(0, 10) ?? '';
    if (filtroDataInicio && dia < filtroDataInicio) return false;
    if (filtroDataFim && dia > filtroDataFim) return false;
    if (termo) {
      const e = s.enderecoColeta ?? {};
      const alvo = [s.protocolo, e.logradouro, e.numero, e.bairro, ...(s.itens ?? []).map(nomeMaterial)].join(' ');
      if (!normalizar(alvo).includes(termo)) return false;
    }
    return true;
  });

  const totalPaginas = Math.max(Math.ceil(filtradas.length / POR_PAGINA), 1);
  const paginaAtual = Math.min(pagina, totalPaginas - 1);
  const visiveis = filtradas.slice(paginaAtual * POR_PAGINA, (paginaAtual + 1) * POR_PAGINA);
  const temFiltro = filtroStatus || filtroTermo || filtroResiduo || filtroDataInicio || filtroDataFim;

  function filtrar(setter) {
    return (valor) => {
      setter(valor);
      setPagina(0);
    };
  }

  function limparFiltros() {
    setFiltroStatus('');
    setFiltroTermo('');
    setFiltroResiduo('');
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setPagina(0);
  }

  function abrir(s) {
    marcarComoVista(usuario.id, s);
    navigate(`/solicitacao/${s.id}`, { state: { solicitacao: s } });
  }

  return (
    <main className="tela tela--painel">
      <header className="topo painel-topo">
        <div className="topo__lado-esquerdo">
          <Marca />
          <span className="topo__cidade">IRECÊ · BA · CIDADÃO</span>
        </div>
        <div className="topo__usuario-bloco">
          <span className="painel-topo__usuario">
            <strong>{usuario.nome}</strong>
          </span>
          <NotificacaoBell usuarioId={usuario.id} />
          <button type="button" className="topo__sair" onClick={sair}>
            Sair
          </button>
        </div>
      </header>

      <section className="bloco bloco--8 painel-cidadao__intro">
        <div className="painel-cabecalho">
          <div>
            <span className="selo">Painel do Cidadão</span>
            <h1 className="titulo--solicitar painel-cidadao__titulo">Minhas Solicitações de Coleta</h1>
            <p className="subtitulo">Acompanhe o andamento das suas coletas. A lista se atualiza sozinha a cada 15 segundos.</p>
          </div>
          <div className="painel-cabecalho__acoes">
            <button type="button" className="botao botao--secundario" onClick={carregar} disabled={carregando}>
              {carregando ? 'Atualizando…' : '↻ Atualizar dados'}
            </button>
            <Link className="botao botao--primario" to={ROTA_SOLICITAR}>
              + Solicitar coleta
            </Link>
          </div>
        </div>
      </section>

      {aviso && (
        <p className="mensagem mensagem--sucesso" role="status">
          <span>
            Coleta solicitada com sucesso! Protocolo <strong>{aviso}</strong>.
          </span>
          <button type="button" className="mensagem__fechar" onClick={() => setAviso(null)} aria-label="Fechar aviso">
            ✕
          </button>
        </p>
      )}

      <Erro mensagem={erro} />

      <section className="painel-kpis" aria-label="Suas solicitações por status">
        {FILTROS_STATUS.map((f) => (
          <button
            key={f.valor || 'todas'}
            type="button"
            className={`kpi-card ${filtroStatus === f.valor ? 'kpi-card--ativo' : ''}`}
            aria-pressed={filtroStatus === f.valor}
            onClick={() => filtrar(setFiltroStatus)(filtroStatus === f.valor ? '' : f.valor)}
          >
            <span className={`kpi-card__valor${f.cor ? ` kpi-card__valor--${f.cor}` : ''}`}>{solicitacoes ? contagem(f) : '–'}</span>
            <span className="kpi-card__rotulo">{f.rotulo}</span>
          </button>
        ))}
      </section>

      <section className="resumo painel-filtros" aria-label="Filtros de pesquisa">
        <div className="painel-filtros__grade">
          <div className="bloco bloco--4">
            <label htmlFor="filtro-termo" className="rotulo-campo">
              Buscar por termo
            </label>
            <input
              id="filtro-termo"
              type="search"
              className="entrada"
              placeholder="Protocolo, rua, bairro..."
              value={filtroTermo}
              onChange={(e) => filtrar(setFiltroTermo)(e.target.value)}
            />
          </div>

          <div className="bloco bloco--4">
            <label htmlFor="filtro-status" className="rotulo-campo">
              Status
            </label>
            <select id="filtro-status" className="entrada" value={filtroStatus} onChange={(e) => filtrar(setFiltroStatus)(e.target.value)}>
              <option value="">Todos os status</option>
              {Object.entries(ETIQUETA_STATUS).map(([valor, { rotulo }]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
              <option value="ENCERRADAS">Canceladas e recusadas</option>
            </select>
          </div>

          <div className="bloco bloco--4">
            <label htmlFor="filtro-residuo" className="rotulo-campo">
              Tipo de material
            </label>
            <select id="filtro-residuo" className="entrada" value={filtroResiduo} onChange={(e) => filtrar(setFiltroResiduo)(e.target.value)}>
              <option value="">Todos os resíduos</option>
              {RESIDUOS.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="bloco bloco--4">
            <label htmlFor="filtro-data-inicio" className="rotulo-campo">
              A partir de
            </label>
            <input
              id="filtro-data-inicio"
              type="date"
              className="entrada"
              value={filtroDataInicio}
              onChange={(e) => filtrar(setFiltroDataInicio)(e.target.value)}
            />
          </div>

          <div className="bloco bloco--4">
            <label htmlFor="filtro-data-fim" className="rotulo-campo">
              Até
            </label>
            <input
              id="filtro-data-fim"
              type="date"
              className="entrada"
              value={filtroDataFim}
              onChange={(e) => filtrar(setFiltroDataFim)(e.target.value)}
            />
          </div>
        </div>

        <div className="painel-filtros__acoes">
          <button type="button" className="botao botao--secundario painel-filtros__botao-buscar" onClick={limparFiltros} disabled={!temFiltro}>
            Limpar filtros
          </button>
        </div>
      </section>

      <section className="bloco bloco--12" aria-label="Lista das suas solicitações">
        <div className="painel-lista-topo">
          <p className="legenda">
            {solicitacoes
              ? `Total encontrado: ${filtradas.length} solicitação(ões) · Página ${paginaAtual + 1} de ${totalPaginas}`
              : 'Buscando suas solicitações…'}
          </p>
          {totalAtualizadas > 0 && (
            <span className="legenda painel-cidadao__novidades">
              {totalAtualizadas === 1 ? '1 solicitação atualizada' : `${totalAtualizadas} solicitações atualizadas`}
            </span>
          )}
        </div>

        {!solicitacoes && !erro && (
          <div className="resumo painel-cidadao__vazio">
            <p className="subtitulo">Carregando suas solicitações…</p>
          </div>
        )}

        {solicitacoes && lista.length === 0 && (
          <div className="resumo painel-cidadao__vazio">
            <p className="rotulo">Você ainda não tem solicitações</p>
            <p className="subtitulo">Clique em &quot;+ Solicitar coleta&quot; para dar um novo destino ao seu resíduo.</p>
          </div>
        )}

        {solicitacoes && lista.length > 0 && filtradas.length === 0 && (
          <div className="resumo painel-cidadao__vazio">
            <p className="rotulo">Nenhuma solicitação encontrada</p>
            <p className="subtitulo">Tente alterar os filtros ou clique em &quot;Limpar filtros&quot; para exibir todas.</p>
          </div>
        )}

        {visiveis.length > 0 && (
          <div className="painel-cards-grid" aria-live="polite">
            {visiveis.map((s) => {
              const etiqueta = ETIQUETA_STATUS[s.status] ?? { rotulo: s.statusDescricao ?? s.status, classe: 'status--pendente' };
              const item = s.itens?.[0];
              const e = s.enderecoColeta ?? {};
              const nova = atualizada(s);
              const motivo = s.motivoRejeicao || s.motivoCancelamento;

              return (
                <article key={s.id} className={`resumo painel-card-item painel-card-item--cidadao${nova ? ' painel-card-item--atualizada' : ''}`}>
                  <header className="painel-card-item__topo">
                    <div>
                      <span className="painel-card-item__protocolo">
                        <span className="resumo__codigo">{s.protocolo}</span>
                        {nova && <span className="selo-novidade">Atualizada</span>}
                      </span>
                      <h3 className="painel-card-item__morador">{item ? nomeMaterial(item) : 'Coleta de resíduos'}</h3>
                      <p className="painel-card-item__telefone">{STATUS[s.status]?.texto ?? ''}</p>
                    </div>
                    <span className={`status ${etiqueta.classe}`}>{etiqueta.rotulo}</span>
                  </header>

                  <div className="painel-card-item__corpo">
                    <div className="painel-card-item__detalhe">
                      <span className="rotulo-campo">Endereço de coleta:</span>
                      <p className="painel-card-item__endereco">
                        {e.logradouro ? `${e.logradouro}${e.numero ? `, ${e.numero}` : ''}` : 'Endereço não informado'}
                        {e.bairro ? ` · ${e.bairro}` : ''}
                      </p>
                    </div>

                    {item && (
                      <div className="painel-card-item__detalhe">
                        <span className="rotulo-campo">Resíduo / Material:</span>
                        <div className="painel-card-item__materiais">
                          <span className="selo painel-card-item__material">{nomeMaterial(item)}</span>
                          <span className="legenda">
                            ({item.quantidade} {item.quantidade === 1 ? 'item' : 'itens'})
                          </span>
                          {item.volumeEstimadoM3 != null && <span className="legenda"> · {item.volumeEstimadoM3} m³</span>}
                        </div>
                      </div>
                    )}

                    {s.status === 'AGENDADA' && s.dataAgendada && (
                      <div className="painel-card-item__detalhe painel-card-item__detalhe--destaque">
                        <span className="rotulo-campo">Coleta agendada:</span>
                        <p className="resumo__info painel-cidadao__agendada">
                          {formatarData(s.dataAgendada)}
                          {s.responsavelEquipe ? ` (${s.responsavelEquipe})` : ''}
                        </p>
                      </div>
                    )}

                    {motivo && (s.status === 'REJEITADA' || s.status === 'CANCELADA') && (
                      <div className="painel-card-item__detalhe">
                        <span className="rotulo-campo">Motivo:</span>
                        <p className="painel-card-item__endereco">{motivo}</p>
                      </div>
                    )}

                    <p className="resumo__data">Solicitada em {formatarData(s.dataSolicitacao)}</p>
                  </div>

                  <footer className="painel-card-item__rodape">
                    <button type="button" className="botao botao--primario painel-card-item__botao-acao" onClick={() => abrir(s)}>
                      Ver detalhes da coleta
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        )}

        {totalPaginas > 1 && (
          <nav className="painel-paginacao" aria-label="Navegação entre páginas">
            <button type="button" className="botao botao--secundario painel-paginacao__botao" disabled={paginaAtual === 0} onClick={() => setPagina(paginaAtual - 1)}>
              ← Página anterior
            </button>
            <span className="rotulo-campo">
              {paginaAtual + 1} de {totalPaginas}
            </span>
            <button
              type="button"
              className="botao botao--secundario painel-paginacao__botao"
              disabled={paginaAtual >= totalPaginas - 1}
              onClick={() => setPagina(paginaAtual + 1)}
            >
              Próxima página →
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
