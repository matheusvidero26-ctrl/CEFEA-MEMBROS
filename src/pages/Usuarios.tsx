import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Papel, PAPEL_LABEL, Usuario } from '../lib/types'
import { iniciais } from '../lib/utils'

export default function Usuarios() {
  const { usuario } = useAuth()
  const [lista, setLista] = useState<Usuario[] | null>(null)
  const [erro, setErro] = useState('')

  const carregar = () => api.listarUsuarios().then(setLista).catch((e) => setErro(e.message))
  useEffect(() => { carregar() }, [])

  async function mudar(u: Usuario, papel: Papel) {
    setErro('')
    try {
      await api.alterarPapel(u.id, papel)
      carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  return (
    <div className="pagina">
      <div className="cabecalho">
        <div>
          <h1>Acesso da equipe</h1>
          <p className="sutil">Só quem está aqui com acesso liberado consegue ver os dados dos membros.</p>
        </div>
      </div>

      <div className="alerta info">
        <strong>Como dar acesso a alguém:</strong> {api.demo
          ? 'no sistema real, o administrador convida a pessoa pelo e-mail no painel do Supabase. Ela cria a senha pelo link recebido e aparece aqui como "Aguardando liberação".'
          : 'convide a pessoa pelo e-mail no painel do Supabase (Authentication → Users → Invite user). Ela cria a senha pelo link e aparece aqui como "Aguardando liberação". Aí é só escolher o papel.'}
      </div>
      {erro && <div className="alerta erro">{erro}</div>}

      <div className="cartao sem-padding">
        <table className="tabela">
          <thead><tr><th>Pessoa</th><th>Papel</th><th className="esconde-mobile">O que pode fazer</th></tr></thead>
          <tbody>
            {(lista || []).map((u) => (
              <tr key={u.id} className="sem-clique">
                <td>
                  <div className="pessoa">
                    <div className="avatar peq">{iniciais(u.nome || u.email)}</div>
                    <div><strong>{u.nome}</strong><span className="sutil">{u.email}</span></div>
                  </div>
                </td>
                <td>
                  <select value={u.papel} disabled={u.id === usuario?.id} onChange={(e) => mudar(u, e.target.value as Papel)}>
                    {(Object.keys(PAPEL_LABEL) as Papel[]).map((p) => <option key={p} value={p}>{p === 'pendente' ? 'Sem acesso' : PAPEL_LABEL[p]}</option>)}
                  </select>
                </td>
                <td className="esconde-mobile sutil">
                  {u.papel === 'admin' && 'Tudo: cadastrar, editar, excluir, exportar, liberar acessos e ver o histórico'}
                  {u.papel === 'secretaria' && 'Cadastrar, editar e consultar membros'}
                  {u.papel === 'pendente' && 'Nada: não vê nenhum dado'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
