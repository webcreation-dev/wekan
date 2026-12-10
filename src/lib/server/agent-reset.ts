import 'server-only'

/** Durée pendant laquelle un client peut choisir un nouveau mot de passe après réinitialisation par un agent. */
export const AGENT_RESET_HOURS = 48

export const agentResetPending = (at: Date | null | undefined) =>
  !!at && Date.now() - at.getTime() < AGENT_RESET_HOURS * 3600 * 1000
