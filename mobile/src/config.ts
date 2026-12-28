// URL da API vinda do .env (com a barra no fim).
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://apicaico.caicodistribuidora.com/')
  .replace(/\/+$/, '/')

// Origens da página web para o CORS da API. Troque no .env em produção.
export const CORS_ORIGINS: string[] = (import.meta.env.VITE_CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o: string) => o.trim())
  .filter(Boolean)
  .map((o: string) => (o === 'null' ? 'null' : o.replace(/\/+$/, '')))

// Endereço do portal de escolha de versão (raiz do domínio) e chave da escolha salva.
export const PORTAL_URL = import.meta.env.VITE_PORTAL_URL || '/'
export const PORTAL_STORAGE_KEY = 'caico:portal:versao'

export const APP_NAME = 'Ferramentas de Estoque'
export const APP_OWNER = 'Caicó Distribuidora'
