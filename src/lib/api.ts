import { createClient, SupabaseClient } from '@supabase/supabase-js'
import type { ConfigCadastro, Membro, Papel, RegistroAuditoria, Usuario } from './types'

export interface Api {
  demo: boolean
  sessaoAtual(): Promise<Usuario | null>
  entrar(email: string, senha: string): Promise<void>
  sair(): Promise<void>
  esqueciSenha(email: string): Promise<void>
  definirSenha(senha: string): Promise<void>
  aoMudarSessao(cb: (evento: string) => void): () => void
  listarMembros(): Promise<Membro[]>
  buscarMembro(id: string): Promise<Membro | null>
  salvarMembro(m: Membro): Promise<Membro>
  excluirMembro(id: string): Promise<void>
  listarUsuarios(): Promise<Usuario[]>
  alterarPapel(id: string, papel: Papel): Promise<void>
  listarAuditoria(): Promise<RegistroAuditoria[]>
  registrarExportacao(qtd: number): Promise<void>
  lerConfig(): Promise<ConfigCadastro>
  salvarConfig(c: ConfigCadastro): Promise<void>
  /** Público: não exige login. Só envia, nunca lê. */
  cadastroPublico(m: Membro): Promise<'ok' | 'fechado' | 'nome_invalido' | 'sem_consentimento'>
}

const COLUNAS_LISTA =
  'id,nome,data_nascimento,sexo,estado_civil,cpf,telefone,telefone_2,email,cep,logradouro,numero,complemento,bairro,cidade,uf,status,cargo,grupo,data_membresia,data_batismo,consentimento_lgpd,origem,foto_mini,criado_em,atualizado_em'

// ---------------------------------------------------------------
// Supabase (produção)
// ---------------------------------------------------------------
function criarApiSupabase(url: string, chave: string): Api {
  const sb: SupabaseClient = createClient(url, chave, { auth: { persistSession: true } })
  const traduzir = (e: { message: string }) => {
    const m = e.message
    if (/Invalid login/i.test(m)) return new Error('E-mail ou senha incorretos.')
    if (/membros_cpf_unico/.test(m)) return new Error('Já existe um membro cadastrado com esse CPF.')
    if (/row-level security|permission/i.test(m)) return new Error('Você não tem permissão para essa ação.')
    return new Error(m)
  }

  return {
    demo: false,
    async sessaoAtual() {
      const { data } = await sb.auth.getUser()
      if (!data.user) return null
      const { data: p } = await sb.from('profiles').select('*').eq('id', data.user.id).single()
      return {
        id: data.user.id,
        email: data.user.email || '',
        nome: p?.nome || data.user.email || '',
        papel: (p?.papel as Papel) || 'pendente',
      }
    },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha })
      if (error) throw traduzir(error)
    },
    async sair() {
      await sb.auth.signOut()
    },
    async esqueciSenha(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/nova-senha` })
      if (error) throw traduzir(error)
    },
    async definirSenha(senha) {
      const { error } = await sb.auth.updateUser({ password: senha })
      if (error) throw traduzir(error)
    },
    aoMudarSessao(cb) {
      const { data } = sb.auth.onAuthStateChange((ev) => cb(ev))
      return () => data.subscription.unsubscribe()
    },
    async listarMembros() {
      const todos: Membro[] = []
      for (let de = 0; ; de += 1000) {
        // a lista não traz a foto grande (só a miniatura), para carregar rápido
        const { data, error } = await sb.from('membros').select(COLUNAS_LISTA).order('nome').range(de, de + 999)
        if (error) throw traduzir(error)
        todos.push(...(data as Membro[]))
        if (!data || data.length < 1000) break
      }
      return todos
    },
    async buscarMembro(id) {
      const { data, error } = await sb.from('membros').select('*').eq('id', id).maybeSingle()
      if (error) throw traduzir(error)
      return data as Membro | null
    },
    async salvarMembro(m) {
      const { id, criado_em, atualizado_em, consentimento_em, ...campos } = m
      const limpo = Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v === '' ? null : v]))
      const q = id
        ? sb.from('membros').update(limpo).eq('id', id).select().single()
        : sb.from('membros').insert(limpo).select().single()
      const { data, error } = await q
      if (error) throw traduzir(error)
      return data as Membro
    },
    async excluirMembro(id) {
      const { error } = await sb.from('membros').delete().eq('id', id)
      if (error) throw traduzir(error)
    },
    async listarUsuarios() {
      const { data, error } = await sb.from('profiles').select('*').order('criado_em')
      if (error) throw traduzir(error)
      return data as Usuario[]
    },
    async alterarPapel(id, papel) {
      const { error } = await sb.from('profiles').update({ papel }).eq('id', id)
      if (error) throw traduzir(error)
    },
    async listarAuditoria() {
      const { data, error } = await sb.from('auditoria').select('id,em,usuario_nome,acao,descricao').order('em', { ascending: false }).limit(300)
      if (error) throw traduzir(error)
      return data as RegistroAuditoria[]
    },
    async registrarExportacao(qtd) {
      const { error } = await sb.rpc('registrar_exportacao', { qtd })
      if (error) throw traduzir(error)
    },
    async lerConfig() {
      const { data, error } = await sb.from('config').select('codigo_cadastro,cadastro_aberto').eq('id', 1).single()
      if (error) throw traduzir(error)
      return data as ConfigCadastro
    },
    async salvarConfig(c) {
      const { error } = await sb.from('config').update(c).eq('id', 1)
      if (error) throw traduzir(error)
    },
    async cadastroPublico(m) {
      const { data, error } = await sb.rpc('cadastro_publico', { dados: m })
      if (error) throw new Error('Não foi possível enviar agora. Tente novamente em alguns minutos.')
      return data
    },
  }
}

// ---------------------------------------------------------------
// Modo demonstração (dados fictícios no navegador, sem servidor)
// ---------------------------------------------------------------
const mem: Record<string, string> = {}
const store = {
  get<T>(k: string, padrao: T): T {
    try {
      const v = localStorage.getItem(k)
      return v ? JSON.parse(v) : padrao
    } catch {
      return mem[k] ? JSON.parse(mem[k]) : padrao
    }
  },
  set(k: string, v: unknown) {
    const s = JSON.stringify(v)
    try {
      localStorage.setItem(k, s)
    } catch {
      mem[k] = s
    }
  },
}

function gerarMembrosFicticios(): Membro[] {
  const nomes = ['Ana', 'Bruno', 'Carla', 'Daniel', 'Elaine', 'Fábio', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Kátia', 'Lucas', 'Márcia', 'Nathan', 'Olívia', 'Paulo', 'Raquel', 'Samuel', 'Tânia', 'Vitor', 'Débora', 'Josué', 'Rebeca', 'Elias', 'Miriam', 'Davi', 'Sara', 'Abner']
  const sobrenomes = ['Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Ferreira', 'Barbosa', 'Ribeiro']
  const bairros = ['Imirim', 'Casa Verde', 'Limão', 'Santana', 'Mandaqui', 'Vila Nova Cachoeirinha', 'Freguesia do Ó', 'Tucuruvi']
  const grupos = ['Louvor', 'Jovens', 'Crianças', 'Mulheres', 'Homens', 'Intercessão', 'Mídia', '']
  const cargos = ['Membro', 'Membro', 'Membro', 'Membro', 'Obreiro(a)', 'Diácono(isa)', 'Presbítero']
  const status = ['ativo', 'ativo', 'ativo', 'ativo', 'ativo', 'visitante', 'inativo'] as const
  const rnd = (i: number, n: number) => (i * 7919 + n * 104729) % n
  const hoje = new Date()
  return Array.from({ length: 48 }, (_, i) => {
    const nome = `${nomes[i % nomes.length]} ${sobrenomes[rnd(i, sobrenomes.length)]} ${sobrenomes[(i * 3 + 5) % sobrenomes.length]}`
    const mesNasc = i % 5 === 0 ? hoje.getMonth() : (i * 5) % 12
    const nasc = new Date(1955 + ((i * 13) % 55), mesNasc, 1 + ((i * 11) % 27))
    const ddd = '11'
    return {
      id: `demo-${i + 1}`,
      nome,
      data_nascimento: nasc.toISOString().slice(0, 10),
      sexo: i % 2 ? 'M' : 'F',
      estado_civil: ['Solteiro(a)', 'Casado(a)', 'Casado(a)', 'Viúvo(a)'][i % 4],
      telefone: `(${ddd}) 9${String(8100 + i * 37).slice(0, 4)}-${String(1000 + i * 91).slice(-4)}`,
      email: `${normal(nome.split(' ')[0])}.${i}@exemplo.com`,
      cep: '02465-000',
      logradouro: `${['Av. Imirim', 'Rua Voluntários da Pátria', 'Av. Casa Verde', 'Rua Zilda', 'Av. Engenheiro Caetano Álvares'][i % 5]}`,
      numero: String(10 + i * 3),
      bairro: bairros[i % bairros.length],
      cidade: 'São Paulo',
      uf: 'SP',
      status: i >= 45 ? 'aguardando' : status[i % status.length],
      origem: i >= 45 ? 'autocadastro' : 'secretaria',
      cargo: cargos[i % cargos.length],
      grupo: grupos[i % grupos.length],
      data_membresia: new Date(2005 + (i % 20), (i * 3) % 12, 10).toISOString().slice(0, 10),
      consentimento_lgpd: i % 6 !== 0,
      criado_em: new Date(Date.now() - i * 86400000 * 4).toISOString(),
    } as Membro
  })
}
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function criarApiDemo(): Api {
  const K = { c: 'cefea_demo_config', m: 'cefea_sp_demo_membros', u: 'cefea_sp_demo_usuarios', a: 'cefea_demo_auditoria', s: 'cefea_demo_sessao' }
  if (!store.get(K.m, null)) store.set(K.m, gerarMembrosFicticios())
  if (!store.get(K.u, null))
    store.set(K.u, [
      { id: 'u1', email: 'pastor@cefea.demo', nome: 'Pr. José Carlos', papel: 'admin' },
      { id: 'u2', email: 'secretaria@cefea.demo', nome: 'Secretaria CEFEA', papel: 'secretaria' },
      { id: 'u3', email: 'novo@cefea.demo', nome: 'Novo usuário', papel: 'pendente' },
    ])
  const ouvintes = new Set<(e: string) => void>()
  const usuarios = () => store.get<Usuario[]>(K.u, [])
  const logado = () => usuarios().find((u) => u.id === store.get<string | null>(K.s, null)) || null
  const auditar = (acao: string, descricao: string) => {
    const a = store.get<RegistroAuditoria[]>(K.a, [])
    a.unshift({ id: Date.now(), em: new Date().toISOString(), usuario_nome: logado()?.nome || null, acao, descricao })
    store.set(K.a, a.slice(0, 300))
  }
  const espera = () => new Promise((r) => setTimeout(r, 150))

  return {
    demo: true,
    async sessaoAtual() {
      return logado()
    },
    async entrar(email) {
      await espera()
      const u = usuarios().find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u) throw new Error('No modo demo use pastor@cefea.demo, secretaria@cefea.demo ou novo@cefea.demo (qualquer senha).')
      store.set(K.s, u.id)
      ouvintes.forEach((f) => f('SIGNED_IN'))
    },
    async sair() {
      store.set(K.s, null)
      ouvintes.forEach((f) => f('SIGNED_OUT'))
    },
    async esqueciSenha() {
      await espera()
    },
    async definirSenha() {
      await espera()
    },
    aoMudarSessao(cb) {
      ouvintes.add(cb)
      return () => ouvintes.delete(cb)
    },
    async listarMembros() {
      await espera()
      return store.get<Membro[]>(K.m, []).sort((a, b) => a.nome.localeCompare(b.nome))
    },
    async buscarMembro(id) {
      return store.get<Membro[]>(K.m, []).find((m) => m.id === id) || null
    },
    async salvarMembro(m) {
      await espera()
      const lista = store.get<Membro[]>(K.m, [])
      const cpf = (m.cpf || '').replace(/\D/g, '')
      if (cpf && lista.some((x) => x.id !== m.id && (x.cpf || '').replace(/\D/g, '') === cpf))
        throw new Error('Já existe um membro cadastrado com esse CPF.')
      const agora = new Date().toISOString()
      let salvo: Membro
      if (m.id) {
        const antigo = lista.find((x) => x.id === m.id)
        salvo = { ...m, atualizado_em: agora, consentimento_em: m.consentimento_lgpd ? antigo?.consentimento_em || agora : null }
        store.set(K.m, lista.map((x) => (x.id === m.id ? salvo : x)))
        auditar(antigo?.status === 'aguardando' && m.status !== 'aguardando' ? 'aprovar' : 'editar', m.nome)
      } else {
        salvo = { ...m, id: 'demo-' + Date.now(), criado_em: agora, atualizado_em: agora, consentimento_em: m.consentimento_lgpd ? agora : null }
        store.set(K.m, [...lista, salvo])
        auditar('inserir', m.nome)
      }
      return salvo
    },
    async excluirMembro(id) {
      const lista = store.get<Membro[]>(K.m, [])
      const m = lista.find((x) => x.id === id)
      store.set(K.m, lista.filter((x) => x.id !== id))
      auditar('excluir', m?.nome || id)
    },
    async listarUsuarios() {
      return usuarios()
    },
    async alterarPapel(id, papel) {
      store.set(K.u, usuarios().map((u) => (u.id === id ? { ...u, papel } : u)))
    },
    async listarAuditoria() {
      return store.get<RegistroAuditoria[]>(K.a, [])
    },
    async registrarExportacao(qtd) {
      auditar('exportar', `${qtd} membros exportados`)
    },
    async lerConfig() {
      return store.get<ConfigCadastro>(K.c, { codigo_cadastro: null, cadastro_aberto: true })
    },
    async salvarConfig(c) {
      store.set(K.c, c)
    },
    async cadastroPublico(m) {
      await espera()
      const cfg = store.get<ConfigCadastro>(K.c, { codigo_cadastro: null, cadastro_aberto: true })
      if (!cfg.cadastro_aberto) return 'fechado'
      if (m.nome.trim().length < 3) return 'nome_invalido'
      if (!m.consentimento_lgpd) return 'sem_consentimento'
      const lista = store.get<Membro[]>(K.m, [])
      const cpf = (m.cpf || '').replace(/\D/g, '')
      if (cpf && lista.some((x) => (x.cpf || '').replace(/\D/g, '') === cpf)) return 'ok'
      const agora = new Date().toISOString()
      store.set(K.m, [...lista, { ...m, id: 'demo-' + Date.now(), status: 'aguardando', origem: 'autocadastro', cargo: 'Membro', criado_em: agora, atualizado_em: agora, consentimento_em: agora }])
      const a = store.get<RegistroAuditoria[]>(K.a, [])
      a.unshift({ id: Date.now(), em: agora, usuario_nome: 'Autocadastro (link)', acao: 'inserir', descricao: m.nome })
      store.set(K.a, a.slice(0, 300))
      return 'ok'
    },
  }
}

// Aceita as variáveis com nome VITE_ (manual) ou as criadas pela integração Supabase ↔ Vercel
const env = import.meta.env as Record<string, string | undefined>
const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const chave = env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const forcarDemo = import.meta.env.VITE_DEMO === '1'

export const api: Api = !forcarDemo && url && chave ? criarApiSupabase(url, chave) : criarApiDemo()
