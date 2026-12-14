import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, redefinirSenha, solicitarRecuperacaoSenha, validarCodigoRecuperacao } from '../api';
import sucesso from '../assets/icons/sucesso.svg';
import { CampoSenha, Erro, Icone, IconeVoltar } from '../componentes';
import { ROTA_LOGIN } from '../sessao';
import { MENSAGEM_REGRA_SENHA, REGRA_EMAIL, REGRA_SENHA } from '../validacao';

/** Etapas da recuperação, na ordem em que acontecem. */
const ETAPAS = ['email', 'codigo', 'senha', 'concluido'];

const TEXTOS = {
  email: {
    titulo: 'Esqueceu a senha?',
    subtitulo: 'Informe o e-mail da sua conta. Vamos enviar um código de 6 dígitos para você criar uma nova senha.',
  },
  codigo: {
    titulo: 'Digite o código',
    subtitulo: null, // montado com o e-mail informado
  },
  senha: {
    titulo: 'Crie uma nova senha',
    subtitulo: 'Use de 8 a 20 caracteres, com letra maiúscula, minúscula, número e um caractere especial.',
  },
};

function mensagemDe(err, padrao) {
  return err instanceof ApiError ? err.message : padrao;
}

export default function RecuperarSenha() {
  const navigate = useNavigate();

  const [etapa, setEtapa] = useState('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [enviando, setEnviando] = useState(false);

  function irPara(proxima) {
    setErro(null);
    setAviso(null);
    setEtapa(proxima);
  }

  function voltar() {
    const indice = ETAPAS.indexOf(etapa);
    if (indice <= 0 || etapa === 'concluido') {
      navigate(ROTA_LOGIN);
      return;
    }
    irPara(ETAPAS[indice - 1]);
  }

  /** Executa a chamada com o estado de "enviando" e mostra o erro do backend, se houver. */
  async function executar(acao, mensagemPadrao) {
    if (enviando) return false;
    setErro(null);
    setAviso(null);
    setEnviando(true);
    try {
      await acao();
      return true;
    } catch (err) {
      console.error('Erro na recuperação de senha:', err);
      setErro(mensagemDe(err, mensagemPadrao));
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function enviarEmail(e) {
    e.preventDefault();
    const emailLimpo = email.trim();
    if (!REGRA_EMAIL.test(emailLimpo)) {
      setErro('Informe um e-mail válido.');
      return;
    }
    const ok = await executar(() => solicitarRecuperacaoSenha(emailLimpo), 'Não foi possível enviar o código. Tente novamente.');
    if (ok) {
      setEmail(emailLimpo);
      setCodigo('');
      irPara('codigo');
    }
  }

  async function reenviarCodigo() {
    const ok = await executar(() => solicitarRecuperacaoSenha(email), 'Não foi possível reenviar o código. Tente novamente.');
    if (ok) {
      setCodigo('');
      setAviso('Enviamos um novo código. O anterior deixou de valer.');
    }
  }

  async function enviarCodigo(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(codigo)) {
      setErro('O código tem 6 dígitos.');
      return;
    }
    const ok = await executar(() => validarCodigoRecuperacao({ email, codigo }), 'Não foi possível conferir o código. Tente novamente.');
    if (ok) irPara('senha');
  }

  async function enviarSenha(e) {
    e.preventDefault();
    if (!senha || !confirmacao) {
      setErro('Preencha a nova senha e a confirmação.');
      return;
    }
    if (!REGRA_SENHA.test(senha)) {
      setErro(MENSAGEM_REGRA_SENHA);
      return;
    }
    if (senha !== confirmacao) {
      setErro('As senhas não conferem.');
      return;
    }
    const ok = await executar(() => redefinirSenha({ email, codigo, novaSenha: senha }), 'Não foi possível salvar a nova senha. Tente novamente.');
    if (ok) {
      setSenha('');
      setConfirmacao('');
      irPara('concluido');
    }
  }

  const textos = TEXTOS[etapa];

  return (
    <main className="tela tela--cadastro">
      <header className="topo">
        <button
          type="button"
          className="topo__voltar"
          onClick={voltar}
          aria-label={etapa === 'email' || etapa === 'concluido' ? 'Voltar para o login' : 'Voltar para a etapa anterior'}
        >
          <IconeVoltar />
        </button>
        <p className="marca__nome marca__nome--topo">ecociclo</p>
      </header>

      {etapa !== 'concluido' && (
        <div className="bloco bloco--6">
          <p className="legenda">Etapa {ETAPAS.indexOf(etapa) + 1} de 3</p>
          <h1 className="titulo--login">{textos.titulo}</h1>
          <p className="subtitulo">
            {etapa === 'codigo' ? (
              <>
                Enviamos um código para <strong>{email}</strong>. Ele vale por 15 minutos. Confira também a caixa de spam.
              </>
            ) : (
              textos.subtitulo
            )}
          </p>
        </div>
      )}

      {etapa === 'email' && (
        <form className="bloco bloco--16" onSubmit={enviarEmail} noValidate>
          <div className="bloco bloco--6">
            <label className="rotulo" htmlFor="email">
              E-mail *
            </label>
            <input
              id="email"
              className="entrada"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <Erro mensagem={erro} />

          <button type="submit" className="botao botao--primario" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar código'}
          </button>

          <p className="texto-cadastro">
            Lembrou a senha?{' '}
            <Link to={ROTA_LOGIN} className="link-primario">
              Entrar
            </Link>
          </p>
        </form>
      )}

      {etapa === 'codigo' && (
        <form className="bloco bloco--16" onSubmit={enviarCodigo} noValidate>
          <div className="bloco bloco--6">
            <label className="rotulo" htmlFor="codigo">
              Código *
            </label>
            <input
              id="codigo"
              className="entrada entrada--codigo"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>

          {aviso && (
            <p className="mensagem mensagem--aviso" role="status">
              {aviso}
            </p>
          )}
          <Erro mensagem={erro} />

          <button type="submit" className="botao botao--primario" disabled={enviando}>
            {enviando ? 'Conferindo…' : 'Continuar'}
          </button>

          <p className="texto-cadastro">
            Não recebeu?{' '}
            <button type="button" className="link-primario link-botao" onClick={reenviarCodigo} disabled={enviando}>
              Reenviar código
            </button>
          </p>
        </form>
      )}

      {etapa === 'senha' && (
        <form className="bloco bloco--16" onSubmit={enviarSenha} noValidate>
          <CampoSenha
            id="senha"
            rotulo="Nova senha *"
            placeholder="Mínimo de 8 caracteres"
            autoComplete="new-password"
            valor={senha}
            onChange={setSenha}
          />
          <CampoSenha
            id="confirmacao"
            rotulo="Confirmar nova senha *"
            placeholder="Repita a nova senha"
            autoComplete="new-password"
            valor={confirmacao}
            onChange={setConfirmacao}
          />

          <Erro mensagem={erro} />

          <button type="submit" className="botao botao--primario" disabled={enviando}>
            {enviando ? 'Salvando…' : 'Salvar nova senha'}
          </button>
        </form>
      )}

      {etapa === 'concluido' && (
        <div className="bloco bloco--24">
          <section className="resultado" aria-live="polite">
            <span className="resultado__icone">
              <Icone src={sucesso} area={32} />
            </span>
            <h1 className="resultado__titulo">Senha alterada!</h1>
            <p className="resultado__texto">Agora é só entrar com a sua nova senha.</p>
          </section>

          <button type="button" className="botao botao--primario" onClick={() => navigate(ROTA_LOGIN, { replace: true })}>
            Ir para o login
          </button>
        </div>
      )}
    </main>
  );
}
