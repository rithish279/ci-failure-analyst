import OpenAI from 'openai'

export interface AnalysisResult {
  explanation: string
  suggestion: string
  category: 'database' | 'assertion' | 'timeout' | 'dependency' | 'unknown'
  failingFiles: string[]
}

interface LLMProvider {
  analyze(logContent: string, workflowName: string): Promise<AnalysisResult>
}

class OpenAIProvider implements LLMProvider {
  private client: OpenAI
  private model = 'gpt-4o-mini'

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey })
  }

  async analyze(logContent: string, workflowName: string): Promise<AnalysisResult> {
    const prompt = `You are a CI/CD expert. Analyse this GitHub Actions failure from the "${workflowName}" workflow.

Log excerpt:
${logContent}

Respond with a JSON object only — no markdown fences, no preamble:
{
  "explanation": "2-3 sentence explanation of what failed and why",
  "suggestion": "2-3 sentence actionable fix",
  "category": "one of: database, assertion, timeout, dependency, unknown",
  "failingFiles": ["array of test file names from the logs, e.g. auth.test.ts — empty array if none found"]
}`

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      max_tokens: 600,
      temperature: 0.2,
    })

    const raw = response.choices[0]?.message?.content
    if (!raw) throw new Error('Empty response from OpenAI')

    const parsed = JSON.parse(raw) as AnalysisResult

    const validCategories = ['database', 'assertion', 'timeout', 'dependency', 'unknown']
    if (!validCategories.includes(parsed.category)) {
      parsed.category = 'unknown'
    }

    return parsed
  }
}

export function createLLMProvider(): LLMProvider {
  const type = process.env.LLM_PROVIDER ?? 'openai'

  switch (type) {
    case 'openai':
      if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set')
      return new OpenAIProvider(process.env.OPENAI_API_KEY)
    default:
      throw new Error(`Unknown LLM_PROVIDER: "${type}"`)
  }
}