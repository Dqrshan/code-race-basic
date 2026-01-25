import type { APIRoute } from 'astro';
import jwt from 'jsonwebtoken';
import { validateSession, getClientIP } from '../../../lib/auth';

// @ts-ignore - process not defined in TS
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
const JWT_EXPIRES_IN = '15m';
const REFRESH_TOKEN_EXPIRES_IN = '7d';

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const refreshToken = cookies.get('refreshToken')?.value;
    
    if (!refreshToken) {
      return new Response(JSON.stringify({ 
        error: 'No refresh token provided',
        code: 'NO_REFRESH_TOKEN'
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, JWT_SECRET, {
        issuer: 'code-challenge-platform',
        audience: 'web-client'
      }) as any;
      
      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }
      
      const sessionData = await validateSession(refreshToken, request);
      if (!sessionData) {
        return new Response(JSON.stringify({ 
          error: 'Session not found or expired',
          code: 'INVALID_SESSION'
        }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      
      // Generate new access token
      const accessToken = jwt.sign(
        { 
          userId: sessionData.user.userId, 
          sessionId: 1, // This would come from the session data
          type: 'access' 
        },
        JWT_SECRET,
        { 
          expiresIn: JWT_EXPIRES_IN,
          issuer: 'code-challenge-platform',
          audience: 'web-client'
        }
      );
      
      return new Response(JSON.stringify({ 
        success: true,
        message: 'Token refreshed successfully',
        tokens: {
          accessToken,
          expiresIn: 900 // 15 minutes in seconds
        }
      }), {
        status: 200,
        headers: { 
          'Content-Type': 'application/json',
          'X-Access-Token-Expires': '900'
        }
      });
      
    } catch (tokenError) {
      console.error('Token verification error:', tokenError);
      return new Response(JSON.stringify({ 
        error: 'Invalid or expired refresh token',
        code: 'INVALID_TOKEN'
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
  } catch (error) {
    console.error('Token refresh error:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      code: 'SERVER_ERROR'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};