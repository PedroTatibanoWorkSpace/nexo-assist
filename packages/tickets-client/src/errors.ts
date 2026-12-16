export type UnavailabilityReason = "unavailable" | "timeout" | "network" | "circuit_open";

export class TicketServiceError extends Error {
  constructor(
    message: string,
    readonly code: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class TicketServiceUnavailableError extends TicketServiceError {
  constructor(
    readonly reason: UnavailabilityReason,
    readonly attempts: number,
    options?: ErrorOptions,
  ) {
    super(`Ticket service unavailable (${reason}) after ${attempts} attempt(s)`, reason, options);
  }
}

export class TicketNotFoundError extends TicketServiceError {
  constructor(readonly ref: string) {
    super(`Ticket ${ref} not found`, "ticket_not_found");
  }
}

export class TicketRejectedError extends TicketServiceError {
  constructor(
    code: string,
    message: string,
    readonly status: number,
  ) {
    super(message, code);
  }
}

export class TransientFailure extends Error {
  constructor(
    readonly reason: Exclude<UnavailabilityReason, "circuit_open">,
    options?: ErrorOptions,
  ) {
    super(`Transient ticket service failure: ${reason}`, options);
    this.name = "TransientFailure";
  }
}
