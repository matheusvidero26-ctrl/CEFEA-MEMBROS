import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import Logo from '../components/Logo'
import FotoInput from '../components/FotoInput'
import { IGREJA } from '../lib/igreja'
import { ESTADOS_CIVIS, Membro } from '../lib/types'
import { buscarCEP, cpfValido, mascaraCEP, mascaraCPF, mascaraTelefone, soDigitos } from '../lib/utils'

const VAZIO: Membro = { nome: '', status: 'aguardando', cidade: IGREJA.cidadePadrao, uf: IGREJA.ufPadrao, consentimento_lgpd: false }
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

/** Página pública: o próprio membro preenche o cadastro. Só envia — não lê nada. */
export default function Autocadastro() {
  const [m, setM] = useState<Membro>(VAZIO)
  const [robo, setRobo] = useState('') // campo invisível anti-robô
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  const set = <K extends keyof Membro>(k: K, v: Membro[K]) => setM((x) => ({ ...x, [k]: v }))

  async function cepMudou(v: string) {
    const c = mascaraCEP(v)
    set('cep', c)
    if (soDigitos(c).length === 8) {
      const r = await buscarCEP(c)
      if (r) setM((x) => ({ ...x, cep: c, logradouro: r.logradouro || x.logradouro, bairro: r.bairro || x.bairro, cidade: r.cidade, uf: r.uf }))
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (robo) return setEnviado(true)
    if (m.nome.trim().split(/\s+/).length < 2) return setErro('Escreva seu nome completo (nome e sobrenome).')
    if (soDigitos(m.telefone || '').length < 10) return setErro('Informe seu telefone com DDD.')
    if (m.cpf && !cpfValido(m.cpf)) return setErro('O CPF não parece correto. Confira os números ou deixe em branco.')
    if (!m.consentimento_lgpd) return setErro('Para enviar, marque que você autoriza o uso dos seus dados pela igreja.')
    setEnviando(true)
    try {
      const r = await api.cadastroPublico({ ...m, nome: m.nome.trim() })
      if (r === 'ok') {
        setEnviado(true)
        window.scrollTo(0, 0)
      } else if (r === 'fechado') setErro('O cadastro pelo link está fechado no momento. Procure a secretaria da igreja.')
      else setErro('Confira os dados e tente novamente.')
    } catch (err) {
      setErro((err as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  if (enviado)
    return (
      <div className="publico">
        <header className="publico-topo">
          <Logo tamanho={44} branco />
          <div>
            <strong>CEFEA</strong>
            <span>{IGREJA.nome}</span>
          </div>
        </header>
        <div className="cartao estreito centro sucesso">
          <div className="selo-ok">✓</div>
          <h2>Cadastro enviado!</h2>
          <p className="sutil">Obrigado, {m.nome.split(' ')[0] || 'irmão(ã)'}. A secretaria da igreja vai conferir seus dados. Você não precisa fazer mais nada.</p>
          <p className="sutil peq">Seus dados ficam guardados só para a organização interna da igreja e não são mostrados a outros membros.</p>
          <button className="btn" onClick={() => { setM(VAZIO); setEnviado(false) }}>Cadastrar outra pessoa da família</button>
        </div>
      </div>
    )

  return (
    <div className="publico">
      <header className="publico-topo">
          <Logo tamanho={44} branco />
          <div>
            <strong>CEFEA</strong>
            <span>{IGREJA.nome}</span>
          </div>
        </header>
      <form className="publico-form" onSubmit={enviar} noValidate>
        <div>
          <h1>Ficha de membro</h1>
          <p className="sutil">Preencha seus dados para manter o cadastro da igreja atualizado. Leva uns 2 minutos.</p>
        </div>

        <div className="alerta info">
          Suas informações vão direto para a secretaria. <strong>Nenhum outro membro tem acesso</strong> ao seu telefone ou endereço.
        </div>

        <section className="cartao">
          <h3>Sobre você</h3>
          <FotoInput foto={m.foto} aoMudar={(foto, mini) => setM((x) => ({ ...x, foto, foto_mini: mini }))} rotulo="Sua foto" />
          <div className="grade-campos pub">
            <label className="campo l4"><span>Nome completo *</span>
              <input value={m.nome} onChange={(e) => set('nome', e.target.value)} autoComplete="name" />
            </label>
            <label className="campo l2"><span>Data de nascimento</span>
              <input type="date" value={m.data_nascimento || ''} onChange={(e) => set('data_nascimento', e.target.value)} />
            </label>
            <label className="campo l2"><span>Sexo</span>
              <select value={m.sexo || ''} onChange={(e) => set('sexo', (e.target.value || null) as Membro['sexo'])}>
                <option value="">Selecione</option><option value="F">Feminino</option><option value="M">Masculino</option>
              </select>
            </label>
            <label className="campo l2"><span>Estado civil</span>
              <select value={m.estado_civil || ''} onChange={(e) => set('estado_civil', e.target.value)}>
                <option value="">Selecione</option>{ESTADOS_CIVIS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label className="campo l2"><span>CPF (opcional)</span>
              <input inputMode="numeric" value={m.cpf || ''} onChange={(e) => set('cpf', mascaraCPF(e.target.value))} placeholder="000.000.000-00" />
            </label>
          </div>
        </section>

        <section className="cartao">
          <h3>Contato</h3>
          <div className="grade-campos pub">
            <label className="campo l2"><span>Telefone / WhatsApp *</span>
              <input inputMode="tel" autoComplete="tel" value={m.telefone || ''} onChange={(e) => set('telefone', mascaraTelefone(e.target.value))} placeholder="(11) 90000-0000" />
            </label>
            <label className="campo l2"><span>E-mail</span>
              <input type="email" autoComplete="email" value={m.email || ''} onChange={(e) => set('email', e.target.value)} />
            </label>
          </div>
        </section>

        <section className="cartao">
          <h3>Endereço</h3>
          <div className="grade-campos pub">
            <label className="campo l2"><span>CEP</span>
              <input inputMode="numeric" autoComplete="postal-code" value={m.cep || ''} onChange={(e) => cepMudou(e.target.value)} placeholder="00000-000" />
            </label>
            <label className="campo l2"><span>Bairro</span>
              <input value={m.bairro || ''} onChange={(e) => set('bairro', e.target.value)} />
            </label>
            <label className="campo l3"><span>Rua / avenida</span>
              <input value={m.logradouro || ''} onChange={(e) => set('logradouro', e.target.value)} autoComplete="address-line1" />
            </label>
            <label className="campo"><span>Número</span>
              <input value={m.numero || ''} onChange={(e) => set('numero', e.target.value)} />
            </label>
            <label className="campo l2"><span>Complemento</span>
              <input value={m.complemento || ''} onChange={(e) => set('complemento', e.target.value)} />
            </label>
            <label className="campo"><span>Cidade</span>
              <input value={m.cidade || ''} onChange={(e) => set('cidade', e.target.value)} />
            </label>
            <label className="campo"><span>UF</span>
              <select value={m.uf || ''} onChange={(e) => set('uf', e.target.value)}>
                <option value="">Selecione</option>{UFS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
          </div>
        </section>

        <section className="cartao">
          <h3>Na igreja</h3>
          <div className="grade-campos pub">
            <label className="campo l2"><span>Data do batismo (se for batizado)</span>
              <input type="date" value={m.data_batismo || ''} onChange={(e) => set('data_batismo', e.target.value)} />
            </label>
            <label className="campo l2"><span>Ministério / grupo que participa</span>
              <input value={m.grupo || ''} onChange={(e) => set('grupo', e.target.value)} placeholder="Ex.: Louvor, Jovens" />
            </label>
          </div>
        </section>

        <section className="cartao lgpd">
          <input className="pote-mel" tabIndex={-1} autoComplete="off" aria-hidden="true" value={robo} onChange={(e) => setRobo(e.target.value)} />
          <label className="check">
            <input type="checkbox" checked={m.consentimento_lgpd} onChange={(e) => set('consentimento_lgpd', e.target.checked)} />
            <span>
              <strong>Autorizo a CEFEA a guardar e usar meus dados *</strong>
              <span className="sutil">Apenas para a organização interna da igreja. Meus dados não serão mostrados a outros membros nem repassados a terceiros (LGPD). Posso pedir a correção ou exclusão a qualquer momento na secretaria.</span>
            </span>
          </label>
        </section>

        {erro && <div className="alerta erro">{erro}</div>}
        <button className="btn primario largo grande" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar meu cadastro'}</button>
        <footer className="publico-rodape">
          <Logo tamanho={36} />
          <div>
            <strong>{IGREJA.nome}</strong>
            <span>{IGREJA.pastores}</span>
            <span>{IGREJA.endereco}</span>
            <span><a href={IGREJA.instagramUrl} target="_blank" rel="noreferrer">{IGREJA.instagram}</a> · É da equipe? <Link to="/">Entrar no sistema</Link></span>
          </div>
        </footer>
      </form>
    </div>
  )
}
