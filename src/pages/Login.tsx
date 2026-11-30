import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { IGREJA } from '../lib/igreja'
import Logo from '../components/Logo'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [modoEsqueci, setModoEsqueci] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setAviso('')
    setEnviando(true)
    try {
      if (modoEsqueci) {
        await api.esqueciSenha(email)
        setAviso('Se esse e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.')
      } else {
        await api.entrar(email, senha)
      }
    } catch (err) {
      setErro((err as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login">
      <div className="login-lado">
        <div className="logo-fundo"><Logo tamanho={84} branco /></div>
        <h1>CEFEA</h1>
        <p className="nome-igreja">{IGREJA.nome}</p>
        <p>Sistema interno de cadastro e organização de membros.</p>
        <ul>
          <li>Acesso restrito à liderança e secretaria</li>
          <li>Dados pessoais protegidos (LGPD)</li>
          <li>Histórico de tudo que é alterado</li>
        </ul>
        <div className="login-rodape">
          <span>{IGREJA.pastores}</span>
          <span>{IGREJA.endereco}</span>
          <a href={IGREJA.instagramUrl} target="_blank" rel="noreferrer">{IGREJA.instagram}</a>
        </div>
      </div>
      <form className="login-form" onSubmit={enviar}>
        <h2>{modoEsqueci ? 'Recuperar senha' : 'Entrar'}</h2>
        <p className="sutil">{modoEsqueci ? 'Informe seu e-mail de acesso.' : 'Use o e-mail e a senha que a administração liberou para você.'}</p>
        <label>
          E-mail
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {!modoEsqueci && (
          <label>
            Senha
            <input type="password" required={!api.demo} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
        )}
        {erro && <div className="alerta erro">{erro}</div>}
        {aviso && <div className="alerta ok">{aviso}</div>}
        <button className="btn primario largo" disabled={enviando}>
          {enviando ? 'Aguarde…' : modoEsqueci ? 'Enviar link' : 'Entrar'}
        </button>
        <button type="button" className="link" onClick={() => { setModoEsqueci(!modoEsqueci); setErro(''); setAviso('') }}>
          {modoEsqueci ? 'Voltar para o login' : 'Esqueci minha senha'}
        </button>
        <p className="rodape-login">Acesso só para a equipe da igreja. <strong>É membro?</strong> <Link to="/cadastro">Preencha sua ficha aqui</Link>.</p>
        {api.demo && (
          <div className="alerta info">
            <strong>Demonstração:</strong> entre com <code>pastor@cefea.demo</code> (admin), <code>secretaria@cefea.demo</code> ou <code>novo@cefea.demo</code>, com qualquer senha.
          </div>
        )}
      </form>
    </div>
  )
}
