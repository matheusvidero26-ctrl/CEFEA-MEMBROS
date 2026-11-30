import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// "npm run build:demo" gera um único HTML com o modo demonstração (sem banco)
export default defineConfig(({ mode }) => ({
  // só variáveis públicas: VITE_* e as NEXT_PUBLIC_SUPABASE_* da integração (nunca a service role)
  envPrefix: ['VITE_', 'NEXT_PUBLIC_SUPABASE_'],
  plugins: mode === 'demo' ? [react(), viteSingleFile()] : [react()],
  build: mode === 'demo' ? { outDir: 'dist-demo' } : undefined,
}))
