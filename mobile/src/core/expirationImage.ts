import html2canvas from 'html2canvas'
import { prettyDate } from './format'
import { saveBlob } from './download'

// Cores e fontes computadas da tabela do web (Flowbite / Tailwind em tema escuro).
const WEB_FONT = 'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"'
const CELL_BORDER = '1px solid #374151'

const CELL_BASE: Partial<CSSStyleDeclaration> = {
  border: CELL_BORDER,
  padding: '8px',
  boxSizing: 'border-box',
}

export interface ExpirationImageItem {
  productCode: string
  productName: string
  quantity: number
  daysRemaining: number
  shelflifeDate: string
}

function applyStyle(el: HTMLElement, style: Partial<CSSStyleDeclaration>): void {
  Object.assign(el.style, style)
}

function createCell(tag: 'th' | 'td', text: string, style?: Partial<CSSStyleDeclaration>, colSpan?: number): HTMLElement {
  const cell = document.createElement(tag)
  applyStyle(cell, CELL_BASE)
  if (style) applyStyle(cell, style)
  if (colSpan) (cell as HTMLTableCellElement).colSpan = colSpan
  cell.textContent = text
  return cell
}

function dayColors(days: number): { backgroundColor: string; color: string } {
  if (days < 15) return { backgroundColor: '#f05252', color: '#ffffff' }
  if (days < 30) return { backgroundColor: '#e3a008', color: '#000000' }
  return { backgroundColor: '#0e9f6e', color: '#ffffff' }
}

async function renderExpirationsImageBlob(
  items: ExpirationImageItem[],
  localName: string,
): Promise<{ blob: Blob; filename: string }> {
  const wrapper = document.createElement('div')
  applyStyle(wrapper, {
    padding: '100px 30px 80px 30px',
    backgroundColor: '#1f2937',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '12px',
    boxSizing: 'border-box',
    // No web o wrapper usa fit-content na largura da viewport; max-content
    // garante o mesmo resultado de desktop também em telas de celular.
    width: 'max-content',
    height: 'fit-content',
    letterSpacing: 'normal',
    position: 'fixed',
    left: '-10000px',
    top: '-10000px',
    pointerEvents: 'none',
  })
  wrapper.setAttribute('aria-hidden', 'true')

  const title = document.createElement('h1')
  title.textContent = `Vencimentos da ${localName}`
  applyStyle(title, {
    textAlign: 'center',
    margin: '0 0 30px',
    fontSize: '22px',
    lineHeight: '1.5',
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  })

  const tableBox = document.createElement('div')
  applyStyle(tableBox, {
    width: '100%',
    maxWidth: '1000px',
    borderCollapse: 'collapse',
    tableLayout: 'auto',
  })

  const table = document.createElement('table')
  applyStyle(table, {
    width: '100%',
    textAlign: 'center',
    borderCollapse: 'collapse',
    fontSize: '16px',
    lineHeight: '24px',
    color: '#9ca3af',
    fontFamily: WEB_FONT,
  })

  const thead = document.createElement('thead')
  const headRow = document.createElement('tr')
  const headers = ['Código', 'Produto', 'Qtd.', 'Dias', 'Validade']
  headers.forEach((label, index) => {
    const th = createCell('th', label, {
      backgroundColor: '#374151',
      color: '#ffffff',
      fontSize: '12px',
      lineHeight: '16px',
      textTransform: 'uppercase',
      fontWeight: '700',
    })
    if (index === 0) th.style.borderTopLeftRadius = '8px'
    if (index === headers.length - 1) th.style.borderTopRightRadius = '8px'
    headRow.appendChild(th)
  })
  thead.appendChild(headRow)
  table.appendChild(thead)

  const tbody = document.createElement('tbody')

  if (items.length === 0) {
    const row = document.createElement('tr')
    row.style.backgroundColor = '#1f2937'
    const cell = createCell('td', 'Nenhum produto encontrado neste local.', {
      textAlign: 'center',
      color: '#6b7280',
      borderBottomLeftRadius: '8px',
      borderBottomRightRadius: '8px',
    }, 5)
    row.appendChild(cell)
    tbody.appendChild(row)
  } else {
    items.forEach((item, index) => {
      const row = document.createElement('tr')
      row.style.backgroundColor = index % 2 === 0 ? '#1f2937' : '#374151'
      row.style.color = '#e5e7eb'

      row.appendChild(createCell('td', item.productCode))
      row.appendChild(createCell('td', item.productName, {
        minWidth: '400px',
        wordBreak: 'break-word',
      }))
      row.appendChild(createCell('td', String(item.quantity)))
      row.appendChild(createCell('td', String(item.daysRemaining), {
        ...dayColors(item.daysRemaining),
        fontWeight: '600',
      }))
      row.appendChild(createCell('td', prettyDate(item.shelflifeDate)))

      if (index === items.length - 1) {
        const cells = row.children
        ;(cells[0] as HTMLElement).style.borderBottomLeftRadius = '8px'
        ;(cells[cells.length - 1] as HTMLElement).style.borderBottomRightRadius = '8px'
      }

      tbody.appendChild(row)
    })
  }

  table.appendChild(tbody)
  tableBox.appendChild(table)
  wrapper.appendChild(title)
  wrapper.appendChild(tableBox)
  document.body.appendChild(wrapper)

  try {
    // Aguarda o navegador calcular o layout antes de capturar (mesmo delay do web).
    await new Promise((resolve) => window.setTimeout(resolve, 200))

    const totalWidth = wrapper.scrollWidth
    const totalHeight = wrapper.scrollHeight

    const canvas = await html2canvas(wrapper, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#1f2937',
      scrollX: 0,
      scrollY: 0,
      windowWidth: totalWidth,
      windowHeight: totalHeight,
      x: 0,
      y: 0,
      logging: false,
    })

    const filename = `relatorio_vencimentos_${localName}.png`
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (blob) return { blob, filename }

    const response = await fetch(canvas.toDataURL('image/png'))
    return { blob: await response.blob(), filename }
  } finally {
    wrapper.remove()
  }
}

/**
 * Gera a imagem do relatório de vencimentos com o mesmo layout e opções do
 * `handleSaveImage` da tela web (`web/src/pages/expirations/view.tsx`).
 */
export async function saveExpirationsImage(items: ExpirationImageItem[], localName: string): Promise<void> {
  const { blob, filename } = await renderExpirationsImageBlob(items, localName)
  saveBlob(blob, filename)
}

export type ShareExpirationsResult = 'shared' | 'cancelled' | 'fallback'

/**
 * Compartilha o PNG diretamente pelo menu nativo do celular (Web Share API com
 * arquivo), onde o WhatsApp aparece entre os destinos. Caso o navegador não
 * suporte compartilhar arquivos, salva a imagem e abre o WhatsApp com o aviso
 * para anexá-la.
 */
export async function shareExpirationsImageOnWhatsApp(
  items: ExpirationImageItem[],
  localName: string,
): Promise<ShareExpirationsResult> {
  const { blob, filename } = await renderExpirationsImageBlob(items, localName)
  const file = new File([blob], filename, { type: 'image/png' })
  const title = `Vencimentos da ${localName}`
  const text = `Relatório de vencimentos - ${localName}`
  const canShareFiles = typeof navigator.share === 'function'
    && (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] }))

  if (canShareFiles) {
    try {
      await navigator.share({ files: [file], title, text })
      return 'shared'
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled'
    }
  }

  saveBlob(blob, filename)
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${text}\n\nImagem salva como ${filename}.`)}`
  window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
  return 'fallback'
}
