import { loadUserLibrary, readBearer, replaceUserLibrary, syncUserLibrary, userFromToken } from '@/server/cloud-store';
import { jsonError, readJson } from '@/server/http';
import type { LibraryOp, LibrarySnapshot } from '@/lib/sync-ops';

export async function GET(request: Request) {
  const user = await userFromToken(readBearer(request));
  if (!user) return jsonError('Session expirée.', 401);
  const snapshot = await loadUserLibrary(user.id);
  return Response.json({ snapshot });
}

export async function POST(request: Request) {
  try {
    const user = await userFromToken(readBearer(request));
    if (!user) return jsonError('Session expirée.', 401);
    const body = await readJson<{ ops?: LibraryOp[]; snapshot?: LibrarySnapshot; replace?: boolean }>(request);
    if (body.replace && body.snapshot) {
      const snapshot = await replaceUserLibrary(user.id, body.snapshot);
      return Response.json({ snapshot });
    }
    const snapshot = await syncUserLibrary(user.id, body.ops ?? [], body.snapshot);
    return Response.json({ snapshot });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Synchronisation impossible.', 400);
  }
}
