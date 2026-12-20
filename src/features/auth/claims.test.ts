import { describe, expect, it } from 'vitest'
import { isOperator } from './claims'

// TC-ADM-01-02: the operator gate. The refusal page itself is a CT case (not run here).
describe('isOperator', () => {
  it('TC-ADM-01-02 refuses a signed-in token that has no operator role', () => {
    expect(isOperator({ sub: 'u1', roles: ['INSTRUCTOR'] })).toBe(false)
    expect(isOperator({ sub: 'u1' })).toBe(false)
    expect(isOperator(undefined)).toBe(false)
  })

  it('TC-ADM-01-02 admits a token that carries PLATFORM_ADMIN', () => {
    expect(isOperator({ sub: 'u1', roles: ['LEARNER', 'PLATFORM_ADMIN'] })).toBe(true)
  })
})
