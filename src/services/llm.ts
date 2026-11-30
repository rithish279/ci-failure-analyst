import OpenAI from 'openai'
import { GoogleGenerativeAI } from '@google/generative-ai'

export interface AnalysisResult {
  explanation: string
  suggestion: string
  category: 'database' | 'assertion' | 'timeout' | 'dependency' | 'unknown'
  failingFiles: string[]
}

interface LLMProvider {
  analyze(logContent: string, workflowName: string): Promise<AnalysisResult>
}

const VALID_CATEGORIES = ['database', 'assertion', 'timeout', 'dependency', 'unknown']

const PROMPT = (workflowName: string, logContent: string) => `
You are a CI/CD expert. Analyse this GitHub Actions failure from the "${workflowName}" workflow.

Log excerpt:
${logContent}

Respond with a JSON object only — no markdown fences, no preamble:
{
  "explanation": "2-3 sentence explanation of what failed and why",
  "suggestion": "2-3 sentence actionable fix",
  "category": "one of: database, assertion, timeout, dependency, unknown",
  "failingFiles": ["array of test file names from the logs, e.g. auth.test.ts — empty array if none found"]
}`

function normalise(parsed: AnalysisResult): AnalysisResult {
  if (!VALID_CATEGORIES.includes(parsed.category)) {
    parsed.category = 'unknown'
  }
  return parsed
}

// OpenAI
class OpenAIProvider implements LLMProvider {
  private client: OpenAI

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey })
  }

  async analyze(logContent: string, workflowName: string): Promise<AnalysisResult> {
    const response = await this.client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: PROMPT(workflowName, logContent) }],
      response_format: { type: 'json_object' },
      max_tokens: 600,
      temperature: 0.2,
    })

    const raw = response.choices[0]?.message?.content
    if (!raw) throw new Error('Empty response from OpenAI')

    return normalise(JSON.parse(raw) as AnalysisResult)
  }
}

// Gemini
class GeminiProvider implements LLMProvider {
  private client: GoogleGenerativeAI

  constructor(apiKey: string) {
    this.client = new GoogleGenerativeAI(apiKey)
  }

  async analyze(logContent: string, workflowName: string): Promise<AnalysisResult> {
    const model = this.client.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
        maxOutputTokens: 600,
      },
    })

    const result = await model.generateContent(PROMPT(workflowName, logContent))
    const text = result.response.text()

    if (!text) throw new Error('Empty response from Gemini')

    return normalise(JSON.parse(text) as AnalysisResult)
  }
}

// Factory
export function createLLMProvider(): LLMProvider {
  const type = process.env.LLM_PROVIDER ?? 'openai'

  switch (type) {
    case 'openai':
      if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set')
      return new OpenAIProvider(process.env.OPENAI_API_KEY)

    case 'gemini':
      if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set')
      return new GeminiProvider(process.env.GEMINI_API_KEY)

    default:
      throw new Error(`Unknown LLM_PROVIDER: "${type}". Valid options: openai, gemini`)
  }
}