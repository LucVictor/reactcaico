import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Origens liberadas no CORS da API. Local por padrão; em produção troque no .env.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const host = env.VITE_DEV_HOST || '127.0.0.1'
  const port = Number(env.VITE_DEV_PORT || 5174)
  return {
    // Publicado na subpasta /mobile/ do domínio do portal.
    base: '/mobile/',
    plugins: [react()],
    server: {
      host,
      port,
      strictPort: true,
      // O celular pode abrir pelo IP da rede local; o host precisa aceitar isso.
      ...(host !== '127.0.0.1' && host !== 'localhost' ? { host: true } : {}),
    },
    preview: { host, port: 4174, strictPort: true },
  }
})
