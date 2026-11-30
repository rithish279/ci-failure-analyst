import type { FastifyInstance } from 'fastify'
import { prisma } from '../lib/prisma'

export async function patternsRoutes(app: FastifyInstance) {
  app.get('/patterns', async (_request, reply) => {
    const [totalFailures, categoryGroups, allFailures] = await Promise.all([
      prisma.failure.count(),
      prisma.failure.groupBy({
        by: ['category'],
        _count: { category: true },
        orderBy: {
          _count: { category: 'desc' },
        },
        where: { category: { not: null } },
      }),
      prisma.failure.findMany({
        select: { failingFiles: true },
        where: { failingFiles: { isEmpty: false } },
      }),
    ])

    const fileCount: Record<string, number> = {}
    for (const { failingFiles } of allFailures) {
      for (const file of failingFiles) {
        fileCount[file] = (fileCount[file] ?? 0) + 1
      }
    }

    const topFailingFiles = Object.entries(fileCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([file, count]) => ({ file, count }))

    return reply.send({
      totalFailures,
      recurringPatterns: categoryGroups.length,
      categories: categoryGroups.map((g: { category: string | null; _count: { category: number } }) => ({
        name: g.category ?? 'unknown',
        count: g._count.category,
     })),
      topFailingFiles,
    })
  })

  app.get('/failures', async (request, reply) => {
    const { limit = '20', repo } = request.query as { limit?: string; repo?: string }

    const failures = await prisma.failure.findMany({
      take: Math.min(Number(limit), 100),
      orderBy: { createdAt: 'desc' },
      where: repo
        ? { repoName: { contains: repo, mode: 'insensitive' } }
        : undefined,
      include: { analysis: true },
    })

    return reply.send({ failures })
  })
}