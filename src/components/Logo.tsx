/** Logo da Igreja CEFEA (coração, chama e Bíblia aberta) — redesenhada em vetor a partir do perfil @igrejacefea. */
export default function Logo({ tamanho = 40, branco = false }: { tamanho?: number; branco?: boolean }) {
  const azul = branco ? '#ffffff' : '#1b2a4e'
  const corte = branco ? '#0b2a70' : '#ffffff'
  return (
    <svg width={tamanho * 1.43} height={tamanho} viewBox="20 40 430 300" role="img" aria-label="CEFEA" className="logo-svg">
      <path d="M188,226 C118,196 90,128 128,90 C160,58 208,66 230,100 C252,66 300,58 332,90 C370,128 346,196 284,252" fill="none" stroke={azul} strokeWidth="22" strokeLinecap="round"/>
      <path d="M234,248 C202,224 204,186 238,134 C236,166 266,180 259,213 C256,231 247,243 234,248 Z" fill="#d4b062"/>
      <path d="M219,214 C223,196 235,181 249,170" fill="none" stroke={corte} strokeWidth="6" strokeLinecap="round"/>
      <path d="M227,238 C233,219 246,206 257,197" fill="none" stroke={corte} strokeWidth="5" strokeLinecap="round"/>
      <path d="M58,302 C110,288 160,262 205,254 C218,252 226,258 232,264 C238,258 246,252 259,254 C304,262 354,288 406,302 C350,300 300,288 260,280 C248,278 240,282 232,290 C224,282 216,278 204,280 C164,288 114,300 58,302 Z" fill={azul}/>
      <path d="M32,318 C100,308 160,296 200,296 C212,297 222,304 232,314 C242,304 252,297 264,296 C304,296 364,308 432,318 C364,316 304,312 266,312 C254,313 244,320 232,332 C220,320 210,313 198,312 C160,312 100,316 32,318 Z" fill="#d4b062"/>
    </svg>
  )
}
