/** Thrown when an API call needs a token and there isn't one. */
export class SignInRequired extends Error {
  constructor() {
    super("Sign in to Google to load calendars")
  }
}
