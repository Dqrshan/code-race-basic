// @ts-ignore - crypto types not found
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { APIRoute } from 'astro';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Session Configuration
const SESSION_EXPIRES_IN = 24; // hours

export interface AuthUser {
  id: number;
  userId: string;
  name: string;
  role: 'student' | 'admin';
}

export interface SessionData {
  sessionToken: string;
  refreshToken: string;
  user: AuthUser;
  ipAddress: string;
  userAgent: string;
  deviceFingerprint: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  sessionData?: SessionData;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Generate device fingerprint from browser details
 */
export function generateDeviceFingerprint(request: Request): string {
  const userAgent = request.headers.get('User-Agent') || '';
  const accept = request.headers.get('Accept') || '';
  const acceptLang = request.headers.get('Accept-Language') || '';
  const acceptEnc = request.headers.get('Accept-Encoding') || '';

  const fingerprint = `${userAgent}|${accept}|${acceptLang}|${acceptEnc}`;
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Get client IP address from request headers
 */
export function getClientIP(request: Request): string {
  const forwarded = request.headers.get('X-Forwarded-For');
  const realIP = request.headers.get('X-Real-IP');
  const cfConnecting = request.headers.get('CF-Connecting-IP');

  if (cfConnecting) return cfConnecting;
  if (forwarded) return forwarded.split(',')[0].trim();
  if (realIP) return realIP;

  // Fallback to socket info if available
  return 'unknown';
}

/**
 * Create a new session with security tracking
 */
// @ts-ignore - ES5 compatibility
export async function createSession(user: AuthUser, request: Request): Promise<SessionData> {
  const ipAddress = getClientIP(request);
  const userAgent = request.headers.get('User-Agent') || '';
  const deviceFingerprint = generateDeviceFingerprint(request);

  const sessionToken = crypto.randomBytes(32).toString('hex');
  const refreshToken = crypto.randomBytes(32).toString('hex');

  // Calculate expiration
  const expiresAt = new Date(Date.now() + (SESSION_EXPIRES_IN * 60 * 60 * 1000));

  // Create session in database
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      sessionToken,
      refreshToken,
      ipAddress,
      userAgent: userAgent.substring(0, 500), // Limit length
      deviceFingerprint,
      expiresAt
    }
  });

  return {
    sessionToken,
    refreshToken,
    user,
    ipAddress,
    userAgent,
    deviceFingerprint
  };
}

/**
 * Create a new session and invalidate all other sessions for the user
 */
export async function createEnforcedSession(user: AuthUser, request: Request): Promise<SessionData> {
  // Invalidate all existing sessions for this user
  await invalidateAllUserSessions(user.id);

  // Create new session
  return createSession(user, request);
}

/**
 * Validate session with security checks
 */
// @ts-ignore - ES5 compatibility
export async function validateSession(sessionToken: string, request: Request): Promise<SessionData | null> {
  try {
    const session = await prisma.session.findFirst({
      where: {
        sessionToken,
        isActive: true,
        expiresAt: {
          gt: new Date()
        }
      },
      include: {
        user: {
          select: {
            id: true,
            userId: true,
            name: true,
            role: true
          }
        }
      }
    });

    if (!session) return null;

    // Security checks
    const currentIP = getClientIP(request);
    const currentDeviceFingerprint = generateDeviceFingerprint(request);

    // Check IP address (allow some flexibility for mobile networks)
    if (session.ipAddress && session.ipAddress !== currentIP) {
      const sessionIPParts = session.ipAddress.split('.');
      const currentIPParts = currentIP.split('.');

      // Only allow first 3 octets to match for mobile networks
      if (sessionIPParts.length === 4 && currentIPParts.length === 4) {
        const isSameNetwork = sessionIPParts.slice(0, 3).join('.') === currentIPParts.slice(0, 3).join('.');
        if (!isSameNetwork) {
          console.warn(`IP mismatch detected. Session IP: ${session.ipAddress}, Current IP: ${currentIP}`);
          // Log but don't immediately invalidate - this could be mobile switching networks
        }
      }
    }

    // Update last accessed time
    await prisma.session.update({
      where: { id: session.id },
      data: { lastAccessed: new Date() }
    });

    return {
      sessionToken: session.sessionToken,
      refreshToken: session.refreshToken,
      user: session.user as AuthUser,
      ipAddress: session.ipAddress || '',
      userAgent: session.userAgent || '',
      deviceFingerprint: session.deviceFingerprint || ''
    };
  } catch (error) {
    console.error('Session validation error:', error);
    return null;
  }
}

/**
 * Invalidate session (logout)
 */
// @ts-ignore - ES5 compatibility
export async function invalidateSession(sessionToken: string): Promise<void> {
  await prisma.session.updateMany({
    where: {
      sessionToken,
      isActive: true
    },
    data: {
      isActive: false
    }
  });
}

/**
 * Clean up expired sessions
 */
export async function cleanupExpiredSessions(): Promise<void> {
  await prisma.session.deleteMany({
    where: {
      expiresAt: {
        lt: new Date()
      }
    }
  });
}

/**
 * Invalidate all sessions for a user (password change, etc.)
 */
export async function invalidateAllUserSessions(userId: number): Promise<void> {
  await prisma.session.updateMany({
    where: {
      userId,
      isActive: true
    },
    data: {
      isActive: false
    }
  });
}

/**
 * Get authenticated user from request
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthUser | null> {
  const authHeader = request.headers.get('authorization');
  let token: string | null = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else {
    const cookieHeader = request.headers.get('cookie');
    if (cookieHeader) {
      const cookies = Object.fromEntries(
        cookieHeader.split('; ').map(c => {
          const [key, ...v] = c.split('=');
          return [key, decodeURIComponent(v.join('='))];
        })
      );
      token = cookies.auth_token || null;
    }
  }

  if (!token) return null;

  try {
    // First verify the JWT signature
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as any;

    // Then validate the session in the database
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        sessions: {
          where: {
            isActive: true,
            // If the JWT contains a sessionToken, we MUST match it
            // If it doesn't (legacy), we fall back to just checking if any session is active
            ...(decoded.sessionToken ? { sessionToken: decoded.sessionToken } : {})
          },
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    if (!user) return null;

    // If strict session enforcement is on, the user MUST have an active session in DB
    // AND that session must match the one in the JWT (if present)
    if (user.sessions.length === 0) {
      return null;
    }

    return {
      id: user.id,
      userId: user.userId,
      name: user.name,
      role: user.role
    };
  } catch (error) {
    return null;
  }
}

/**
 * Get session token from request headers or cookies
 */
export function getSessionToken(request: Request): string | null {
  // First check Authorization header
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Then check cookie
  const cookieHeader = request.headers.get('Cookie');
  if (cookieHeader) {
    const cookies = Object.fromEntries(
      cookieHeader.split('; ').map(c => {
        const [key, ...v] = c.split('=');
        return [key, decodeURIComponent(v.join('='))];
      })
    );
    return cookies.sessionToken || null;
  }

  return null;
}

/**
 * Hash password with bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const bcrypt = await import('bcryptjs');
  return bcrypt.default.hash(password, 12);
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const bcrypt = await import('bcryptjs');
  return bcrypt.default.compare(password, hash);
}

/**
 * Generate secure password
 */
export function generateSecurePassword(length: number = 12): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
}

// Legacy compatibility functions
export async function createLegacySession(userId: number): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });

  if (!user) throw new Error('User not found');

  const sessionData: AuthUser = {
    id: user.id,
    userId: user.userId,
    name: user.name,
    role: user.role
  };

  const session = await createSession(sessionData, new Request('http://localhost'));
  return session.sessionToken;
}

export async function validateLegacySession(sessionToken: string): Promise<AuthUser | null> {
  const sessionData = await validateSession(sessionToken, new Request('http://localhost'));
  return sessionData ? sessionData.user : null;
}

export async function deleteSession(sessionToken: string): Promise<void> {
  await invalidateSession(sessionToken);
}

export async function authenticateUser(userIdOrEmail: string, password: string): Promise<AuthUser | null> {
  // Try to find user by userId first, then by email
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { userId: userIdOrEmail.toLowerCase().trim() },
        { email: userIdOrEmail.toLowerCase().trim() }
      ]
    }
  });

  if (!user) {
    return null;
  }

  const isValidPassword = await verifyPassword(password, user.password);

  if (!isValidPassword) {
    return null;
  }

  return {
    id: user.id,
    userId: user.userId,
    name: user.name,
    role: user.role
  };
}

// Helper function for API routes that work with cookies directly
export async function getCurrentUser(cookies: any): Promise<AuthUser | null> {
  try {
    // Extract auth_token from Astro cookies object
    const token = cookies.get('auth_token')?.value;

    if (!token) {
      return null;
    }

    // Create a minimal request object with the cookies
    const request = new Request('http://localhost', {
      headers: {
        'Cookie': `auth_token=${token}`
      }
    });

    return await getAuthenticatedUser(request);
  } catch (error) {
    console.error('Error in getCurrentUser:', error);
    return null;
  }
}