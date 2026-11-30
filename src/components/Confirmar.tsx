import { ReactNode, useCallback, useRef, useState } from 'react'

interface Opcoes {
  titulo: string
  texto: ReactNode
  confirmar?: string
  perigo?: boolean
}

/** Janela de confirmação dentro do app (sem window.confirm). */
export function useConfirmar() {
  const [opcoes, setOpcoes] = useState<Opcoes | null>(null)
  const resolver = useRef<(v: boolean) => void>()

  const perguntar = useCallback((o: Opcoes) => {
    setOpcoes(o)
    return new Promise<boolean>((r) => (resolver.current = r))
  }, [])

  const fechar = (v: boolean) => {
    resolver.current?.(v)
    setOpcoes(null)
  }

  const janela = opcoes && (
    <div className="modal-fundo" onClick={() => fechar(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>{opcoes.titulo}</h3>
        <div className="sutil">{opcoes.texto}</div>
        <div className="linha-botoes direita">
          <button className="btn fantasma" onClick={() => fechar(false)}>Cancelar</button>
          <button className={`btn ${opcoes.perigo ? 'perigo' : 'primario'}`} onClick={() => fechar(true)} autoFocus>
            {opcoes.confirmar || 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  )

  return { perguntar, janela }
}
