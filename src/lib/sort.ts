/** The `sort` query parameter the gateway's list endpoints read: a JSON object of field to direction. */
export function sortParam(sort: { key: string; direction: 'asc' | 'desc' } | undefined): string | undefined {
  return sort ? JSON.stringify({ [sort.key]: sort.direction.toUpperCase() }) : undefined
}
