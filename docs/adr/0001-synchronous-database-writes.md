# Database writes are synchronous

Every money-moving record and its Posting must be saved together or not at all. Drizzle's `expo-sqlite` driver runs transactions synchronously: given an `async` callback, it commits as soon as the callback returns its promise, so a later failure is not rolled back. Use cases therefore write through a synchronous unit of work that passes the repositories in, and no code inside it may be `async`.

## Consequences

- Repository methods used inside a unit of work return plain values, not promises.
- Phases 3–5 save their records and Postings through the same unit of work.
