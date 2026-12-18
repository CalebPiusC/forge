import type { FastifyPluginAsync } from 'fastify'
import { createProjectInputSchema, updateProjectInputSchema } from '@forge/types'
import { AppError, notFound, validationFailed } from '../errors.js'
import type { ProjectRepository } from '../persistence/projects.js'

interface ProjectParams {
  id: string
}

/**
 * Group validation issues by the field they belong to.
 *
 * Every write that rejects input reports it the same way, so a client can put
 * each message beside the control that caused it. An issue with no path is a
 * problem with the body as a whole and is filed under `_`.
 */
function fieldErrorsFrom(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): Record<string, string[]> {
  const fields: Record<string, string[]> = {}
  for (const issue of issues) {
    const key = issue.path.join('.') || '_'
    ;(fields[key] ??= []).push(issue.message)
  }
  return fields
}

/**
 * Project CRUD over `/v1/projects`.
 *
 * Handlers stay thin: validate at the boundary, call the repository, return.
 * Domain rules that outlive a single route (approval, versioning) belong in
 * the domain modules and arrive with the artefact increment.
 */
export const projectRoutes: FastifyPluginAsync<{
  repository: ProjectRepository
}> = async (app, { repository }) => {
  app.get('/projects', async () => ({ items: repository.list() }))

  app.post('/projects', async (request, reply) => {
    const parsed = createProjectInputSchema.safeParse(request.body)
    if (!parsed.success) {
      throw validationFailed('Check the highlighted fields and try again.', {
        fields: fieldErrorsFrom(parsed.error.issues),
      })
    }

    const project = repository.create(parsed.data)
    return reply.status(201).send(project)
  })

  app.get<{ Params: ProjectParams }>('/projects/:id', async (request) => {
    const project = repository.findById(request.params.id)
    if (!project) throw notFound('That project does not exist, or has been deleted.')
    return project
  })

  app.patch<{ Params: ProjectParams }>('/projects/:id', async (request) => {
    const parsed = updateProjectInputSchema.safeParse(request.body)
    if (!parsed.success) {
      // The message tells the caller to check the highlighted fields, so the
      // response has to say which fields those are — as creation already does.
      throw validationFailed('Check the highlighted fields and try again.', {
        fields: fieldErrorsFrom(parsed.error.issues),
      })
    }
    if (Object.keys(parsed.data).length === 0) {
      throw new AppError('VALIDATION_FAILED', 'Nothing to update.', 422)
    }

    const project = repository.update(request.params.id, parsed.data)
    if (!project) throw notFound('That project does not exist, or has been deleted.')
    return project
  })

  app.delete<{ Params: ProjectParams }>('/projects/:id', async (request, reply) => {
    const deleted = repository.softDelete(request.params.id)
    if (!deleted) throw notFound('That project does not exist, or has been deleted.')
    return reply.status(204).send()
  })
}
