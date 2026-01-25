import type { APIRoute } from 'astro';
import prisma from '../../../db/config';

export const POST: APIRoute = async ({ request }) => {
  try {
    const { userId, name, password, admissionNo, branch, section, year, faculty, subject, subjectCode, email, batch } = await request.json();
    
    // Validation
    if (!userId || !name || !password) {
      return new Response(JSON.stringify({ 
        error: 'All fields are required',
        code: 'MISSING_FIELDS'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Validate user ID format
    if (!/^[a-zA-Z0-9_]+$/.test(userId)) {
      return new Response(JSON.stringify({ 
        error: 'User ID can only contain letters, numbers, and underscores',
        code: 'INVALID_USER_ID'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Validate password strength
    if (password.length < 8) {
      return new Response(JSON.stringify({ 
        error: 'Password must be at least 8 characters long',
        code: 'WEAK_PASSWORD'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      return new Response(JSON.stringify({ 
        error: 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
        code: 'WEAK_PASSWORD'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Validate name
    if (name.length < 2 || name.length > 50) {
      return new Response(JSON.stringify({ 
        error: 'Name must be between 2 and 50 characters',
        code: 'INVALID_NAME'
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { userId }
    });
    
    if (existingUser) {
      return new Response(JSON.stringify({ 
        error: 'User ID already exists',
        code: 'USER_EXISTS'
      }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Hash password with bcrypt
    const bcrypt = await import('bcryptjs');
    const hashedPassword = await bcrypt.default.hash(password, 12);
    
    // Create user
    const newUser = await prisma.user.create({
      data: {
        userId: userId.toLowerCase().trim(), // Normalize user ID
        name: name.trim(),
        password: hashedPassword,
        role: 'student', // Default role
        admissionNo: admissionNo?.trim() || null,
        branch: branch?.trim() || null,
        section: section?.trim() || null,
        year: year ? parseInt(year) : null,
        faculty: faculty?.trim() || null,
        subject: subject?.trim() || null,
        subjectCode: subjectCode?.trim() || null,
        email: email?.trim() || null,
        batch: batch?.trim() || null
      },
      select: {
        id: true,
        userId: true,
        name: true,
        role: true,
        createdAt: true
      }
    });
    
    return new Response(JSON.stringify({ 
      success: true,
      message: 'User registered successfully',
      user: {
        id: newUser.id,
        userId: newUser.userId,
        name: newUser.name,
        role: newUser.role
      }
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      code: 'SERVER_ERROR'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};