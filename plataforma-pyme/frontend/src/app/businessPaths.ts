const slugs: Record<string, string> = {
  'walos-demo': 'harbor-finch',
  'comercio-demo': 'northline-outfitters',
  'servicios-demo': 'juniper-ink',
}

export function businessSlug(id: string): string {
  return slugs[id] ?? id.replace(/^demo-business-/, 'business-')
}

export function businessIdFromSlug(slug: string): string {
  return Object.entries(slugs).find(([, value]) => value === slug)?.[0]
    ?? (/^business-[0-9a-f-]{36}$/.test(slug) ? 'demo-' + slug : slug)
}

export function recordReference(id: string): string {
  if (slugs[id]) return slugs[id]
  if (!id.startsWith('demo-')) return id
  const prefix = id.replace(/^demo-/, '').replace(/-[0-9a-f]{8}-.*$/, '').toUpperCase()
  return prefix + '-' + id.replaceAll('-', '').slice(-12).toUpperCase()
}

export function personName(email: string): string {
  return email.split('@')[0].split(/[._-]+/).filter(Boolean)
    .map(part => part[0].toUpperCase() + part.slice(1)).join(' ')
}

