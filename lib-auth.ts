/**
 * Authentication utilities - lib/auth.ts
 * 
 * Session management using JWT stored in HTTP-only cookies
 * Used in all API routes to verify user is authenticated
 */

import { cookies } from 'next/headers';
import { jwtVerify, jwtSign } from 'jose';

// Use a strong secret in production (from environment variable)
const SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || 'your-secret-key-change-in-production'
);

export interface Session {
  userId: string;
  username: string;
  iat: number;
  exp: number;
}

/**
 * Get current session from HTTP-only cookie
 * Returns null if no valid session exists
 */
export async function getSession(): Promise<Session | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('session')?.value;

    if (!token) {
      return null;
    }

    const verified = await jwtVerify(token, SECRET);
    return verified.payload as Session;
  } catch (error) {
    // Invalid or expired token
    return null;
  }
}

/**
 * Create and set a session cookie
 * Typically called after WebAuthn verification
 */
export async function createSession(
  userId: string,
  username: string
): Promise<void> {
  const expiresIn = 7 * 24 * 60 * 60; // 7 days
  const now = Math.floor(Date.now() / 1000);

  const payload = {
    userId,
    username,
    iat: now,
    exp: now + expiresIn,
  };

  const token = await jwtSign(payload, SECRET);

  const cookieStore = await cookies();
  cookieStore.set('session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: expiresIn,
    path: '/',
  });
}

/**
 * Clear the session cookie
 * Typically called on logout
 */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('session');
}

/**
 * Middleware helper to require authentication
 * Returns user session or redirects to login
 * 
 * Usage in pages:
 * const session = await requireAuth();
 */
export async function requireAuth(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    throw new Error('Unauthorized');
  }
  return session;
}
