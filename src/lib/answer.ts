// Server only. For routes that read or write tickets.

/** Runs a route's work. If the database fails, it logs why and answers with a JSON error. */
export function answerOrError(doing: string, work: () => Response): Response {
  try {
    return work();
  } catch (error) {
    console.error(`Could not ${doing}:`, error);
    return Response.json({ error: `could not ${doing}` }, { status: 500 });
  }
}
