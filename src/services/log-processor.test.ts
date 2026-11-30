import { describe, it, expect } from 'vitest'
import { processLogs } from './log-processor'

describe('processLogs', () => {
    it('returns empty string for empty input', () => {
        expect(processLogs('')).toBe('')
        expect(processLogs('   ')).toBe('')
    })

    it('redacts GitHub classic PATs', () => {
        const log = 'Using token: ghp_abcdefghijklmnopqrstuvwxyz0123456789'
        const result = processLogs(log)
        expect(result).toContain('[REDACTED]')
        expect(result).not.toMatch(/ghp_[a-zA-Z0-9]{36}/)
    })

    it('redacts OpenAI API keys', () => {
        const log = 'OPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOP1234'
        const result = processLogs(log)
        expect(result).not.toContain('sk-abcdefghijklmnop')
    })

    it('redacts Bearer tokens', () => {
        const log = 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig'
        const result = processLogs(log)
        expect(result).toContain('[REDACTED]')
    })

    it('filters logs to relevant error lines', () => {
        const log = [
            '2024-01-01T00:00:00Z Running setup',
            '2024-01-01T00:00:01Z Installing deps',
            'Error: Cannot connect to database',
            '2024-01-01T00:00:02Z Cleanup',
        ].join('\n')
        const result = processLogs(log)
        expect(result).toContain('Error: Cannot connect to database')
        expect(result).not.toContain('Installing deps')
    })

    it('strips ANSI escape codes', () => {
        const log = 'Error: \x1b[31mfailed\x1b[0m with code 1'
        const result = processLogs(log)
        expect(result).not.toContain('\x1b[')
        expect(result).toContain('failed')
    })

    it('truncates very long logs', () => {
        const longLog = 'Error: something failed\n'.repeat(10_000)
        const result = processLogs(longLog)
        expect(result.length).toBeLessThan(35_000)
    })
})