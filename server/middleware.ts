import type { NextFunction, Request, Response } from 'express';
import { getDb, resolveUserAccess } from './db.ts';
import {
  hashToken,
  hasPermission,
  type ModuleKey,
  type PermissionAction,
  type UserAccessContext,
} from './security.ts';

export const SESSION_COOKIE_NAME = 'hg_liendoi_session';

export interface AuthenticatedRequest extends Request {
  authUser?: UserAccessContext;
  sessionId?: string;
  mustChangePassword?: boolean;
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    const v = decodeURIComponent(part.slice(eqIdx + 1).trim());
    if (k) out[k] = v;
  }
  return out;
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

export function setSessionCookie(res: Response, token: string, isHttps: boolean): void {
  const flags = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
  ];
  if (isHttps) {
    flags.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    flags.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', flags.join('; '));
}

export function clearSessionCookie(res: Response, isHttps: boolean): void {
  const flags = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    flags.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    flags.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', flags.join('; '));
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
    return;
  }

  // CSRF check for cookie-authenticated state-changing requests
  const method = req.method.toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const usingBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (isMutation && !usingBearer) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        if (host && originHost !== host && !hasCustomHeader) {
          res.status(403).json({ error: 'Yêu cầu không hợp lệ (CSRF).' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Origin không hợp lệ.' });
        return;
      }
    }
  }

  const db = getDb();
  const tokenHash = hashToken(token);
  const session = db
    .prepare(`
      SELECT s.id, s.user_id, s.revoked, s.expires_at, u.must_change_password, u.is_locked
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as
    | {
        id: string;
        user_id: number;
        revoked: number;
        expires_at: string;
        must_change_password: number;
        is_locked: number;
      }
    | undefined;

  if (!session || session.revoked === 1 || session.is_locked === 1) {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn, bị thu hồi hoặc tài khoản đang bị khóa.' });
    return;
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn.' });
    return;
  }

  const access = resolveUserAccess(db, session.user_id);
  if (!access) {
    res.status(401).json({ error: 'Tài khoản không khả dụng hoặc đã bị khóa.' });
    return;
  }

  req.authUser = access;
  req.sessionId = session.id;
  req.mustChangePassword = session.must_change_password === 1;
  next();
}

export function requirePasswordReady(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (req.mustChangePassword) {
    res.status(403).json({
      code: 'MUST_CHANGE_PASSWORD',
      error: 'Bạn phải đổi mật khẩu mặc định trước khi sử dụng hệ thống.',
    });
    return;
  }
  next();
}

export function requirePermission(moduleKey: ModuleKey, action: PermissionAction = 'view') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Chưa xác thực.' });
      return;
    }
    if (req.mustChangePassword) {
      res.status(403).json({
        code: 'MUST_CHANGE_PASSWORD',
        error: 'Bắt buộc đổi mật khẩu trong lần đăng nhập đầu tiên.',
      });
      return;
    }
    if (!hasPermission(req.authUser, moduleKey, action)) {
      res.status(403).json({ error: 'Tài khoản không có quyền thực hiện thao tác này.' });
      return;
    }
    next();
  };
}
