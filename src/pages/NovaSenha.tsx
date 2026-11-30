import { FormEvent, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

export default function NovaSenha() {
  const { senhaDefinida, recarregar } = useAuth()
  const [s1, setS1] = useState('')
  const [s2, setS2] = useState('')
  const [erro, setErro] = useState('')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (s1.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')
    if (s1 !== s2) return setErro('As senhas não conferem.')
    try {
      await api.definirSenha(s1)
      history.replaceState(null, '', '/')
      senhaDefinida()
      recarregar()
    } catch (err) {
      setErro((err as Error).message)
    }
  }

  return (
    <div className="tela-cheia">
      <form className="cartao estreito" onSubmit={enviar}>
        <h2>Crie sua senha</h2>
        <p className="sutil">Essa será a senha de acesso ao sistema da CEFEA.</p>
        <label>Nova senha<input type="password" value={s1} onChange={(e) => setS1(e.target.value)} autoComplete="new-password" /></label>
        <label>Repita a senha<input type="password" value={s2} onChange={(e) => setS2(e.target.value)} autoComplete="new-password" /></label>
        {erro && <div className="alerta erro">{erro}</div>}
        <button className="btn primario largo">Salvar senha</button>
      </form>
    </div>
  )
}
