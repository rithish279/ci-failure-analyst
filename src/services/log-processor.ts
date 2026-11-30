const SECRET_PATTERNS: RegExp[] = [
  /ghp_[a-zA-Z0-9]{36}/g,
  /github_pat_[a-zA-Z0-9_]{82}/g,
  /ghs_[a-zA-Z0-9]{36}/g,
  /xox[baprs]-[0-9a-zA-Z-]+/g,
  /sk-[a-zA-Z0-9]{48}/g,
  /Bearer\s+[a-zA-Z0-9._\-/+]{20,}/gi,
  /password\s*[:=]\s*\S+/gi,
  /passwd\s*[:=]\s*\S+/gi,
  /secret\s*[:=]\s*\S+/gi,
  /api[_-]?key\s*[:=]\s*\S+/gi,
]

const ANSI_ESCAPE = /\x1b\[[0-9;]*m/g

const RELEVANT_LINE = (line: string): boolean => {
  const l = line.toLowerCase()
  return (
    l.includes('error') ||
    l.includes('fail') ||
    l.includes('exception') ||
    l.includes('assert') ||
    l.includes('timeout') ||
    l.includes('cannot') ||
    l.includes('unable') ||
    l.includes('econnrefused') ||
    l.includes('enotfound') ||
    l.includes('exit code') ||
    line.startsWith('##[error]') ||
    /^\s+at\s/.test(line)
  )
}

const MAX_RELEVANT_LINES = 200
const MAX_CHARS = 32_000

export function processLogs(raw: string): string {
  if (!raw.trim()) return ''

  const lines = raw
    .split('\n')
    .map((l) => l.replace(ANSI_ESCAPE, '').trimEnd())

  const relevant = lines.filter(RELEVANT_LINE).slice(0, MAX_RELEVANT_LINES)

  const content =
    relevant.length > 0
      ? relevant.join('\n')
      : lines.slice(-MAX_RELEVANT_LINES).join('\n')

  let redacted = content
  for (const pattern of SECRET_PATTERNS) {
    redacted = redacted.replace(pattern, '[REDACTED]')
  }

  if (redacted.length > MAX_CHARS) {
    redacted = redacted.slice(0, MAX_CHARS) + '\n...(truncated)'
  }

  return redacted
}