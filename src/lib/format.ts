export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)

export const formatCompactNumber = (value: number) =>
  new Intl.NumberFormat('vi-VN', { notation: "compact", compactDisplay: "short" }).format(value)
