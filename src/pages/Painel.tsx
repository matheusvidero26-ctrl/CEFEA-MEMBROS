import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import LinkCadastro from '../components/LinkCadastro'
import type { Membro } from '../lib/types'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export default function Painel() {
  const { usuario } = useAuth()
  const [membros, setMembros] = useState<Membro[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    api.listarMembros().then(setMembros).catch((e) => setErro(e.message))
  }, [])

  const dados = useMemo(() => {
    if (!membros) return null
    const hoje = new Date()
    const mes = hoje.getMonth()
    const conta = (s: string) => membros.filter((m) => m.status === s).length
    const aniversariantes = membros
      .filter((m) => m.data_nascimento && m.status !== 'inativo' && new Date(m.data_nascimento + 'T12:00:00').getMonth() === mes)
      .sort((a, b) => Number(a.data_nascimento!.slice(8, 10)) - Number(b.data_nascimento!.slice(8, 10)))
    const trintaDias = Date.now() - 30 * 86400000
    const novos = membros.filter((m) => m.criado_em && new Date(m.criado_em).getTime() > trintaDias).length
    const semConsent = membros.filter((m) => !m.consentimento_lgpd).length
    const semTelefone = membros.filter((m) => !m.telefone).length
    const porBairro: Record<string, number> = {}
    membros.forEach((m) => {
      if (m.status === 'ativo' && m.bairro) porBairro[m.bairro] = (porBairro[m.bairro] || 0) + 1
    })
    const bairros = Object.entries(porBairro).sort((a, b) => b[1] - a[1]).slice(0, 6)
    const aguardando = conta('aguardando')
    return { aguardando, total: membros.length, ativos: conta('ativo'), visitantes: conta('visitante'), inativos: conta('inativo') + conta('transferido'), aniversariantes, novos, semConsent, semTelefone, bairros, mes }
  }, [membros])

  if (erro) return <div className="pagina"><div className="alerta erro">{erro}</div></div>
  if (!dados) return <div className="pagina"><div className="spinner" /></div>

  const maxBairro = Math.max(1, ...dados.bairros.map((b) => b[1]))

  return (
    <div className="pagina">
      <div className="cabecalho">
        <div>
          <h1>Olá, {usuario?.nome}</h1>
          <p className="sutil">Visão geral do cadastro da Igreja CEFEA, Imirim, São Paulo.</p>
        </div>
        <Link to="/membros/novo" className="btn primario">+ Novo membro</Link>
      </div>

      {dados.aguardando > 0 && (
        <Link to="/membros" className="aviso-pendentes">
          <strong>{dados.aguardando}</strong> {dados.aguardando === 1 ? 'cadastro novo enviado pelo link aguarda' : 'cadastros novos enviados pelo link aguardam'} aprovação →
        </Link>
      )}

      <div className="grade-numeros">
        <div className="numero"><span>Membros ativos</span><strong>{dados.ativos}</strong></div>
        <div className="numero"><span>Visitantes</span><strong>{dados.visitantes}</strong></div>
        <div className="numero"><span>Inativos / transferidos</span><strong>{dados.inativos}</strong></div>
        <div className="numero"><span>Cadastrados nos últimos 30 dias</span><strong>{dados.novos}</strong></div>
      </div>

      <div className="grade-2">
        <section className="cartao">
          <h3>Aniversariantes de {MESES[dados.mes]}</h3>
          {dados.aniversariantes.length === 0 && <p className="sutil">Nenhum aniversariante este mês.</p>}
          <ul className="lista-simples">
            {dados.aniversariantes.map((m) => (
              <li key={m.id}>
                <span className="dia">{m.data_nascimento!.slice(8, 10)}</span>
                <Link to={`/membros/${m.id}`}>{m.nome}</Link>
                <span className="sutil">faz {new Date().getFullYear() - Number(m.data_nascimento!.slice(0, 4))}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="coluna">
          <section className="cartao">
            <h3>Membros ativos por bairro</h3>
            {dados.bairros.length === 0 && <p className="sutil">Sem dados de endereço ainda.</p>}
            {dados.bairros.map(([b, n]) => (
              <div key={b} className="barra-linha">
                <span>{b}</span>
                <div className="barra"><div style={{ width: `${(n / maxBairro) * 100}%` }} /></div>
                <strong>{n}</strong>
              </div>
            ))}
          </section>
          <LinkCadastro />
          <section className="cartao">
            <h3>Pendências do cadastro</h3>
            <ul className="lista-simples">
              <li><span className="ponto amarelo" /> {dados.semConsent} sem termo de consentimento (LGPD)</li>
              <li><span className="ponto amarelo" /> {dados.semTelefone} sem telefone</li>
              <li><span className="ponto azul" /> {dados.total} cadastros no total</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
