/** `MM/YYYY` labels of the last 12 months with `key` at 0, then filled from the items whose `timeLabel` is `YYYY-MM` or `MM/YYYY`. */
export function last12Months<K extends string>(
  key: K,
  items: ({ timeLabel?: string } | null | undefined)[] | undefined,
  valueOf: (item: any) => number, // eslint-disable-line @typescript-eslint/no-explicit-any
): ({ month: string } & Record<K, number>)[] {
  const months = [] as ({ month: string } & Record<K, number>)[]
  const now = new Date()
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const label = `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    months.push({ month: label, [key]: 0 } as { month: string } & Record<K, number>)
  }

  items?.forEach((item) => {
    if (!item) return
    const rawLabel = item.timeLabel || ""
    let monthKey = ""
    if (rawLabel.includes("-")) {
      const parts = rawLabel.split("-")
      if (parts.length >= 2) monthKey = `${parts[1].padStart(2, '0')}/${parts[0]}`
    } else if (rawLabel.includes("/")) {
      const parts = rawLabel.split("/")
      if (parts.length >= 2) monthKey = `${parts[0].padStart(2, '0')}/${parts[1]}`
    }
    const existing = months.find(m => m.month === monthKey || m.month === rawLabel)
    if (existing) (existing as Record<string, number | string>)[key] = valueOf(item)
  })
  return months
}
