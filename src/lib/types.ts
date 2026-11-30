export type Papel = 'pendente' | 'secretaria' | 'admin'
export type Status = 'aguardando' | 'ativo' | 'inativo' | 'visitante' | 'transferido'

export interface Usuario {
  id: string
  email: string
  nome: string
  papel: Papel
}

export interface Membro {
  id?: string
  nome: string
  data_nascimento?: string | null
  sexo?: 'M' | 'F' | null
  estado_civil?: string | null
  cpf?: string | null
  telefone?: string | null
  telefone_2?: string | null
  email?: string | null
  cep?: string | null
  logradouro?: string | null
  numero?: string | null
  complemento?: string | null
  bairro?: string | null
  cidade?: string | null
  uf?: string | null
  status: Status
  cargo?: string | null
  grupo?: string | null
  data_membresia?: string | null
  data_batismo?: string | null
  observacoes?: string | null
  consentimento_lgpd: boolean
  foto?: string | null
  foto_mini?: string | null
  origem?: string | null
  consentimento_em?: string | null
  criado_em?: string
  atualizado_em?: string
}

export interface RegistroAuditoria {
  id: number
  em: string
  usuario_nome: string | null
  acao: string
  descricao: string | null
}

export const STATUS_LABEL: Record<Status, string> = {
  aguardando: 'Aguardando aprovação',
  ativo: 'Ativo',
  inativo: 'Inativo',
  visitante: 'Visitante',
  transferido: 'Transferido',
}

export const PAPEL_LABEL: Record<Papel, string> = {
  pendente: 'Aguardando liberação',
  secretaria: 'Secretaria',
  admin: 'Administrador',
}

export interface ConfigCadastro {
  codigo_cadastro: string | null
  cadastro_aberto: boolean
}

export const CARGOS = ['Membro', 'Obreiro(a)', 'Diácono(isa)', 'Presbítero', 'Evangelista', 'Missionário(a)', 'Pastor(a)', 'Líder de ministério']
export const ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União estável']
