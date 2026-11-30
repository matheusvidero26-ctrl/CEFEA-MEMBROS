import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import Logo from '../components/Logo'

export default function Pendente() {
  const { usuario, recarregar } = useAuth()
  return (
    <div className="tela-cheia">
      <div className="cartao estreito centro">
        <Logo tamanho={64} />
        <h2>Acesso aguardando liberação</h2>
        <p className="sutil">
          Olá, {usuario?.nome}. Sua conta foi criada, mas ainda precisa ser liberada por um administrador da igreja antes de você ver os dados dos membros.
        </p>
        <div className="linha-botoes centro">
          <button className="btn" onClick={() => recarregar()}>Verificar novamente</button>
          <button className="btn fantasma" onClick={() => api.sair()}>Sair</button>
        </div>
      </div>
    </div>
  )
}
