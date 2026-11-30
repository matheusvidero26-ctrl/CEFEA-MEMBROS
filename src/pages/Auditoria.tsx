import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { RegistroAuditoria } from '../lib/types'
import { dataHoraBR } from '../lib/utils'

const ACAO: Record<string, string> = { inserir: 'Cadastrou', editar: 'Editou', excluir: 'Excluiu', exportar: 'Exportou planilha', aprovar: 'Aprovou cadastro' }

export default function Auditoria() {
  const [lista, setLista] = useState<RegistroAuditoria[] | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => { api.listarAuditoria().then(setLista).catch((e) => setErro(e.message)) }, [])

  return (
    <div className="pagina">
      <div className="cabecalho">
        <div>
          <h1>Histórico</h1>
          <p className="sutil">Tudo que foi cadastrado, alterado, excluído ou exportado, e por quem.</p>
        </div>
      </div>
      {erro && <div className="alerta erro">{erro}</div>}
      <div className="cartao sem-padding">
        <table className="tabela">
          <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Registro</th></tr></thead>
          <tbody>
            {(lista || []).map((a) => (
              <tr key={a.id} className="sem-clique">
                <td>{dataHoraBR(a.em)}</td>
                <td>{a.usuario_nome || '·'}</td>
                <td><span className={`etiqueta acao-${a.acao}`}>{ACAO[a.acao] || a.acao}</span></td>
                <td>{a.descricao}</td>
              </tr>
            ))}
            {lista && lista.length === 0 && <tr className="vazio"><td colSpan={4}>Nenhuma ação registrada ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
