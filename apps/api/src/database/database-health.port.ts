/** Infrastructure readiness only; no ORM or financial access is exposed. */
export const DATABASE_HEALTH = Symbol('DATABASE_HEALTH');
export interface DatabaseHealthPort {
  checkHealth(): Promise<void>;
}
