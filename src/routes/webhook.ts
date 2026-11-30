import type { FastifyInstance } from 'fastify'
import { verifyGitHubSignature } from '../lib/webhook-verify'
import { fetchFailedJobLogs, postPRComment } from '../services/github'
import { processLogs } from '../services/log-processor'
import { createLLMProvider } from '../services/llm'
import { prisma } from '../lib/prisma'

export async function webhookRoutes(app: FastifyInstance) {
  app.post('/webhook', async (request, reply) => {
    // 1. Verify signature
    const signature = request.headers['x-hub-signature-256'] as string | undefined
    const rawBody = (request as any).rawBody as Buffer

    if (!verifyGitHubSignature(rawBody, signature, process.env.GITHUB_WEBHOOK_SECRET ?? '')) {
      app.log.warn('Rejected webhook: invalid signature')
      return reply.status(401).send({ error: 'Invalid signature' })
    }

    // 2. Only handle workflow_run events
    const event = request.headers['x-github-event']
    if (event !== 'workflow_run') {
      return reply.status(200).send({ skipped: true, reason: `event: ${event}` })
    }

    const payload = request.body as any
    const run = payload.workflow_run
    const repo = payload.repository

    // 3. Only process completed failures
    if (payload.action !== 'completed' || run.conclusion !== 'failure') {
      return reply.status(200).send({ skipped: true, reason: 'not a failure' })
    }

    // 4. Idempotency check
    const existing = await prisma.failure.findUnique({
      where: { workflowRunId: BigInt(run.id) },
    })
    if (existing) {
      return reply.status(200).send({ skipped: true, reason: 'already processed' })
    }

    // 5. Persist the failure immediately
    const failure = await prisma.failure.create({
      data: {
        workflowRunId: BigInt(run.id),
        workflowName: run.name,
        repoOwner: repo.owner.login,
        repoName: repo.name,
        branchName: run.head_branch,
        commitSha: run.head_sha,
        prNumber: run.pull_requests?.[0]?.number ?? null,
        failingFiles: [],
      },
    })

    // 6. Process in background — GitHub expects a response within 10 seconds
    setImmediate(async () => {
      try {
        const rawLogs = await fetchFailedJobLogs(
          repo.owner.login,
          repo.name,
          run.id,
          process.env.GITHUB_TOKEN ?? ''
        )

        const processedLogs = processLogs(rawLogs)
        const llm = createLLMProvider()
        const analysis = await llm.analyze(processedLogs, run.name)

        await prisma.$transaction([
          prisma.failure.update({
            where: { id: failure.id },
            data: {
              category: analysis.category,
              failingFiles: analysis.failingFiles,
            },
          }),
          prisma.analysis.create({
            data: {
              failureId: failure.id,
              explanation: analysis.explanation,
              suggestion: analysis.suggestion,
              model: 'gpt-4o-mini',
            },
          }),
        ])

        if (failure.prNumber) {
          await postPRComment(
            repo.owner.login,
            repo.name,
            failure.prNumber,
            analysis.explanation,
            analysis.suggestion,
            process.env.GITHUB_TOKEN ?? ''
          )
        }

        app.log.info({ failureId: failure.id }, 'Analysis complete')
      } catch (err) {
        app.log.error({ err, failureId: failure.id }, 'Failed to process workflow failure')
      }
    })

    return reply.status(202).send({ received: true, failureId: failure.id })
  })
}