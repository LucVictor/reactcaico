import { useEffect, useRef, useState } from 'react'
import {
  stockToolsRepository, type StockDownloadFormat, type StockToolKey,
} from '../api/repositories'
import type { StockListing } from '../api/models'
import type { UploadFile } from '../api/repositories'
import {
  EmptyState, ErrorCard, Field, InfoCard, PrimaryButton, RefreshRow, SectionCard, Spinner,
} from '../ui/components'
import { pickFiles } from '../media'
import { formatQuantity } from '../core/format'
import { extensionForBlob, saveBlob } from '../core/download'
import { AuditPanel } from './AuditScreen'

type Tab = StockToolKey | 'audit'

const TABS: { key: Tab; label: string }[] = [
  { key: 'fruits-vegetables', label: 'Frutas' },
  { key: 'product-listing', label: 'PDF' },
  { key: 'text-listing', label: 'Texto' },
  { key: 'audit', label: 'Auditoria' },
]

function ListingResult({ listing, toolKey, includePdfStock }: {
  listing: StockListing
  toolKey: StockToolKey
  includePdfStock: boolean
}) {
  const [exporting, setExporting] = useState<StockDownloadFormat | null>(null)
  const [creating, setCreating] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const missingCodes = listing.missingCodes ?? []
  const canExport = toolKey === 'fruits-vegetables' || listing.codes.length > 0

  const totalExtra = listing.totalCodes
  const extraLabel = toolKey === 'fruits-vegetables'
    ? 'Códigos na lista'
    : toolKey === 'product-listing'
      ? 'Códigos no PDF'
      : 'Códigos no texto'

  const download = async (format: StockDownloadFormat) => {
    setFeedback(null)
    setExporting(format)
    const result = await stockToolsRepository.download(toolKey, format, listing, includePdfStock)
    setExporting(null)
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.message })
      return
    }
    const fallbackExt = format === 'excel' ? 'xlsx' : 'pdf'
    const fileName = result.data.filename
      || `${toolKey}_${format}.${extensionForBlob(result.data.contentType, fallbackExt)}`
    saveBlob(result.data.blob, fileName)
  }

  const createTask = async () => {
    setFeedback(null)
    setCreating(true)
    const result = await stockToolsRepository.createTask(
      toolKey,
      toolKey === 'fruits-vegetables' ? undefined : listing.codes,
    )
    setCreating(false)
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.message })
      return
    }
    setFeedback({
      type: 'success',
      text: result.data.message || `Tarefa #${result.data.taskId ?? '-'} criada com sucesso.`,
    })
  }

  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <div className="grow card pad" style={{ padding: 12 }}>
          <div className="t-label-small muted">Produtos encontrados</div>
          <div className="spacer-4" />
          <div className="t-title-large bold">{listing.total}</div>
        </div>
        <div className="grow card pad" style={{ padding: 12 }}>
          <div className="t-label-small muted">Filial</div>
          <div className="spacer-4" />
          <div className="t-title-large bold">{listing.branchCode ?? '-'}</div>
        </div>
      </div>
      <div className="spacer-8" />
      <div className="row" style={{ gap: 8 }}>
        {totalExtra !== null && (
          <div className="grow card pad" style={{ padding: 12 }}>
            <div className="t-label-small muted">{extraLabel}</div>
            <div className="spacer-4" />
            <div className="t-title-large bold">{totalExtra}</div>
          </div>
        )}
        {missingCodes.length > 0 && (
          <div className="grow card pad" style={{ padding: 12 }}>
            <div className="t-label-small muted">Não encontrados</div>
            <div className="spacer-4" />
            <div className="t-title-large bold" style={{ color: 'var(--warning-amber)' }}>{missingCodes.length}</div>
          </div>
        )}
      </div>

      {missingCodes.length > 0 && (
        <>
          <div className="spacer-12" />
          <div
            className="t-body-small"
            style={{
              padding: '8px 10px', borderRadius: 10,
              background: 'var(--warning-amber-container)', color: '#6b4a00',
            }}
          >
            <div className="semibold">Códigos não encontrados:</div>
            <div className="pre-wrap">{missingCodes.join(', ')}</div>
          </div>
        </>
      )}

      <div className="spacer-12" />
      <SectionCard>
        <div className="t-title-medium primary-text" style={{ marginBottom: 8 }}>
          Produtos da lista
        </div>
        {listing.items.length === 0 ? (
          <div className="t-body-medium muted">Nenhum produto encontrado para esta lista.</div>
        ) : (
          <div style={{ maxHeight: '42dvh', overflowY: 'auto' }}>
            {listing.items.map((item, index) => (
              <div
                key={`${item.code}-${index}`}
                className="row-top"
                style={{
                  gap: 8, padding: '8px 0',
                  borderBottom: index < listing.items.length - 1 ? '1px solid var(--outline-variant)' : undefined,
                }}
              >
                <div className="grow">
                  <div className="t-body-medium semibold">{item.name}</div>
                  <div className="t-label-small muted">Cód. {item.code || '-'}</div>
                </div>
                {toolKey === 'product-listing' && item.pdfStock !== null && item.pdfStock !== undefined && (
                  <span className="chip gray">{formatQuantity(item.pdfStock)}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <div className="spacer-12" />
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-outlined"
          onClick={() => download('excel')}
          disabled={!canExport || exporting !== null || creating}
        >
          {exporting === 'excel' ? <Spinner small /> : <span className="material-symbols-outlined" aria-hidden="true">table_view</span>}
          Planilha
        </button>
        <button
          type="button"
          className="btn btn-outlined"
          onClick={() => download('pdf')}
          disabled={!canExport || exporting !== null || creating}
        >
          {exporting === 'pdf' ? <Spinner small /> : <span className="material-symbols-outlined" aria-hidden="true">picture_as_pdf</span>}
          PDF
        </button>
        <button
          type="button"
          className="btn btn-outlined"
          onClick={() => download('print')}
          disabled={!canExport || exporting !== null || creating}
        >
          {exporting === 'print' ? <Spinner small /> : <span className="material-symbols-outlined" aria-hidden="true">print</span>}
          Imprimir
        </button>
        <button
          type="button"
          className="btn btn-filled-tonal"
          onClick={createTask}
          disabled={listing.items.length === 0 || creating || exporting !== null}
        >
          {creating ? <Spinner small /> : <span className="material-symbols-outlined" aria-hidden="true">playlist_add_check</span>}
          Criar tarefa
        </button>
      </div>

      {feedback && (
        <>
          <div className="spacer-12" />
          {feedback.type === 'success'
            ? <InfoCard message={feedback.text} inline />
            : <ErrorCard message={feedback.text} inline />}
        </>
      )}
    </>
  )
}

export default function StockToolsScreen() {
  const [tab, setTab] = useState<Tab>('fruits-vegetables')
  const [listing, setListing] = useState<StockListing | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [pdfFile, setPdfFile] = useState<UploadFile | null>(null)
  const [includePdfStock, setIncludePdfStock] = useState(false)
  const [text, setText] = useState('')

  const fruitsLoaded = useRef(false)

  const loadFruits = async () => {
    setLoading(true)
    setError(null)
    const result = await stockToolsRepository.fruitsVegetables()
    setLoading(false)
    if (result.ok) setListing(result.data)
    else { setListing(null); setError(result.message) }
  }

  useEffect(() => {
    if (tab !== 'fruits-vegetables' || fruitsLoaded.current) return
    fruitsLoaded.current = true
    void loadFruits()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const switchTab = (next: Tab) => {
    if (next === tab) return
    setTab(next)
    setListing(null)
    setError(null)
    setLoading(false)
    setPdfFile(null)
    setIncludePdfStock(false)
    setText('')
    fruitsLoaded.current = false
  }

  const choosePdf = async () => {
    setError(null)
    const files = await pickFiles({ accept: '.pdf,application/pdf' })
    if (files.length === 0) return
    const file = files[0]
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setError('Arquivo inválido. Selecione um PDF.')
      return
    }
    setPdfFile({
      blob: file,
      name: file.name || `lista_${Date.now()}.pdf`,
      mimeType: file.type || 'application/pdf',
    })
  }

  const submitPdf = async () => {
    if (!pdfFile) { setError('Selecione o PDF da lista.'); return }
    setLoading(true)
    setError(null)
    setListing(null)
    const result = await stockToolsRepository.productListing(pdfFile)
    setLoading(false)
    if (result.ok) setListing(result.data)
    else setError(result.message)
  }

  const submitText = async () => {
    const trimmed = text.trim()
    if (!trimmed) { setError('Cole os códigos dos produtos.'); return }
    setLoading(true)
    setError(null)
    setListing(null)
    const result = await stockToolsRepository.textListing(trimmed)
    setLoading(false)
    if (result.ok) setListing(result.data)
    else setError(result.message)
  }

  return (
    <div className="screen-col">
      <div style={{ padding: '8px 16px 0' }}>
        <div className="segmented">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={tab === item.key ? 'selected' : ''}
              onClick={() => switchTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="spacer-12" />

      {tab === 'fruits-vegetables' && (
        <div className="screen-col">
          <RefreshRow onRefresh={loadFruits} refreshing={loading} subtitle="Lista pronta de frutas e verduras" />
          <div className="screen-pad" style={{ paddingTop: 4 }}>
            {error ? (
              <>
                <ErrorCard message={error} />
                <div className="spacer-12" />
                <PrimaryButton text="Tentar novamente" onClick={loadFruits} />
              </>
            ) : loading && !listing ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
            ) : listing ? (
              <ListingResult listing={listing} toolKey="fruits-vegetables" includePdfStock={false} />
            ) : (
              <EmptyState
                icon="grocery"
                title="Lista não carregada"
                subtitle="Toque em atualizar para buscar a lista de frutas e verduras."
              />
            )}
            <div className="spacer-32" />
          </div>
        </div>
      )}

      {tab === 'product-listing' && (
        <div className="screen-pad" style={{ paddingTop: 4 }}>
          <SectionCard title="Lista a partir do PDF do sistema">
            <div className="t-body-small muted">
              Envie o PDF do relatório de produtos sem venda. O sistema lê o arquivo e monta a lista para você.
            </div>
            <div className="spacer-12" />
            <button type="button" className="btn btn-outlined btn-full" onClick={choosePdf} disabled={loading}>
              <span className="material-symbols-outlined" aria-hidden="true">upload_file</span>
              {pdfFile ? 'Escolher outro PDF' : 'Escolher PDF'}
            </button>
            {pdfFile && (
              <>
                <div className="spacer-8" />
                <div className="t-body-small semibold">{pdfFile.name}</div>
              </>
            )}
            <div className="spacer-12" />
            <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includePdfStock}
                onChange={(e) => setIncludePdfStock(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <span className="t-body-small">Incluir o estoque do PDF nos downloads</span>
            </label>
            <div className="spacer-12" />
            <PrimaryButton
              text="Enviar PDF"
              onClick={submitPdf}
              loading={loading}
              enabled={!!pdfFile}
            />
          </SectionCard>
          <div className="spacer-12" />
          {error && (
            <>
              <ErrorCard message={error} />
              <div className="spacer-12" />
            </>
          )}
          {loading && !listing && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>
          )}
          {listing && (
            <ListingResult listing={listing} toolKey="product-listing" includePdfStock={includePdfStock} />
          )}
          <div className="spacer-32" />
        </div>
      )}

      {tab === 'text-listing' && (
        <div className="screen-pad" style={{ paddingTop: 4 }}>
          <SectionCard title="Lista a partir de códigos colados">
            <div className="t-body-small muted">
              Cole os códigos de uma mensagem ou de outro arquivo. O sistema monta a lista com os produtos encontrados.
            </div>
            <div className="spacer-12" />
            <Field
              label="Códigos dos produtos"
              value={text}
              onChange={(v) => { setText(v); setError(null) }}
              multiline
              rows={8}
              placeholder="Cole aqui os códigos dos produtos..."
              disabled={loading}
            />
            <div className="spacer-12" />
            <PrimaryButton
              text="Montar lista"
              onClick={submitText}
              loading={loading}
              enabled={!!text.trim()}
            />
          </SectionCard>
          <div className="spacer-12" />
          {error && (
            <>
              <ErrorCard message={error} />
              <div className="spacer-12" />
            </>
          )}
          {loading && !listing && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>
          )}
          {listing && <ListingResult listing={listing} toolKey="text-listing" includePdfStock={false} />}
          <div className="spacer-32" />
        </div>
      )}

      {tab === 'audit' && (
        <div className="screen-pad" style={{ paddingTop: 4 }}>
          <AuditPanel />
          <div className="spacer-32" />
        </div>
      )}
    </div>
  )
}
