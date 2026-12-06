import type { Request, Response, NextFunction } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'node:fs';
import path from 'node:path';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email: string;
    emailVerified: boolean;
    name: string;
  };
}

function loadProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return String(parsed.projectId);
      }
    }
  } catch {
    // Fallback to environment variable
  }
  return process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '';
}

function getFirebaseAdminAuth() {
  const projectId = loadProjectId();
  if (!projectId) {
    throw new Error('Firebase projectId is not configured on the server.');
  }
  const app = getApps().length ? getApps()[0] : initializeApp({ projectId });
  return getAuth(app);
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please sign in with Google.'
      }
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({
      error: {
        code: 'INVALID_TOKEN',
        message: 'Malformed authorization token.'
      }
    });
    return;
  }

  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'A verified email account is required to access this API.'
        }
      });
      return;
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === 'string' ? decoded.name : ''
    };
    next();
  } catch {
    res.status(401).json({
      error: {
        code: 'TOKEN_VERIFICATION_FAILED',
        message: 'Your session token is invalid or expired. Please sign in again.'
      }
    });
  }
}

export function requireSchedulerOrUserAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const expectedSecret = process.env.SCHEDULER_SECRET?.trim();
  const providedSecret = req.headers['x-scheduler-secret'];

  if (expectedSecret && typeof providedSecret === 'string' && providedSecret === expectedSecret) {
    next();
    return;
  }

  void requireFirebaseAuth(req, res, next);
}
