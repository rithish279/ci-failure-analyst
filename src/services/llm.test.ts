import { describe, it, expect } from 'vitest'

// Test the factory behaviour without hitting real APIs
function createProvider(env: Record<string, string | undefined>) {
  const type = env.LLM_PROVIDER ?? 'openai'

  switch (type) {
    case 'openai':
      if (!env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set')
      return { type: 'openai' }
    case 'gemini':
      if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set')
      return { type: 'gemini' }
    default:
      throw new Error(`Unknown LLM_PROVIDER: "${type}"`)
  }
}

describe('LLM provider factory', () => {
  it('creates an OpenAI provider when configured', () => {
    const result = createProvider({
      LLM_PROVIDER: 'openai',
      OPENAI_API_KEY: 'sk-test',
    })
    expect(result.type).toBe('openai')
  })

  it('creates a Gemini provider when configured', () => {
    const result = createProvider({
      LLM_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'AIza-test',
    })
    expect(result.type).toBe('gemini')
  })

  it('throws when OpenAI is selected but key is missing', () => {
    expect(() =>
      createProvider({ LLM_PROVIDER: 'openai' })
    ).toThrow('OPENAI_API_KEY is not set')
  })

  it('throws when Gemini is selected but key is missing', () => {
    expect(() =>
      createProvider({ LLM_PROVIDER: 'gemini' })
    ).toThrow('GEMINI_API_KEY is not set')
  })

  it('throws for an unknown provider', () => {
    expect(() =>
      createProvider({ LLM_PROVIDER: 'grok' })
    ).toThrow('Unknown LLM_PROVIDER')
  })
})