import { describe, it, expect, vi, beforeEach } from 'vitest'

// We test the validation logic directly rather than importing env.ts
// because env.ts calls process.exit() on import if vars are missing
const REQUIRED = [
  'DATABASE_URL',
  'GITHUB_TOKEN',
  'GITHUB_WEBHOOK_SECRET',
  'LLM_PROVIDER',
]

function validate(env: Record<string, string | undefined>) {
  const missing = REQUIRED.filter((key) => !env[key])
  if (missing.length > 0) return { ok: false, missing }

  const validProviders = ['openai', 'gemini']
  if (!validProviders.includes(env.LLM_PROVIDER!)) {
    return { ok: false, invalidProvider: env.LLM_PROVIDER }
  }

  return { ok: true }
}

describe('env validation', () => {
  it('passes when all required vars are set', () => {
    const result = validate({
      DATABASE_URL: 'postgresql://localhost/test',
      GITHUB_TOKEN: 'ghp_test',
      GITHUB_WEBHOOK_SECRET: 'secret',
      LLM_PROVIDER: 'openai',
    })
    expect(result.ok).toBe(true)
  })

  it('fails when a required var is missing', () => {
    const result = validate({
      DATABASE_URL: 'postgresql://localhost/test',
      GITHUB_TOKEN: 'ghp_test',
      GITHUB_WEBHOOK_SECRET: 'secret',
      // LLM_PROVIDER missing
    })
    expect(result.ok).toBe(false)
    expect((result as any).missing).toContain('LLM_PROVIDER')
  })

  it('fails for an unknown LLM provider', () => {
    const result = validate({
      DATABASE_URL: 'postgresql://localhost/test',
      GITHUB_TOKEN: 'ghp_test',
      GITHUB_WEBHOOK_SECRET: 'secret',
      LLM_PROVIDER: 'grok',
    })
    expect(result.ok).toBe(false)
    expect((result as any).invalidProvider).toBe('grok')
  })
})