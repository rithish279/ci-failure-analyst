import { env } from './lib/env'
import Fastify from 'fastify'
import { webhookRoutes } from './routes/webhook'
import { patternsRoutes } from './routes/patterns'

const app = Fastify({ logger: true })

app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
  try {
    ;(req as any).rawBody = body
    done(null, JSON.parse((body as Buffer).toString('utf8')))
  } catch (err) {
    done(err as Error)
  }
})

app.register(webhookRoutes)
app.register(patternsRoutes)

app.get('/health', async () => ({ ok: true, ts: new Date().toISOString() }))

const start = async () => {
  try {
    const port = Number(process.env.PORT ?? 3000)
    await app.listen({ port, host: '0.0.0.0' })
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

start()