import type { APIRoute } from 'astro';
import prisma from '../../../db/config';
import { getAuthenticatedUser } from '../../../lib/auth';

// GET all users (admin only)
export const GET: APIRoute = async ({ request }) => {
  try {
    const currentUser = await getAuthenticatedUser(request);
    
    if (!currentUser || currentUser.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const users = await prisma.user.findMany({
      select: {
        id: true,
        userId: true,
        name: true,
        role: true,
        createdAt: true,
        admissionNo: true,
        branch: true,
        section: true,
        year: true,
        faculty: true,
        subject: true,
        subjectCode: true,
        email: true,
        batch: true
      },
      orderBy: { createdAt: 'desc' }
    });
    
    return new Response(JSON.stringify(users), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error fetching users:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// POST create new user (admin only)
export const POST: APIRoute = async ({ request }) => {
  try {
    const currentUser = await getAuthenticatedUser(request);
    
    if (!currentUser || currentUser.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const { userId, name, password, role, admissionNo, branch, section, year, faculty, subject, subjectCode, email, batch } = await request.json();
    
    if (!userId || !name || !password) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { userId }
    });
    
    if (existingUser) {
      return new Response(JSON.stringify({ error: 'User ID already exists' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const bcrypt = await import('bcryptjs');
    const hashedPassword = await bcrypt.default.hash(password, 10);
    
    const newUser = await prisma.user.create({
      data: {
        userId,
        name,
        password: hashedPassword,
        role: role || 'student',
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
    
    return new Response(JSON.stringify(newUser), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error creating user:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// PUT update user (admin only)
export const PUT: APIRoute = async ({ request }) => {
  try {
    const currentUser = await getAuthenticatedUser(request);
    
    if (!currentUser || currentUser.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const url = new URL(request.url);
    const userId = url.searchParams.get('id');
    
    if (!userId) {
      return new Response(JSON.stringify({ error: 'User ID required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const { name, password, role, admissionNo, branch, section, year, faculty, subject, subjectCode, email, batch } = await request.json();
    
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: parseInt(userId) }
    });
    
    if (!existingUser) {
      return new Response(JSON.stringify({ error: 'User not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Prevent updating your own role to prevent lockout
    if (existingUser.id === currentUser.id && role && role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Cannot change your own admin role' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const updateData: any = {};
    if (name) updateData.name = name;
    if (password) {
      const bcrypt = await import('bcryptjs');
      updateData.password = await bcrypt.default.hash(password, 10);
    }
    if (role) updateData.role = role;
    if (admissionNo !== undefined) updateData.admissionNo = admissionNo?.trim() || null;
    if (branch !== undefined) updateData.branch = branch?.trim() || null;
    if (section !== undefined) updateData.section = section?.trim() || null;
    if (year !== undefined) updateData.year = year ? parseInt(year) : null;
    if (faculty !== undefined) updateData.faculty = faculty?.trim() || null;
    if (subject !== undefined) updateData.subject = subject?.trim() || null;
    if (subjectCode !== undefined) updateData.subjectCode = subjectCode?.trim() || null;
    if (email !== undefined) updateData.email = email?.trim() || null;
    if (batch !== undefined) updateData.batch = batch?.trim() || null;
    
    const updatedUser = await prisma.user.update({
      where: { id: parseInt(userId) },
      data: updateData,
      select: {
        id: true,
        userId: true,
        name: true,
        role: true,
        createdAt: true
      }
    });
    
    return new Response(JSON.stringify(updatedUser), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error updating user:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// DELETE user (admin only)
export const DELETE: APIRoute = async ({ request }) => {
  try {
    const currentUser = await getAuthenticatedUser(request);
    
    if (!currentUser || currentUser.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const url = new URL(request.url);
    const userId = url.searchParams.get('id');
    
    if (!userId) {
      return new Response(JSON.stringify({ error: 'User ID required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Prevent deleting your own account
    if (parseInt(userId) === currentUser.id) {
      return new Response(JSON.stringify({ error: 'Cannot delete your own account' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: parseInt(userId) }
    });
    
    if (!existingUser) {
      return new Response(JSON.stringify({ error: 'User not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Delete user (cascade will handle related records)
    await prisma.user.delete({
      where: { id: parseInt(userId) }
    });
    
    return new Response(JSON.stringify({ message: 'User deleted successfully' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error deleting user:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
