/** Business-rule violation that the UI can show to the user as-is. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "DomainError"
  }
}
