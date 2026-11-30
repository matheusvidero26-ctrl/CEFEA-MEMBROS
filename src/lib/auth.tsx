import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { api } from './api'
import type { Usuario } from './types'

interface AuthCtx {
  usuario: Usuario | null
  carregando: boolean
  recarregar: () => Promise<void>
  precisaDefinirSenha: boolean
  senhaDefinida: () => void
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [carregando, setCarregando] = useState(true)
  // links de convite / recuperação chegam com type=invite|recovery na URL
  const [precisaDefinirSenha, setPrecisa] = useState(/type=(invite|recovery)/.test(location.hash + location.search))

  const recarregar = useCallback(async () => {
    try {
      setUsuario(await api.sessaoAtual())
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    recarregar()
    return api.aoMudarSessao((ev) => {
      if (ev === 'PASSWORD_RECOVERY') setPrecisa(true)
      recarregar()
    })
  }, [recarregar])

  return (
    <Ctx.Provider value={{ usuario, carregando, recarregar, precisaDefinirSenha, senhaDefinida: () => setPrecisa(false) }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)
