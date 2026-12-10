import { AuthError } from './api/authApi'

/** "3 phút" / "45 giây" from a retry hint. */
export function formatWait(seconds: number | undefined) {
  if (!seconds || seconds <= 0) return 'ít phút'
  if (seconds < 90) return `${Math.ceil(seconds)} giây`
  if (seconds < 5400) return `${Math.ceil(seconds / 60)} phút`
  return `${Math.ceil(seconds / 3600)} giờ`
}

function weakPasswordMessage(errors: unknown) {
  const rule = JSON.stringify(errors ?? '')
  if (rule.includes('COMMON')) return 'Mật khẩu này quá phổ biến. Hãy chọn mật khẩu khó đoán hơn.'
  if (rule.includes('MATCHES_EMAIL')) return 'Mật khẩu không được trùng với email.'
  if (rule.includes('LENGTH')) return 'Mật khẩu phải dài từ 8 đến 128 ký tự.'
  return 'Mật khẩu chưa đủ mạnh. Dùng 8 đến 128 ký tự và tránh mật khẩu phổ biến.'
}

/** Where the error came from, for the codes whose meaning depends on it. */
export type AuthContext = 'login' | 'mfa' | 'password' | 'step-up' | 'setup'

/** Vietnamese copy for an auth failure (error codes: cinx/contracts/openapi/cinx-auth.yaml). */
export function authErrorMessage(error: unknown, context: AuthContext = 'login'): string {
  if (!(error instanceof AuthError)) return 'Có lỗi xảy ra. Vui lòng thử lại.'
  switch (error.code) {
    case 'NETWORK':
      return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
    case 'NOT_OPERATOR':
      return 'Tài khoản này không có quyền quản trị. Hãy dùng tài khoản vận hành do quản trị viên cấp.'
    case 'INVALID_CREDENTIALS':
      return context === 'password' ? 'Mật khẩu hiện tại không đúng.' : 'Email hoặc mật khẩu không đúng.'
    case 'ACCOUNT_LOCKED_TEMPORARILY':
      return `Tài khoản tạm khóa vì nhập sai nhiều lần. Thử lại sau ${formatWait(error.retryAfterSeconds)}.`
    case 'RATE_LIMITED':
      return `Bạn thao tác quá nhanh. Thử lại sau ${formatWait(error.retryAfterSeconds)}.`
    case 'RESEND_TOO_SOON':
      return `Vui lòng chờ ${formatWait(error.retryAfterSeconds)} trước khi gửi lại.`
    case 'EMAIL_NOT_VERIFIED':
      return 'Email của tài khoản này chưa được xác minh. Một mã mới đã được gửi tới email.'
    case 'ACCOUNT_SUSPENDED':
      return 'Tài khoản đang bị tạm ngưng. Liên hệ quản trị viên để được hỗ trợ.'
    case 'ACCOUNT_BANNED': {
      const until = error.banExpiresAt ? new Date(error.banExpiresAt) : null
      return until && !Number.isNaN(until.getTime())
        ? `Tài khoản bị khóa đến ${until.toLocaleString('vi-VN')}.`
        : 'Tài khoản đã bị khóa vĩnh viễn.'
    }
    case 'MFA_REQUIRED_FOR_ROLE':
      return 'Vai trò của tài khoản bắt buộc phải bật xác thực 2 lớp.'
    case 'CHALLENGE_INVALID':
      return 'Phiên xác thực đã hết hạn. Hãy đăng nhập lại.'
    case 'TOTP_INVALID':
    case 'CODE_INVALID':
      return error.attemptsLeft !== undefined
        ? `Mã không đúng. Còn ${error.attemptsLeft} lần thử.`
        : context === 'mfa'
          ? 'Mã không đúng hoặc đã hết hạn. Nhập mã mới từ ứng dụng, hoặc một mã khôi phục.'
          : 'Mã không đúng hoặc đã hết hạn. Nhập mã mới từ ứng dụng xác thực.'
    case 'CODE_EXPIRED':
      return 'Mã đã hết hạn. Hãy lấy mã mới.'
    case 'TOTP_ALREADY_ENABLED':
      return 'Xác thực 2 lớp đã được bật cho tài khoản này.'
    case 'TOTP_NOT_ENABLED':
      return 'Tài khoản chưa bật xác thực 2 lớp nên không thể xác thực lại.'
    case 'WEAK_PASSWORD':
      return weakPasswordMessage(error.errors)
    case 'VALIDATION_FAILED':
      return 'Thông tin chưa hợp lệ. Kiểm tra lại rồi thử lại.'
    case 'UNAUTHORIZED':
    case 'REFRESH_INVALID':
      return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.'
    default:
      return error.status >= 500 ? 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.' : 'Không thực hiện được. Vui lòng thử lại.'
  }
}
