import type { APIRoute } from 'astro';
import prisma from '../../db/config';
import { getCurrentUser } from '../../lib/auth';

export const GET: APIRoute = async ({ cookies }) => {
  try {
    const currentUser = await getCurrentUser(cookies);
    
    if (!currentUser) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Get user with submissions
    const user = await prisma.user.findUnique({
      where: { id: currentUser.id },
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
        batch: true,
        submissions: {
          where: { isCorrect: true },
          select: {
            id: true,
            pointsEarned: true,
            timeTaken: true,
            submittedAt: true,
            challenge: {
              select: {
                id: true,
                title: true,
                difficulty: true,
                points: true
              }
            }
          },
          orderBy: { submittedAt: 'desc' }
        }
      }
    });
    
    if (!user) {
      return new Response(JSON.stringify({ error: 'User not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Calculate statistics
    const totalPoints = user.submissions.reduce((sum, sub) => sum + sub.pointsEarned, 0);
    const challengesSolved = user.submissions.length;
    const avgTime = challengesSolved > 0
      ? Math.round(user.submissions.reduce((sum, sub) => sum + sub.timeTaken, 0) / challengesSolved)
      : 0;
    
    // Get rank
    const allUsers = await prisma.user.findMany({
      where: { role: 'student' },
      select: {
        id: true,
        submissions: {
          where: { isCorrect: true },
          select: {
            pointsEarned: true,
            timeTaken: true
          }
        }
      }
    });
    
    const usersWithPoints = allUsers
      .map(u => ({
        id: u.id,
        totalPoints: u.submissions.reduce((sum, sub) => sum + sub.pointsEarned, 0),
        challengesSolved: u.submissions.length,
        avgTime: u.submissions.length > 0
          ? Math.round(u.submissions.reduce((sum, sub) => sum + sub.timeTaken, 0) / u.submissions.length)
          : 0
      }))
      .filter(u => u.challengesSolved > 0)
      .sort((a, b) => {
        if (b.totalPoints !== a.totalPoints) {
          return b.totalPoints - a.totalPoints;
        }
        return a.avgTime - b.avgTime;
      });
    
    const rank = usersWithPoints.findIndex(u => u.id === user.id) + 1;
    
    const profile = {
      userId: user.userId,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
      admissionNo: user.admissionNo,
      branch: user.branch,
      section: user.section,
      year: user.year,
      faculty: user.faculty,
      subject: user.subject,
      subjectCode: user.subjectCode,
      email: user.email,
      batch: user.batch,
      stats: {
        totalPoints,
        challengesSolved,
        avgTime,
        rank: rank > 0 ? rank : null,
        totalUsers: usersWithPoints.length
      },
      recentSubmissions: user.submissions.slice(0, 10)
    };
    
    return new Response(JSON.stringify(profile), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error fetching profile:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
