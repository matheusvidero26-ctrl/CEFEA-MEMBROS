import { ReactNode, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PAPEL_LABEL } from '../lib/types'
import { iniciais } from '../lib/utils'
import Logo from './Logo'

const Icone = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

export default function Layout({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  const [aberto, setAberto] = useState(false)
  const loc = useLocation()
  const admin = usuario?.papel === 'admin'

  const links = [
    { to: '/', label: 'Painel', d: 'M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10' },
    { to: '/membros', label: 'Membros', d: 'M17 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M21 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8' },
    ...(admin
      ? [
          { to: '/usuarios', label: 'Acesso da equipe', d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' },
          { to: '/auditoria', label: 'Histórico', d: 'M12 8v4l3 3M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5' },
        ]
      : []),
  ]

  return (
    <div className="app">
      <aside className={`lateral ${aberto ? 'aberta' : ''}`} onClick={() => setAberto(false)}>
        <div className="marca">
          <Logo tamanho={34} branco />
          <div>
            <strong>CEFEA</strong>
            <span>Gestão de membros</span>
          </div>
        </div>
        <nav>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive }) => (isActive || (l.to === '/membros' && loc.pathname.startsWith('/membros')) ? 'ativo' : '')}>
              <Icone d={l.d} /> {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="usuario-box">
          <div className="avatar">{iniciais(usuario?.nome || '?')}</div>
          <div className="usuario-info">
            <strong>{usuario?.nome}</strong>
            <span>{usuario && PAPEL_LABEL[usuario.papel]}</span>
          </div>
          <button className="btn-icone" title="Sair" onClick={() => api.sair()}>
            <Icone d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </button>
        </div>
      </aside>
      <main className="conteudo">
        <header className="topo-mobile">
          <button className="btn-icone" onClick={() => setAberto(true)}>
            <Icone d="M3 6h18M3 12h18M3 18h18" />
          </button>
          <Logo tamanho={22} branco />
          <strong>CEFEA</strong>
        </header>
        {api.demo && <div className="faixa-demo">Modo demonstração: dados fictícios, salvos só neste navegador.</div>}
        {children}
      </main>
    </div>
  )
}
