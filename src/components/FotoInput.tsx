import { useRef, useState } from 'react'

/** Reduz a imagem no próprio aparelho (recorte quadrado, JPEG) para não pesar no banco. */
async function reduzir(arquivo: File, lado: number, qualidade: number): Promise<string> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = erro
      i.src = url
    })
    const menor = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - menor) / 2
    const sy = (img.naturalHeight - menor) / 2
    const c = document.createElement('canvas')
    c.width = c.height = lado
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, sx, sy, menor, menor, 0, 0, lado, lado)
    return c.toDataURL('image/jpeg', qualidade)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function prepararFoto(arquivo: File) {
  const [foto, mini] = await Promise.all([reduzir(arquivo, 360, 0.8), reduzir(arquivo, 72, 0.7)])
  return { foto, mini }
}

interface Props {
  foto?: string | null
  aoMudar: (foto: string | null, mini: string | null) => void
  rotulo?: string
}

export default function FotoInput({ foto, aoMudar, rotulo = 'Foto' }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  async function escolheu(arq?: File) {
    if (!arq) return
    setErro('')
    if (!arq.type.startsWith('image/')) return setErro('Escolha um arquivo de imagem.')
    setCarregando(true)
    try {
      const { foto, mini } = await prepararFoto(arq)
      aoMudar(foto, mini)
    } catch {
      setErro('Não foi possível usar essa imagem. Tente outra.')
    } finally {
      setCarregando(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className="foto-input">
      <button type="button" className="foto-circulo" onClick={() => ref.current?.click()} aria-label={foto ? 'Trocar foto' : 'Adicionar foto'}>
        {foto ? <img src={foto} alt="Foto do membro" /> : (
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
        )}
      </button>
      <div className="foto-acoes">
        <strong>{rotulo}</strong>
        <span className="sutil">Uma foto do rosto, de frente e com boa luz. Pode tirar na hora ou escolher da galeria.</span>
        <div className="linha-botoes">
          <button type="button" className="btn" onClick={() => ref.current?.click()} disabled={carregando}>
            {carregando ? 'Preparando…' : foto ? 'Trocar foto' : 'Tirar ou escolher foto'}
          </button>
          {foto && <button type="button" className="btn fantasma" onClick={() => aoMudar(null, null)}>Remover</button>}
        </div>
        {erro && <span className="foto-erro">{erro}</span>}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => escolheu(e.target.files?.[0])} />
    </div>
  )
}
