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
    
    // Get leaderboard data
    const leaderboard = await prisma.user.findMany({
      where: { role: 'student' },
      select: {
        id: true,
        userId: true,
        name: true,
        submissions: {
          where: { isCorrect: true },
          select: {
            pointsEarned: true,
            timeTaken: true,
            submittedAt: true,
            challenge: {
              select: {
                title: true
              }
            }
          }
        }
      }
    });
    
    // Calculate stats for each user
    const leaderboardData = leaderboard.map(user => {
      const correctSubmissions = user.submissions;
      const totalPoints = correctSubmissions.reduce((sum, sub) => sum + sub.pointsEarned, 0);
      const challengesSolved = correctSubmissions.length;
      const avgTime = challengesSolved > 0 
        ? Math.round(correctSubmissions.reduce((sum, sub) => sum + sub.timeTaken, 0) / challengesSolved)
        : 0;
      
      // Find last active date (most recent submission)
      const lastActive = correctSubmissions.length > 0 
        ? new Date(Math.max(...correctSubmissions.map(sub => sub.submittedAt.getTime())))
        : null;
      
      return {
        userId: user.userId,
        name: user.name,
        totalPoints,
        challengesSolved,
        avgTime,
        lastActive,
        isCurrentUser: user.id === currentUser.id
      };
    })
    .filter(user => user.challengesSolved > 0) // Only show users who solved at least one challenge
    .sort((a, b) => {
      // Sort by total points (descending), then by avg time (ascending)
      if (b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      return a.avgTime - b.avgTime;
    })
    .map((user, index) => ({
      ...user,
      rank: index + 1
    }));
    
    return new Response(JSON.stringify(leaderboardData), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
