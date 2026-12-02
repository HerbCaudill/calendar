/** A failed Google API request, with its HTTP status. */
export class GoogleApiError extends Error {
  /** HTTP status, such as 401 when the token has expired or 410 when a sync token has. */
  readonly status: number

  constructor(
    /** HTTP status. */
    status: number,
    /** Google's error message. */
    message: string,
  ) {
    super(message)
    this.status = status
  }
}
