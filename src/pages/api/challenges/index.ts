import type { APIRoute } from 'astro';
import prisma from '../../../db/config';
import { getAuthenticatedUser, getCurrentUser } from '../../../lib/auth';

// GET all active challenges (excluding completed ones for students)
export const GET: APIRoute = async ({ request }) => {
  try {
    const currentUser = await getAuthenticatedUser(request);
    
    if (!currentUser) {
      return new Response(JSON.stringify({ 
        error: 'Unauthorized',
        code: 'AUTH_REQUIRED' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // For students, filter out attempted challenges and inactive challenges
    let whereCondition: any = {};
    
    if (currentUser.role === 'student') {
      // Students only see active challenges they haven't attempted
      whereCondition.isActive = true;
      
      const attemptedChallengeIds = await prisma.submission.findMany({
        where: {
          userId: currentUser.id
        },
        select: { challengeId: true }
      }).then(subs => subs.map(s => s.challengeId));
      
      if (attemptedChallengeIds.length > 0) {
        whereCondition.id = { notIn: attemptedChallengeIds };
      }
    }
    // Admins can see all challenges (both active and inactive)
    
    // Get challenges
    const challenges = await prisma.challenge.findMany({
      where: whereCondition,
      select: {
        id: true,
        title: true,
        description: true,
        language: true,
        codeSnippet: true,
        correctCode: true,
        difficulty: true,
        points: true,
        timeLimit: true,
        isActive: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' }
    });
    
    return new Response(JSON.stringify(challenges), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error fetching challenges:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// POST create new challenge (admin only)
export const POST: APIRoute = async ({ request }) => {
  try {
    const currentUser = await getAuthenticatedUser(request);
    
    if (!currentUser || currentUser.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const { title, description, language, codeSnippet, correctCode, difficulty, points, timeLimit } = await request.json();
    
    if (!title || !description || !language || !codeSnippet || !correctCode) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const newChallenge = await prisma.challenge.create({
      data: {
        title,
        description,
        language,
        codeSnippet,
        correctCode,
        difficulty: difficulty || 'medium',
        points: points || 100,
        timeLimit: timeLimit || 600,
        createdById: currentUser.id
      }
    });
    
    return new Response(JSON.stringify(newChallenge), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error creating challenge:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// PUT update challenge (admin only)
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
    const challengeId = url.searchParams.get('id');
    
    if (!challengeId) {
      return new Response(JSON.stringify({ error: 'Challenge ID required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const { title, description, language, codeSnippet, correctCode, difficulty, points, timeLimit, isActive } = await request.json();
    
    // Check if challenge exists
    const existingChallenge = await prisma.challenge.findUnique({
      where: { id: parseInt(challengeId) }
    });
    
    if (!existingChallenge) {
      return new Response(JSON.stringify({ error: 'Challenge not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (language !== undefined) updateData.language = language;
    if (codeSnippet !== undefined) updateData.codeSnippet = codeSnippet;
    if (correctCode !== undefined) updateData.correctCode = correctCode;
    if (difficulty !== undefined) updateData.difficulty = difficulty;
    if (points !== undefined) updateData.points = points;
    if (timeLimit !== undefined) updateData.timeLimit = timeLimit;
    if (isActive !== undefined) updateData.isActive = isActive;
    
    const updatedChallenge = await prisma.challenge.update({
      where: { id: parseInt(challengeId) },
      data: updateData,
      select: {
        id: true,
        title: true,
        description: true,
        language: true,
        difficulty: true,
        points: true,
        timeLimit: true,
        isActive: true,
        createdAt: true
      }
    });
    
    return new Response(JSON.stringify(updatedChallenge), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error updating challenge:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// DELETE challenge (admin only)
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
    const challengeId = url.searchParams.get('id');
    
    if (!challengeId) {
      return new Response(JSON.stringify({ error: 'Challenge ID required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Check if challenge exists
    const existingChallenge = await prisma.challenge.findUnique({
      where: { id: parseInt(challengeId) }
    });
    
    if (!existingChallenge) {
      return new Response(JSON.stringify({ error: 'Challenge not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Check if challenge has submissions
    const submissionCount = await prisma.submission.count({
      where: { challengeId: parseInt(challengeId) }
    });
    
    if (submissionCount > 0) {
      // If challenge has submissions, just deactivate it instead of deleting
      await prisma.challenge.update({
        where: { id: parseInt(challengeId) },
        data: { isActive: false }
      });
      
      return new Response(JSON.stringify({ 
        message: 'Challenge deactivated (has existing submissions)',
        deactivated: true 
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Delete challenge if no submissions exist
    await prisma.challenge.delete({
      where: { id: parseInt(challengeId) }
    });
    
    return new Response(JSON.stringify({ message: 'Challenge deleted successfully' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error deleting challenge:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
