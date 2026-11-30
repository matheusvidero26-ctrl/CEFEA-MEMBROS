import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import NovaSenha from './pages/NovaSenha'
import Pendente from './pages/Pendente'
import Painel from './pages/Painel'
import Membros from './pages/Membros'
import MembroForm from './pages/MembroForm'
import Usuarios from './pages/Usuarios'
import Auditoria from './pages/Auditoria'
import Autocadastro from './pages/Autocadastro'

export default function App() {
  const { usuario, carregando, precisaDefinirSenha } = useAuth()
  const loc = useLocation()

  // Página pública do autocadastro: abre sem login
  if (loc.pathname === '/cadastro' || location.hash === '#cadastro') return <Autocadastro />

  if (carregando) return <div className="tela-cheia"><div className="spinner" /></div>
  if (usuario && precisaDefinirSenha) return <NovaSenha />
  if (!usuario) return <Login />
  if (usuario.papel === 'pendente') return <Pendente />

  const admin = usuario.papel === 'admin'
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Painel />} />
        <Route path="/membros" element={<Membros />} />
        <Route path="/membros/novo" element={<MembroForm />} />
        <Route path="/membros/:id" element={<MembroForm />} />
        {admin && <Route path="/usuarios" element={<Usuarios />} />}
        {admin && <Route path="/auditoria" element={<Auditoria />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
