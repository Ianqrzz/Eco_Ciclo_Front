import { useEffect, useRef, useState } from 'react';
import logoCiclo from './assets/icons/logo-ciclo.svg';
import {
  listarNotificacoesUsuario,
  marcarNotificacaoComoLida,
  marcarTodasNotificacoesComoLidas,
} from './api.js';


/** Área de ícone com o tamanho do Figma; o SVG mantém as dimensões próprias, centralizado. */
export function Icone({ src, area }) {
  return (
    <span className="icone" style={{ width: area, height: area }} aria-hidden="true">
      <img src={src} alt="" />
    </span>
  );
}

/** Ícone do botão "Mostrar/Ocultar" dos campos de senha. */
export function IconeOlho({ visivel }) {
  if (visivel) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }

  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Seta do botão de voltar no topo das telas. */
export function IconeVoltar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

/** Rótulo + campo de senha com o botão "Mostrar/Ocultar". */
export function CampoSenha({ id, rotulo, valor, onChange, placeholder, autoComplete = 'current-password' }) {
  const [visivel, setVisivel] = useState(false);

  return (
    <div className="bloco bloco--6">
      <label className="rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <div className="campo-senha">
        <input
          id={id}
          type={visivel ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="campo-senha__alternar"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? `Ocultar ${rotulo.replace(' *', '').toLowerCase()}` : `Mostrar ${rotulo.replace(' *', '').toLowerCase()}`}
        >
          <IconeOlho visivel={visivel} />
          <span>{visivel ? 'Ocultar' : 'Mostrar'}</span>
        </button>
      </div>
    </div>
  );
}

export function Marca() {
  return (
    <div className="marca">
      <Icone src={logoCiclo} area={32} />
      <p className="marca__nome">ecociclo</p>
    </div>
  );
}

export function Erro({ mensagem }) {
  if (!mensagem) return null;
  return (
    <p className="mensagem mensagem--erro" role="alert">
      {mensagem}
    </p>
  );
}

/** Mostrado quando ninguém entrou pelo login como morador. */
export function SemSessao() {
  return (
    <main className="tela tela--solicitar">
      <header className="topo">
        <Marca />
      </header>
      <p className="mensagem mensagem--aviso" role="status">
        Entre com sua conta de cidadão para solicitar uma coleta.
      </p>
    </main>
  );
}

/** Mostrado quando o usuário não está autenticado como equipe da prefeitura. */
export function SemSessaoPrefeitura({ onAcessoDemo }) {
  return (
    <main className="tela tela--painel">
      <header className="topo">
        <Marca />
        <span className="topo__cidade">IRECÊ · BA · PREFEITURA</span>
      </header>
      <div className="bloco bloco--16" style={{ marginTop: 32, maxWidth: 440 }}>
        <span className="selo">Acesso Restrito</span>
        <h1 className="titulo--solicitar">Painel da Prefeitura</h1>
        <p className="subtitulo">
          Esta área é exclusiva para a Equipe Municipal de Irecê gerenciar o backlog de coletas verdes (RF03 e RF04).
        </p>
        <div className="bloco bloco--12" style={{ marginTop: 12 }}>
          <a href="/login" className="botao botao--primario" style={{ textDecoration: 'none' }}>
            Fazer login como Prefeitura
          </a>
          {onAcessoDemo && (
            <button type="button" className="botao botao--secundario" onClick={onAcessoDemo}>
              Acessar em modo demonstração
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

/** Sino de notificações do cidadão com contagem de alertas não lidos e disparo de Push nativo ao agendar coleta. */
export function NotificacaoBell({ usuarioId }) {
  const [notificacoes, setNotificacoes] = useState([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [aberto, setAberto] = useState(false);
  const ultimoIdNotificadoRef = useRef(null);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const carregarNotificacoes = async () => {
    if (!usuarioId) return;
    try {
      const lista = await listarNotificacoesUsuario(usuarioId);
      setNotificacoes(lista);
      setNaoLidas(lista.filter((n) => !n.lida).length);

      const maisRecente = lista[0];
      if (
        maisRecente &&
        !maisRecente.lida &&
        ultimoIdNotificadoRef.current !== null &&
        maisRecente.id > ultimoIdNotificadoRef.current &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(maisRecente.titulo, {
          body: maisRecente.mensagem,
          icon: logoCiclo,
        });
      }

      if (maisRecente) {
        ultimoIdNotificadoRef.current = maisRecente.id;
      }
    } catch {
      // Silencia erro periódico de rede para não poluir a tela do morador
    }
  };

  useEffect(() => {
    carregarNotificacoes();
    const intervalo = setInterval(carregarNotificacoes, 15000);
    return () => clearInterval(intervalo);
  }, [usuarioId]);

  const handleMarcarLida = async (id) => {
    await marcarNotificacaoComoLida(id);
    carregarNotificacoes();
  };

  const handleMarcarTodas = async () => {
    await marcarTodasNotificacoesComoLidas(usuarioId);
    carregarNotificacoes();
  };

  const formatarData = (isoDate) => {
    if (!isoDate) return '';
    return new Date(isoDate).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="notificacao">
      <button
        type="button"
        className="notificacao__botao"
        onClick={() => setAberto((prev) => !prev)}
        aria-label="Notificações"
        aria-expanded={aberto}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {naoLidas > 0 && <span className="notificacao__badge">{naoLidas}</span>}
      </button>

      {aberto && (
        <div className="notificacao__painel">
          <div className="notificacao__cabecalho">
            <strong className="rotulo">Notificações</strong>
            {naoLidas > 0 && (
              <button type="button" className="topo__sair" onClick={handleMarcarTodas}>
                Marcar todas como lidas
              </button>
            )}
          </div>

          {notificacoes.length === 0 ? (
            <p className="notificacao__vazio">Nenhuma notificação até o momento.</p>
          ) : (
            notificacoes.map((item) => (
              <div
                key={item.id}
                className={`notificacao__item ${item.lida ? '' : 'notificacao__item--nao-lida'}`}
                onClick={() => !item.lida && handleMarcarLida(item.id)}
              >
                <div className="notificacao__item-topo">
                  <span className="notificacao__titulo">{item.titulo}</span>
                  {item.emailEnviado && (
                    <span className="legenda" title="E-mail automático enviado">
                      ✉️
                    </span>
                  )}
                </div>
                <p className="notificacao__mensagem">{item.mensagem}</p>
                {item.dataRetiradaAgendada && (
                  <span className="notificacao__data">
                    Retirada: {formatarData(item.dataRetiradaAgendada)}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}