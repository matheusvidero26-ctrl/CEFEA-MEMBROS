import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Membro, Status, STATUS_LABEL } from '../lib/types'
import { useConfirmar } from '../components/Confirmar'
import { baixarCSV, dataBR, idade, iniciais, normalizar, soDigitos } from '../lib/utils'

const POR_PAGINA = 50

export default function Membros() {
  const { usuario } = useAuth()
  const nav = useNavigate()
  const [membros, setMembros] = useState<Membro[] | null>(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<Status | ''>('ativo')
  const [grupo, setGrupo] = useState('')
  const [pagina, setPagina] = useState(1)
  const { perguntar, janela } = useConfirmar()

  useEffect(() => {
    api.listarMembros().then(setMembros).catch((e) => setErro(e.message))
  }, [])
  useEffect(() => setPagina(1), [busca, status, grupo])

  const grupos = useMemo(() => [...new Set((membros || []).map((m) => m.grupo).filter(Boolean))].sort() as string[], [membros])

  const filtrados = useMemo(() => {
    if (!membros) return []
    const q = normalizar(busca.trim())
    const qd = soDigitos(busca)
    return membros.filter((m) => {
      if (status && m.status !== status) return false
      if (grupo && m.grupo !== grupo) return false
      if (!q) return true
      return (
        normalizar(m.nome).includes(q) ||
        normalizar(m.bairro || '').includes(q) ||
        (qd.length >= 3 && (soDigitos(m.telefone || '').includes(qd) || soDigitos(m.cpf || '').includes(qd)))
      )
    })
  }, [membros, busca, status, grupo])

  const pendentes = (membros || []).filter((m) => m.status === 'aguardando').length
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  async function exportar() {
    const ok = await perguntar({
      titulo: `Exportar ${filtrados.length} membros?`,
      texto: 'A planilha contém dados pessoais. Não envie em grupos de mensagem e apague o arquivo quando não precisar mais. A exportação fica registrada no histórico.',
      confirmar: 'Exportar',
    })
    if (!ok) return
    await api.registrarExportacao(filtrados.length)
    baixarCSV(`membros-cefea-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Nome', 'Nascimento', 'Sexo', 'Estado civil', 'CPF', 'Telefone', 'Telefone 2', 'E-mail', 'CEP', 'Endereço', 'Número', 'Complemento', 'Bairro', 'Cidade', 'UF', 'Status', 'Cargo', 'Grupo', 'Membro desde', 'Batismo', 'Consentimento LGPD'],
      ...filtrados.map((m) => [m.nome, dataBR(m.data_nascimento), m.sexo, m.estado_civil, m.cpf, m.telefone, m.telefone_2, m.email, m.cep, m.logradouro, m.numero, m.complemento, m.bairro, m.cidade, m.uf, STATUS_LABEL[m.status], m.cargo, m.grupo, dataBR(m.data_membresia), dataBR(m.data_batismo), m.consentimento_lgpd ? 'Sim' : 'Não']),
    ])
  }

  return (
    <div className="pagina">
      {janela}
      <div className="cabecalho">
        <div>
          <h1>Membros</h1>
          <p className="sutil">{membros ? `${filtrados.length} de ${membros.length} cadastros` : 'Carregando…'}</p>
        </div>
        <div className="linha-botoes">
          {usuario?.papel === 'admin' && <button className="btn" onClick={exportar} disabled={!filtrados.length}>Exportar planilha</button>}
          <Link to="/membros/novo" className="btn primario">+ Novo membro</Link>
        </div>
      </div>

      <div className="filtros">
        <input className="busca" placeholder="Buscar por nome, bairro, telefone ou CPF…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value as Status | '')}>
          <option value="">Todos os status</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={grupo} onChange={(e) => setGrupo(e.target.value)}>
          <option value="">Todos os grupos</option>
          {grupos.map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>

      {pendentes > 0 && status !== 'aguardando' && (
        <button className="aviso-pendentes" onClick={() => setStatus('aguardando')}>
          <strong>{pendentes}</strong> {pendentes === 1 ? 'cadastro enviado pelo link aguarda' : 'cadastros enviados pelo link aguardam'} aprovação. Ver agora →
        </button>
      )}
      {erro && <div className="alerta erro">{erro}</div>}
      {!membros && !erro && <div className="spinner" />}

      {membros && (
        <div className="cartao sem-padding">
          <table className="tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th className="esconde-mobile">Telefone</th>
                <th className="esconde-mobile">Bairro</th>
                <th className="esconde-mobile">Grupo / cargo</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((m) => (
                <tr key={m.id} onClick={() => nav(`/membros/${m.id}`)}>
                  <td>
                    <div className="pessoa">
                      {m.foto_mini ? <img className="avatar peq foto" src={m.foto_mini} alt="" /> : <div className="avatar peq">{iniciais(m.nome)}</div>}
                      <div>
                        <strong>{m.nome}</strong>
                        <span className="sutil">{idade(m.data_nascimento) != null ? `${idade(m.data_nascimento)} anos` : 'Idade não informada'}{!m.consentimento_lgpd && ' · sem termo LGPD'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="esconde-mobile">{m.telefone || '·'}</td>
                  <td className="esconde-mobile">{m.bairro || '·'}</td>
                  <td className="esconde-mobile">{[m.grupo, m.cargo].filter(Boolean).join(' · ') || '·'}</td>
                  <td><span className={`etiqueta ${m.status}`}>{STATUS_LABEL[m.status]}</span></td>
                </tr>
              ))}
              {visiveis.length === 0 && (
                <tr className="vazio"><td colSpan={5}>Nenhum membro encontrado com esses filtros.</td></tr>
              )}
            </tbody>
          </table>
          {totalPaginas > 1 && (
            <div className="paginacao">
              <button className="btn" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
              <span>Página {pagina} de {totalPaginas}</span>
              <button className="btn" disabled={pagina === totalPaginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
