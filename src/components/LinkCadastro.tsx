import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { ConfigCadastro } from '../lib/types'

function linkCadastro() {
  if (api.demo) return `${location.href.split('#')[0]}#cadastro`
  return `${location.origin}/cadastro`
}

/** Cartão do painel: link de autocadastro para divulgar aos membros. */
export default function LinkCadastro() {
  const { usuario } = useAuth()
  const admin = usuario?.papel === 'admin'
  const [cfg, setCfg] = useState<ConfigCadastro | null>(null)
  const [copiado, setCopiado] = useState('')

  useEffect(() => {
    api.lerConfig().then((c) => setCfg(c)).catch(() => setCfg(null))
  }, [])

  if (!cfg) return null
  const link = linkCadastro()
  const mensagem =
    `Paz do Senhor, igreja CEFEA! 🙏\n\nEstamos atualizando o cadastro de membros da nossa igreja. Preencha sua ficha pelo link (leva 2 minutos):\n${link}\n\n` +
    `Seus dados ficam só com a secretaria. Nenhum outro membro tem acesso ao seu telefone ou endereço.`

  async function copiar(texto: string, qual: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(qual)
      setTimeout(() => setCopiado(''), 2000)
    } catch {
      setCopiado('erro')
    }
  }

  async function salvar(novo: ConfigCadastro) {
    await api.salvarConfig(novo)
    setCfg(novo)
  }

  return (
    <section className="cartao link-cadastro">
      <div className="titulo-linha">
        <h3>Autocadastro dos membros</h3>
        <span className={`etiqueta ${cfg.cadastro_aberto ? 'ativo' : 'inativo'}`}>{cfg.cadastro_aberto ? 'Aberto' : 'Fechado'}</span>
      </div>
      <p className="sutil">Mande o link no grupo da igreja. Cada membro preenche a própria ficha e ela chega aqui para aprovação.</p>
      <div className="caixa-link"><code>{link}</code></div>
      <div className="linha-botoes">
        <button className="btn primario" onClick={() => copiar(mensagem, 'msg')}>{copiado === 'msg' ? 'Copiado ✓' : 'Copiar mensagem para o grupo'}</button>
        <button className="btn" onClick={() => copiar(link, 'link')}>{copiado === 'link' ? 'Copiado ✓' : 'Copiar link'}</button>
        <a className="btn fantasma" href={link} target="_blank" rel="noreferrer">Abrir formulário</a>
        {admin && (
          <button className="btn fantasma" onClick={() => salvar({ ...cfg, cadastro_aberto: !cfg.cadastro_aberto })}>
            {cfg.cadastro_aberto ? 'Fechar cadastro' : 'Reabrir cadastro'}
          </button>
        )}
      </div>
      {copiado === 'erro' && <p className="sutil">Não deu para copiar automaticamente. Selecione o link acima e copie.</p>}
      <p className="sutil peq">Se começarem a chegar cadastros estranhos, use "Fechar cadastro" e reabra depois.</p>
    </section>
  )
}
