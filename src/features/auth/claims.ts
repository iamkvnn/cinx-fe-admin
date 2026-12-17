/** Claims an `admin` access token carries (RFC 9068; cinx/contracts/openapi/cinx-auth.yaml). */
export type AccessClaims = {
  sub: string
  sid?: string
  client_id?: string
  email?: string
  name?: string
  roles?: string[]
  entitlements?: string[]
  acr?: string
  amr?: string[]
  auth_time?: number
  exp?: number
}

/** Roles that may open the admin (contracts/security/cinx-authorization.yaml); each API still checks its own permission. */
export const OPERATOR_ROLES: Record<string, string> = {
  PLATFORM_ADMIN: 'Quản trị viên',
}

export function decodeAccessToken(token: string | undefined): AccessClaims | undefined {
  const payload = token?.split('.')[1]
  if (!payload) return undefined
  try {
    const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'))
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.codePointAt(0) ?? 0))) as AccessClaims
  } catch {
    return undefined
  }
}

export function rolesOf(claims: AccessClaims | undefined): string[] {
  return claims?.roles ?? []
}

export function hasOperatorRole(roles: readonly string[]) {
  return roles.some((role) => role in OPERATOR_ROLES)
}

export function isOperator(claims: AccessClaims | undefined) {
  return hasOperatorRole(rolesOf(claims))
}

/** The broadest operator role, in OPERATOR_ROLES' order, for the header. */
export function roleLabel(claims: AccessClaims | undefined) {
  const roles = rolesOf(claims)
  const role = Object.keys(OPERATOR_ROLES).find((r) => roles.includes(r))
  return role ? OPERATOR_ROLES[role] : 'Người dùng'
}
