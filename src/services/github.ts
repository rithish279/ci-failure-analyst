const API = 'https://api.github.com'

function githubHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

interface Job {
  id: number
  name: string
  conclusion: string | null
}

export async function fetchFailedJobLogs(
  owner: string,
  repo: string,
  runId: number,
  token: string
): Promise<string> {
  const jobsRes = await fetch(
    `${API}/repos/${owner}/${repo}/actions/runs/${runId}/jobs`,
    { headers: githubHeaders(token) }
  )

  if (!jobsRes.ok) {
    throw new Error(`GitHub jobs API returned ${jobsRes.status}`)
  }

  const { jobs } = (await jobsRes.json()) as { jobs: Job[] }
  const failedJobs = jobs.filter((j) => j.conclusion === 'failure')

  if (failedJobs.length === 0) {
    return 'No failed jobs found in this run.'
  }

  const logParts = await Promise.all(
    failedJobs.slice(0, 3).map(async (job) => {
      const logRes = await fetch(
        `${API}/repos/${owner}/${repo}/actions/jobs/${job.id}/logs`,
        { headers: githubHeaders(token), redirect: 'follow' }
      )

      if (!logRes.ok) {
        return `### ${job.name}\n[Could not retrieve logs: HTTP ${logRes.status}]`
      }

      const text = await logRes.text()
      return `### Job: ${job.name}\n${text}`
    })
  )

  return logParts.join('\n\n---\n\n')
}

export async function postPRComment(
  owner: string,
  repo: string,
  prNumber: number,
  explanation: string,
  suggestion: string,
  token: string
): Promise<void> {
  const body = [
    '## 🔍 CI failure analysis',
    '',
    `**What failed:** ${explanation}`,
    '',
    `**Suggested fix:** ${suggestion}`,
    '',
    '---',
    '*Posted automatically by ci-failure-analyst*',
  ].join('\n')

  const res = await fetch(
    `${API}/repos/${owner}/${repo}/issues/${prNumber}/comments`,
    {
      method: 'POST',
      headers: { ...githubHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    }
  )

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Failed to post PR comment: ${res.status} — ${text}`)
  }
}