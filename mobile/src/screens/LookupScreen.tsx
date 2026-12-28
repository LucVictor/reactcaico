import { useEffect, useRef, useState } from 'react'
import { productRepository, localRepository } from '../api/repositories'
import { ProductInfo, type ProductSearchItem, type LocalItem } from '../api/models'
import { useNav, Routes } from '../nav'
import { useScanResult } from '../nav'
import { EmptyState, ErrorCard, Icon, ProductResultCard, Spinner } from '../ui/components'
import { formatQuantity } from '../core/format'
import type { Session } from '../session'

type LookupMode = 'CODE' | 'BARCODE' | 'NAME'

export default function LookupScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const [mode, setMode] = useState<LookupMode>('CODE')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [product, setProduct] = useState<ProductInfo | null>(null)
  const [results, setResults] = useState<ProductSearchItem[]>([])
  const [total, setTotal] = useState(0)
  const [locals, setLocals] = useState<LocalItem[]>([])
  const highlightBranch = session.local
  const searchSeq = useRef(0)

  useEffect(() => {
    localRepository.list().then((r) => { if (r.ok) setLocals(r.data) })
  }, [])

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`

  const resetResult = () => {
    setProduct(null)
    setResults([])
    setTotal(0)
    setError(null)
  }

  const changeMode = (newMode: LookupMode) => {
    if (newMode === mode) return
    setMode(newMode)
    resetResult()
  }

  const search = async (override?: { mode?: LookupMode; term?: string }) => {
    const useMode = override?.mode ?? mode
    const term = (override?.term ?? query).trim()
    if (!term) {
      setError(useMode === 'NAME' ? 'Digite um nome para consultar.' : 'Digite um código para consultar.')
      return
    }
    const seq = ++searchSeq.current
    setLoading(true)
    setError(null)
    setProduct(null)
    setResults([])
    setTotal(0)

    if (useMode === 'CODE') {
      const result = await productRepository.lookupByCode(term)
      if (seq !== searchSeq.current) return
      if (result.ok) setProduct(result.data)
      else setError(result.message)
    } else if (useMode === 'BARCODE') {
      const result = await productRepository.lookupByBarcode(term)
      if (seq !== searchSeq.current) return
      if (result.ok) setProduct(result.data)
      else setError(result.message)
    } else {
      const result = await productRepository.searchByName(term, highlightBranch > 0 ? highlightBranch : null, 10)
      if (seq !== searchSeq.current) return
      if (result.ok) {
        setResults(result.data.items)
        setTotal(result.data.total)
      } else setError(result.message)
    }
    if (seq === searchSeq.current) setLoading(false)
  }

  const selectSearchResult = (item: ProductSearchItem) => {
    if (!item.code || !item.code.trim()) return
    setMode('CODE')
    setQuery(item.code)
    setResults([])
    setTotal(0)
    search({ mode: 'CODE', term: item.code })
  }

  useScanResult((code) => {
    setMode('BARCODE')
    setQuery(code)
    search({ mode: 'BARCODE', term: code })
  })

  const label = mode === 'CODE' ? 'Código do produto' : mode === 'BARCODE' ? 'Código de barras' : 'Nome do produto'
  const placeholder = mode === 'CODE' ? 'Digite o código interno' : mode === 'BARCODE' ? 'Digite ou escaneie o EAN' : 'Ex: arroz camil ou leite integral'

  return (
    <div className="screen-pad screen-col" style={{ paddingBottom: 24 }}>
      <div className="segmented">
        <button type="button" className={mode === 'CODE' ? 'selected' : ''} onClick={() => changeMode('CODE')}>Código</button>
        <button type="button" className={mode === 'BARCODE' ? 'selected' : ''} onClick={() => changeMode('BARCODE')}>EAN</button>
        <button type="button" className={mode === 'NAME' ? 'selected' : ''} onClick={() => changeMode('NAME')}>Nome</button>
      </div>
      <div className="spacer-12" />

      <div className="field-wrap">
        <div className="field">
          <span className="field-label">{label}</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            inputMode={mode === 'NAME' ? 'text' : 'numeric'}
            enterKeyHint="search"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search() } }}
          />
          {mode !== 'NAME' && (
            <div className="field-trailing">
              <button type="button" className="icon-btn primary" onClick={() => push(Routes.SCANNER)} aria-label="Escanear código de barras">
                <Icon name="qr_code_scanner" filled />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="spacer-8" />

      {loading ? (
        <div className="screen-col" style={{ alignItems: 'center', padding: 24 }}>
          <Spinner />
          <div className="spacer-8" />
          <span className="t-body-small muted">{mode === 'NAME' ? 'Buscando produtos...' : 'Consultando produto...'}</span>
        </div>
      ) : error ? (
        <>
          <ErrorCard message={error} />
          <div className="spacer-16" />
        </>
      ) : mode === 'NAME' && results.length > 0 ? (
        <div className="screen-col">
          <div className="t-title-medium bold">Resultados ({total})</div>
          <div className="spacer-8" />
          {results.map((item, idx) => (
            <div key={`${item.id}-${idx}`} style={{ marginBottom: 8 }}>
              <button
                type="button"
                className="card"
                onClick={() => selectSearchResult(item)}
                style={{ textAlign: 'left', border: 'none', width: '100%', display: 'block', color: 'inherit' }}
              >
                <div style={{ padding: 12 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <Icon name="inventory_2" filled className="primary-text" />
                    <span className="t-title-small bold grow">{item.name}</span>
                  </div>
                  <div className="spacer-4" />
                  {item.code && <div className="t-body-small muted">Código: {item.code}</div>}
                  {item.quantitySystem != null && (
                    <div className="t-body-small primary-text">Estoque: {formatQuantity(item.quantitySystem)} un</div>
                  )}
                  {item.price != null && <div className="t-body-small muted">Preço: R$ {item.price}</div>}
                  {item.barcodes.length > 0 && <div className="t-body-small muted">EAN: {item.barcodes[0]}</div>}
                  <div className="spacer-8" />
                  <div style={{ textAlign: 'right' }} className="t-label-large primary-text">Ver produto</div>
                </div>
              </button>
            </div>
          ))}
        </div>
      ) : product ? (
        <ProductResultCard product={product} highlightBranch={highlightBranch} localName={localName} />
      ) : (
        <EmptyState
          icon="search"
          title={mode === 'NAME' ? 'Busque um produto pelo nome' : 'Consulte um produto'}
          subtitle={mode === 'NAME'
            ? 'Digite parte do nome, produto ou marca para localizar itens rapidamente.'
            : 'Digite o código interno ou use a câmera para escanear o código de barras.'}
        />
      )}
    </div>
  )
}
