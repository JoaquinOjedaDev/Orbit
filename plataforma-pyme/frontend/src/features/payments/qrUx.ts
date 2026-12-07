import type { QrIntent } from './qrIntentGateway.ts'

export type QrStatus = QrIntent['status']
export type QrStatusPresentation = {
  title: string
  description: string
  tone: 'pending' | 'success' | 'warning' | 'neutral'
  nextStep: string
}
const LABELS: Record<QrStatus, QrStatusPresentation> = {
  ESPERANDO_PAGO: {
    title: 'Pending', tone: 'pending',
    description: 'A QR reference is ready. The outcome is pending.',
    nextStep: 'Record an outcome or cancel this request.',
  },
  APROBADA_DEMO: {
    title: 'Approval recorded', tone: 'pending',
    description: 'Approval has been recorded. The sale is awaiting confirmation.',
    nextStep: 'Confirm the sale to update inventory.',
  },
  FINALIZADA: {
    title: 'QA sale confirmed', tone: 'success',
    description: 'The internal sale was confirmed together with their voucher and the stock movements that correspond.',
    nextStep: 'Check the voucher. This transaction does not credit payment market money.',
  },
  REQUIERE_REVISION: {
    title: 'Review required', tone: 'warning',
    description: 'The sale could not be recorded. No stock was deducted.',
    nextStep: 'Check catalogue, location and availability; do not re-generate a sale from this QR.',
  },
  INDETERMINADA: {
    title: 'Outcome uncertain', tone: 'warning',
    description: 'The outcome is still unresolved.',
    nextStep: 'Check status and events before retrying.',
  },
  RECHAZADA: {
    title: 'Declined', tone: 'neutral',
    description: 'The outcome was recorded as declined.',
    nextStep: 'For another operation, create a new QR from the POS.',
  },
  CANCELADA: {
    title: 'QR canceled', tone: 'neutral',
    description: 'The attempt was cancelled.',
    nextStep: 'For another operation, create a new QR from the POS.',
  },
  EXPIRADA: {
    title: 'QR expired', tone: 'neutral',
    description: "The deadline for this workspace QR ended without a valid approval.",
    nextStep: 'For another operation, create a new QR from the POS.',
  },
}
export function qrStatusPresentation(status: QrStatus): QrStatusPresentation {
  return LABELS[status]
}
export function qrEffectiveStatus(status: QrStatus, expiresAt: string, now: number): QrStatus {
  return status === 'ESPERANDO_PAGO' && new Date(expiresAt).getTime() <= now ? 'EXPIRADA' : status
}
export function qrNeedsRecovery(status: QrStatus): boolean {
  return status === 'INDETERMINADA' || status === 'REQUIERE_REVISION'
}
