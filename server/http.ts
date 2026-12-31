export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new Error('Corps de requête invalide.');
  }
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
