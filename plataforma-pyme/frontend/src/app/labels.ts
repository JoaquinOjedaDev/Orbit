/** Human-readable English labels. Persisted and API enum values stay unchanged. */
const labels: Record<string, string> = {
  ACTIVO: 'Active', ACTIVA: 'Active', INACTIVO: 'Inactive', INACTIVA: 'Inactive', PAUSADA: 'Paused',
  ABIERTA: 'Open', CERRADA: 'Closed', PENDIENTE: 'Pending', ACEPTADA: 'Accepted', EXPIRADA: 'Expired',
  RECHAZADA: 'Rejected', RECHAZADO: 'Rejected', CANCELADA: 'Canceled', CANCELADO: 'Canceled',
  REGISTRADA: 'Recorded', REGISTRADA_DEMO: 'Recorded in demo', RECIBIDA: 'Received',
  CONFIRMADA: 'Confirmed', CERRADA_SIN_RECEPCION: 'Closed without receipt', SUSPENDIDA: 'Suspended',
  TITULAR_ADMINISTRATIVO: 'Owner', ADMINISTRADOR: 'Administrator', ENCARGADO: 'Manager', TRABAJADOR: 'Staff member',
  LOCAL: 'Shop or branch', FERIA: 'Market or pop-up', DEPOSITO: 'Warehouse', OFICINA: 'Office',
  CASA: 'Home', OTRO: 'Other location', BIEN: 'Goods', SERVICIO: 'Service',
  UNIDAD: 'Unit', GRAMO: 'Gram', KILOGRAMO: 'Kilogram', MILILITRO: 'Milliliter', LITRO: 'Liter',
  PAQUETE: 'Pack', CAJA: 'Box', CONCEPTO: 'Custom item',
  AJUSTE_ENTRADA: 'Stock increase', AJUSTE_SALIDA: 'Stock decrease', AJUSTE_CONTEO: 'Count adjustment',
  TRASLADO: 'Transfer', TRANSFER: 'Transfer', COUNT: 'Stock count', BATCH_COUNT: 'Batch count',
  ESPERANDO_PAGO: 'Awaiting payment', APROBADA_DEMO: 'Simulated approval', FINALIZADA: 'Finalized',
  SIMULADO_APROBADO: 'Simulated approval', REQUIERE_REVISION: 'Review required',
  PREPARANDO: 'Preparing', INDETERMINADA: 'Uncertain', VENCIDA: 'Expired',
}

export function englishLabel(value: string | null | undefined): string {
  return value ? labels[value] ?? value.replaceAll('_', ' ') : 'Not provided'
}

