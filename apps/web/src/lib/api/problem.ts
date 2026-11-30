import { problemSchema } from '@project/contracts';
import type { Problem } from '@project/contracts';

export class ProblemError extends Error {
  constructor(readonly problem: Problem) { super(problem.code); this.name = 'ProblemError'; }
  get status() { return this.problem.status; }
  static async fromResponse(response: Response): Promise<ProblemError> {
    const parsed = problemSchema.safeParse(await response.json().catch(() => null));
    return new ProblemError(parsed.success && parsed.data.status === response.status ? parsed.data : {
      type: 'about:blank', title: 'Service unavailable', status: response.status >= 400 ? response.status : 502,
      code: 'DEPENDENCY_UNAVAILABLE', correlationId: 'unavailable',
    });
  }
}
