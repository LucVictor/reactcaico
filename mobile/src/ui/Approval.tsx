import { prettyDateTimeIso } from '../core/format'

export type ApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface ApprovalInfo {
  approvalStatus: ApprovalStatus | null
  rejectionReason: string | null
  approvedBy: string | null
  approvedAt: string | null
}

const STATUS_META: Record<ApprovalStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Pendente', bg: '#FFECB3', fg: '#B45309' },
  approved: { label: 'Aprovado', bg: '#DCEDC8', fg: '#2E7D32' },
  rejected: { label: 'Reprovado', bg: '#FFCDD2', fg: '#C62828' },
}

export function ApprovalBadge({ status }: { status?: ApprovalStatus | null }) {
  if (!status) return null
  const meta = STATUS_META[status] ?? STATUS_META.pending
  return (
    <span
      className="t-label-small"
      style={{
        display: 'inline-block', borderRadius: 50, padding: '3px 10px', whiteSpace: 'nowrap',
        background: meta.bg, color: meta.fg, fontWeight: 600,
      }}
    >
      {meta.label}
    </span>
  )
}

export function ApprovalNote({ item }: { item: ApprovalInfo }) {
  if (item.approvalStatus !== 'rejected') return null
  const parts: string[] = []
  if (item.approvedBy) parts.push(`por ${item.approvedBy}`)
  if (item.approvedAt) parts.push(`em ${prettyDateTimeIso(item.approvedAt)}`)
  const meta = parts.length > 0 ? `Reprovado ${parts.join(' ')}` : null
  if (!item.rejectionReason && !meta) return null
  return (
    <div
      className="t-body-small"
      style={{
        marginTop: 6, padding: '6px 10px', borderRadius: 8,
        background: 'color-mix(in srgb, var(--error-container) 60%, transparent)',
        color: 'var(--on-error-container)',
      }}
    >
      {meta && <div className="semibold">{meta}</div>}
      {item.rejectionReason && (
        <div><span className="semibold">Motivo:</span> {item.rejectionReason}</div>
      )}
    </div>
  )
}
