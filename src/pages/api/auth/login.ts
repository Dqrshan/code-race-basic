import type { APIRoute } from 'astro';
import { authenticateUser } from '../../../lib/auth';
import jwt from 'jsonwebtoken';

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const { userId, password } = await request.json();

    if (!userId || !password) {
      return new Response(JSON.stringify({
        error: 'Missing credentials',
        code: 'MISSING_CREDENTIALS'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const user = await authenticateUser(userId, password);

    if (!user) {
      return new Response(JSON.stringify({
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Check if user already has an active session
    const prisma = (await import('../../../db/config')).default;
    const existingSession = await prisma.session.findFirst({
      where: {
        userId: user.id,
        isActive: true,
        expiresAt: {
          gt: new Date()
        }
      }
    });

    if (existingSession) {
      return new Response(JSON.stringify({
        error: 'User already logged in',
        code: 'ALREADY_LOGGED_IN',
        message: 'Maximum login limit reached.'
      }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Create new session (without invalidating others since we already checked)
    const { sessionToken } = await import('../../../lib/auth').then(m => m.createSession(
      {
        id: user.id,
        userId: user.userId,
        name: user.name,
        role: user.role
      },
      request
    ));

    // We still use JWT for the cookie to maintain compatibility with existing middleware
    // but now we ensure the user has an active session in the DB.
    // Ideally we would switch to just sessionToken, but that requires changing getAuthenticatedUser
    // to look up by sessionToken instead of JWT verify.
    // For now, let's keep using JWT but with the knowledge that getAuthenticatedUser checks DB.

    const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
    const token = jwt.sign({ userId: user.id, sessionToken }, JWT_SECRET, { expiresIn: '7d' });

    cookies.set('auth_token', token, {
      path: '/',
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 // 7 days
    });

    return new Response(JSON.stringify({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        userId: user.userId,
        name: user.name,
        role: user.role
      }
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Login error:', error);
    return new Response(JSON.stringify({
      error: 'Internal server error',
      code: 'SERVER_ERROR'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};