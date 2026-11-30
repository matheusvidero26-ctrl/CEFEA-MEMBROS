import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useConfirmar } from '../components/Confirmar'
import FotoInput from '../components/FotoInput'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { IGREJA } from '../lib/igreja'
import { CARGOS, ESTADOS_CIVIS, Membro, STATUS_LABEL } from '../lib/types'
import { buscarCEP, cpfValido, dataHoraBR, idade, mascaraCEP, mascaraCPF, mascaraTelefone, soDigitos } from '../lib/utils'

const VAZIO: Membro = { nome: '', status: 'ativo', cidade: IGREJA.cidadePadrao, uf: IGREJA.ufPadrao, cargo: 'Membro', consentimento_lgpd: false }
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

const Campo = ({ rotulo, children, largura }: { rotulo: string; children: ReactNode; largura?: 1 | 2 | 3 | 4 }) => (
  <label className={`campo l${largura || 1}`}>
    <span>{rotulo}</span>
    {children}
  </label>
)

export default function MembroForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { usuario } = useAuth()
  const { perguntar, janela } = useConfirmar()
  const [m, setM] = useState<Membro>(VAZIO)
  const [carregando, setCarregando] = useState(!!id)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [buscandoCep, setBuscandoCep] = useState(false)

  useEffect(() => {
    if (!id) return
    api.buscarMembro(id)
      .then((r) => (r ? setM(r) : setErro('Membro não encontrado.')))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false))
  }, [id])

  const set = <K extends keyof Membro>(k: K, v: Membro[K]) => {
    setM((x) => ({ ...x, [k]: v }))
    setOk('')
  }

  async function cepMudou(v: string) {
    const c = mascaraCEP(v)
    set('cep', c)
    if (soDigitos(c).length === 8) {
      setBuscandoCep(true)
      const r = await buscarCEP(c)
      setBuscandoCep(false)
      if (r) setM((x) => ({ ...x, cep: c, logradouro: r.logradouro || x.logradouro, bairro: r.bairro || x.bairro, cidade: r.cidade, uf: r.uf }))
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (m.nome.trim().length < 3) return setErro('Informe o nome completo.')
    if (m.cpf && !cpfValido(m.cpf)) return setErro('CPF inválido. Confira os números ou deixe em branco.')
    if (m.telefone && soDigitos(m.telefone).length < 10) return setErro('Telefone incompleto. Use DDD + número.')
    setSalvando(true)
    try {
      const salvo = await api.salvarMembro({ ...m, nome: m.nome.trim() })
      setOk('Cadastro salvo.')
      if (!id) nav(`/membros/${salvo.id}`, { replace: true })
      else setM(salvo)
    } catch (err) {
      setErro((err as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  async function aprovar() {
    setErro('')
    setSalvando(true)
    try {
      setM(await api.salvarMembro({ ...m, status: 'ativo', data_membresia: m.data_membresia || new Date().toISOString().slice(0, 10) }))
      setOk('Cadastro aprovado.')
    } catch (err) {
      setErro((err as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  async function excluir() {
    const sim = await perguntar({
      titulo: 'Excluir cadastro?',
      texto: <>O cadastro de <strong>{m.nome}</strong> será apagado definitivamente. Se a pessoa só saiu da igreja, prefira mudar o status para "Inativo" ou "Transferido".</>,
      confirmar: 'Excluir',
      perigo: true,
    })
    if (!sim || !id) return
    await api.excluirMembro(id)
    nav('/membros')
  }

  if (carregando) return <div className="pagina"><div className="spinner" /></div>

  const anos = idade(m.data_nascimento)

  return (
    <div className="pagina">
      {janela}
      <div className="cabecalho">
        <div>
          <Link to="/membros" className="voltar">← Membros</Link>
          <h1>{id ? m.nome || 'Cadastro' : 'Novo membro'}</h1>
          {id && m.atualizado_em && <p className="sutil">Última alteração em {dataHoraBR(m.atualizado_em)}</p>}
        </div>
        {id && usuario?.papel === 'admin' && <button className="btn perigo-texto" onClick={excluir}>Excluir cadastro</button>}
      </div>

      {m.status === 'aguardando' && (
        <div className="faixa-aprovacao">
          <div>
            <strong>Cadastro enviado pelo próprio membro</strong>
            <span className="sutil">Confira os dados, ajuste o que precisar e aprove. Se não reconhecer a pessoa, exclua.</span>
          </div>
          <button type="button" className="btn primario" disabled={salvando} onClick={aprovar}>Aprovar como membro ativo</button>
        </div>
      )}
      <form onSubmit={salvar} className="formulario">
        <section className="cartao">
          <h3>Dados pessoais</h3>
          <FotoInput foto={m.foto} aoMudar={(foto, mini) => setM((x) => ({ ...x, foto, foto_mini: mini }))} rotulo="Foto do membro" />
          <div className="grade-campos">
            <Campo rotulo="Nome completo *" largura={3}>
              <input value={m.nome} onChange={(e) => set('nome', e.target.value)} required autoFocus={!id} />
            </Campo>
            <Campo rotulo={`Nascimento${anos != null ? ` (${anos} anos)` : ''}`}>
              <input type="date" value={m.data_nascimento || ''} onChange={(e) => set('data_nascimento', e.target.value)} />
            </Campo>
            <Campo rotulo="Sexo">
              <select value={m.sexo || ''} onChange={(e) => set('sexo', (e.target.value || null) as Membro['sexo'])}>
                <option value="">Selecione</option><option value="F">Feminino</option><option value="M">Masculino</option>
              </select>
            </Campo>
            <Campo rotulo="Estado civil">
              <select value={m.estado_civil || ''} onChange={(e) => set('estado_civil', e.target.value)}>
                <option value="">Selecione</option>{ESTADOS_CIVIS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Campo>
            <Campo rotulo="CPF (opcional)" largura={2}>
              <input inputMode="numeric" value={m.cpf || ''} onChange={(e) => set('cpf', mascaraCPF(e.target.value))} placeholder="000.000.000-00" />
            </Campo>
          </div>
        </section>

        <section className="cartao">
          <h3>Contato</h3>
          <div className="grade-campos">
            <Campo rotulo="Telefone / WhatsApp">
              <input inputMode="tel" value={m.telefone || ''} onChange={(e) => set('telefone', mascaraTelefone(e.target.value))} placeholder="(11) 90000-0000" />
            </Campo>
            <Campo rotulo="Outro telefone">
              <input inputMode="tel" value={m.telefone_2 || ''} onChange={(e) => set('telefone_2', mascaraTelefone(e.target.value))} />
            </Campo>
            <Campo rotulo="E-mail" largura={2}>
              <input type="email" value={m.email || ''} onChange={(e) => set('email', e.target.value)} />
            </Campo>
          </div>
        </section>

        <section className="cartao">
          <h3>Endereço</h3>
          <div className="grade-campos">
            <Campo rotulo={buscandoCep ? 'CEP (buscando…)' : 'CEP'}>
              <input inputMode="numeric" value={m.cep || ''} onChange={(e) => cepMudou(e.target.value)} placeholder="00000-000" />
            </Campo>
            <Campo rotulo="Rua / avenida" largura={3}>
              <input value={m.logradouro || ''} onChange={(e) => set('logradouro', e.target.value)} />
            </Campo>
            <Campo rotulo="Número">
              <input value={m.numero || ''} onChange={(e) => set('numero', e.target.value)} />
            </Campo>
            <Campo rotulo="Complemento">
              <input value={m.complemento || ''} onChange={(e) => set('complemento', e.target.value)} />
            </Campo>
            <Campo rotulo="Bairro" largura={2}>
              <input value={m.bairro || ''} onChange={(e) => set('bairro', e.target.value)} />
            </Campo>
            <Campo rotulo="Cidade" largura={3}>
              <input value={m.cidade || ''} onChange={(e) => set('cidade', e.target.value)} />
            </Campo>
            <Campo rotulo="UF">
              <select value={m.uf || ''} onChange={(e) => set('uf', e.target.value)}>
                <option value="">Selecione</option>{UFS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </Campo>
          </div>
        </section>

        <section className="cartao">
          <h3>Vida na igreja</h3>
          <div className="grade-campos">
            <Campo rotulo="Status">
              <select value={m.status} onChange={(e) => set('status', e.target.value as Membro['status'])}>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Cargo / função">
              <input list="cargos" value={m.cargo || ''} onChange={(e) => set('cargo', e.target.value)} />
              <datalist id="cargos">{CARGOS.map((c) => <option key={c} value={c} />)}</datalist>
            </Campo>
            <Campo rotulo="Grupo / ministério" largura={2}>
              <input value={m.grupo || ''} onChange={(e) => set('grupo', e.target.value)} placeholder="Ex.: Louvor, Jovens, Célula Centro" />
            </Campo>
            <Campo rotulo="Membro desde">
              <input type="date" value={m.data_membresia || ''} onChange={(e) => set('data_membresia', e.target.value)} />
            </Campo>
            <Campo rotulo="Data do batismo">
              <input type="date" value={m.data_batismo || ''} onChange={(e) => set('data_batismo', e.target.value)} />
            </Campo>
            <Campo rotulo="Observações internas" largura={4}>
              <textarea rows={3} value={m.observacoes || ''} onChange={(e) => set('observacoes', e.target.value)} placeholder="Visível só para a equipe com acesso ao sistema." />
            </Campo>
          </div>
        </section>

        <section className="cartao lgpd">
          <label className="check">
            <input type="checkbox" checked={m.consentimento_lgpd} onChange={(e) => set('consentimento_lgpd', e.target.checked)} />
            <span>
              <strong>O membro autorizou o uso dos seus dados</strong>
              <span className="sutil">
                Os dados serão usados apenas para a organização interna da CEFEA e não serão compartilhados com outros membros ou terceiros (LGPD).
                {m.consentimento_em && ` Registrado em ${dataHoraBR(m.consentimento_em)}.`}
              </span>
            </span>
          </label>
        </section>

        <div className="barra-salvar">
          {erro && <div className="alerta erro">{erro}</div>}
          {ok && <div className="alerta ok">{ok}</div>}
          <div className="linha-botoes direita">
            <Link to="/membros" className="btn fantasma">Cancelar</Link>
            <button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar cadastro'}</button>
          </div>
        </div>
      </form>
    </div>
  )
}
