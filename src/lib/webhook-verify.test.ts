import { describe, it, expect } from 'vitest'
import { createHmac } from 'crypto'
import { verifyGitHubSignature } from './webhook-verify'

const SECRET = 'test-webhook-secret'

function sign(payload: Buffer): string {
  const hmac = createHmac('sha256', SECRET)
  hmac.update(payload)
  return `sha256=${hmac.digest('hex')}`
}

describe('verifyGitHubSignature', () => {
  it('accepts a valid signature', () => {
    const payload = Buffer.from('{"action":"completed"}')
    expect(verifyGitHubSignature(payload, sign(payload), SECRET)).toBe(true)
  })

  it('rejects an invalid signature', () => {
    const payload = Buffer.from('{"action":"completed"}')
    expect(verifyGitHubSignature(payload, 'sha256=deadbeef', SECRET)).toBe(false)
  })

  it('rejects a missing signature', () => {
    const payload = Buffer.from('{"action":"completed"}')
    expect(verifyGitHubSignature(payload, undefined, SECRET)).toBe(false)
  })

  it('rejects a valid signature applied to a different payload', () => {
    const original = Buffer.from('{"action":"completed"}')
    const tampered = Buffer.from('{"action":"completed","injected":true}')
    expect(verifyGitHubSignature(tampered, sign(original), SECRET)).toBe(false)
  })
})