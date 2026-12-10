/** Money and duration as the admin shows them; also the unique-id merge of two lists. */
export const formatPrice = (price: number | undefined) => {
  if (price === undefined) return '0 ₫'
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price)
}

export const formatDuration = (minutes: number | undefined) => {
  if (!minutes) return '0 phút'
  const hours = Math.floor(minutes / 60)
  const mins = Math.floor(minutes % 60)
  if (hours > 0 && mins > 0) return `${hours} giờ ${mins} phút`
  if (hours > 0) return `${hours} giờ`
  return `${mins} phút`
}

/** Ids of both lists, each once, in first-seen order. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getUniqueIds = (arr1?: any[], arr2?: any[]) => {
  const ids = new Set<string>()
  arr1?.forEach(item => ids.add(item.id))
  arr2?.forEach(item => ids.add(item.id))
  return Array.from(ids)
}
