import {
  changePassword,
  deleteAccount,
  loginUser,
  logoutToken,
  readBearer,
  registerUser,
  requestPasswordReset,
  resetPassword,
  updateProfile,
  userFromToken,
} from '@/server/cloud-store';
import { jsonError, readJson } from '@/server/http';

export async function GET(request: Request) {
  const user = await userFromToken(readBearer(request));
  if (!user) return jsonError('Session expirée.', 401);
  return Response.json({ user });
}

export async function POST(request: Request) {
  try {
    const body = await readJson<{
      action?: string;
      email?: string;
      password?: string;
      username?: string;
      token?: string;
      currentPassword?: string;
      nextPassword?: string;
    }>(request);

    if (body.action === 'register') {
      const session = await registerUser({
        email: body.email ?? '',
        password: body.password ?? '',
        username: body.username ?? '',
      });
      return Response.json(session);
    }
    if (body.action === 'login') {
      const session = await loginUser(body.email ?? '', body.password ?? '');
      return Response.json(session);
    }
    if (body.action === 'logout') {
      await logoutToken(readBearer(request));
      return Response.json({ ok: true });
    }
    if (body.action === 'forgot') {
      const result = await requestPasswordReset(body.email ?? '');
      return Response.json({
        ok: true,
        message: 'Si un compte existe, une réinitialisation a été préparée.',
        resetToken: result.resetToken,
        emailConfigured: false,
      });
    }
    if (body.action === 'reset') {
      await resetPassword(body.token ?? '', body.nextPassword ?? '');
      return Response.json({ ok: true });
    }

    const user = await userFromToken(readBearer(request));
    if (!user) return jsonError('Session expirée.', 401);

    if (body.action === 'password') {
      await changePassword(user.id, body.currentPassword ?? '', body.nextPassword ?? '');
      return Response.json({ ok: true, reauth: true });
    }
    if (body.action === 'delete') {
      await deleteAccount(user.id);
      return Response.json({ ok: true });
    }

    return jsonError('Action inconnue.');
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Authentification impossible.', 400);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await userFromToken(readBearer(request));
    if (!user) return jsonError('Session expirée.', 401);
    const body = await readJson<{ username?: string; avatarUrl?: string }>(request);
    const next = await updateProfile(user.id, body);
    return Response.json({ user: next });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Mise à jour impossible.', 400);
  }
}
