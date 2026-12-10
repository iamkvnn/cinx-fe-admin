/** A date with time in the admin's locale; an account that never signed in shows a plain note. */
export const formatDate = (dateString?: string) => {
  if (!dateString) return "Chưa từng truy cập"
  return new Date(dateString).toLocaleDateString('vi-VN', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}
