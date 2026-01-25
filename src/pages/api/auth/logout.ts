import type { APIRoute } from 'astro';
import { invalidateSession } from '../../../lib/auth';
import jwt from 'jsonwebtoken';

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    // Get the token before deleting it
    const token = cookies.get('auth_token')?.value;

    if (token) {
      try {
        // Verify and decode to get sessionToken
        const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
        const decoded = jwt.verify(token, JWT_SECRET) as any;

        if (decoded && decoded.sessionToken) {
          await invalidateSession(decoded.sessionToken);
        }
      } catch (e) {
        console.error('Error invalidating session during logout:', e);
      }
    }

    // Clear auth cookie
    cookies.delete('auth_token', { path: '/' });

    return new Response(JSON.stringify({
      success: true,
      message: 'Logged out successfully'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Logout error:', error);
    return new Response(JSON.stringify({
      error: 'Internal server error',
      code: 'SERVER_ERROR'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};