const REQUIRED_ENV_VARS = [
  'DATABASE_URL',
  'GITHUB_TOKEN',
  'GITHUB_WEBHOOK_SECRET',
  'LLM_PROVIDER',
] as const

type RequiredEnv = (typeof REQUIRED_ENV_VARS)[number]

function assertEnv(): Record<RequiredEnv, string> {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key])

  if (missing.length > 0) {
    console.error('Missing required environment variables:')
    missing.forEach((key) => console.error(`  - ${key}`))
    console.error('\nCopy .env.example to .env and fill in the values.')
    process.exit(1)
  }

  const provider = process.env.LLM_PROVIDER
  const validProviders = ['openai', 'gemini']
  if (!validProviders.includes(provider!)) {
    console.error(`Invalid LLM_PROVIDER: "${provider}"`)
    console.error(`Valid options: ${validProviders.join(', ')}`)
    process.exit(1)
  }

  return process.env as Record<RequiredEnv, string>
}

export const env = assertEnv()