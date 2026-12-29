/** Dispara o download de um blob no navegador. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function extensionForBlob(contentType: string | null, fallback: string): string {
  const type = (contentType || '').toLowerCase()
  if (type.includes('spreadsheetml') || type.includes('excel')) return 'xlsx'
  if (type.includes('pdf')) return 'pdf'
  if (type.includes('html')) return 'html'
  if (type.includes('csv')) return 'csv'
  return fallback
}
