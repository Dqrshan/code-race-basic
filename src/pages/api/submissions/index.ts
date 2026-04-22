import type { APIRoute } from 'astro';
import prisma from '../../../db/config';
import { getAuthenticatedUser } from '../../../lib/auth';

// POST submit a solution
export const POST: APIRoute = async ({ request }) => {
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
    
    const { challengeId, submittedCode, timeTaken, isTimeout } = await request.json();
    
    if (!challengeId || !submittedCode || timeTaken === undefined) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Get the challenge
    const challenge = await prisma.challenge.findUnique({
      where: { id: parseInt(challengeId) }
    });
    
    if (!challenge) {
      return new Response(JSON.stringify({ error: 'Challenge not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Check if code is correct (normalize whitespace but preserve indentation for Python)
    const normalizeCode = (code: string, language: string) => {
      // Trim trailing whitespace per line
      code = code.replace(/[ \t]+$/gm, '');
      // Remove trailing newlines
      code = code.replace(/\n+$/, '');
      // For non-Python languages, also normalize internal whitespace
      if (language !== 'python') {
        code = code.replace(/\s+/g, ' ');
      }
    // Normalize case so "Int", "String", "Char", "Printf" etc.
    // are treated the same as "int", "string", "char", "printf"
    code = code.toLowerCase();
      return code;
    };
    const normalizedSubmitted = normalizeCode(submittedCode, challenge.language);
    const normalizedCorrect = normalizeCode(challenge.correctCode, challenge.language);
    const isCorrect = normalizedSubmitted === normalizedCorrect;
    
    // Competitive scoring system - time-based points with late submission penalty
    let pointsEarned = 0;
    if (isCorrect) {
      let multiplier;
      
      if (isTimeout) {
        // Late submission penalty: reduced points for correct answers after timeout
        multiplier = 0.5; // 50% of base points for late submissions
        console.log(`⏰ Late submission penalty applied: ${multiplier * 100}% of base points`);
      } else {
        // Time-based scoring: faster = more points, every second counts!
        const timeRatio = timeTaken / challenge.timeLimit;
        
        if (timeRatio <= 0.1) {
          // Lightning fast: 0-10% of time limit = 100% points (6s for 60s challenge)
          multiplier = 1.0;
        } else if (timeRatio <= 0.25) {
          // Very fast: 10-25% of time limit = 90% points (15s for 60s challenge)
          multiplier = 0.9;
        } else if (timeRatio <= 0.5) {
          // Fast: 25-50% of time limit = 75% points (30s for 60s challenge)
          multiplier = 0.75;
        } else if (timeRatio <= 0.75) {
          // Decent: 50-75% of time limit = 50% points (45s for 60s challenge)
          multiplier = 0.5;
        } else if (timeRatio <= 1.0) {
          // Slow: 75-100% of time limit = 25% points
          multiplier = 0.25;
        } else {
          // Very slow/over time: 0 points for auto-submits
          multiplier = 0;
        }
      }
      
      pointsEarned = Math.max(0, Math.round(challenge.points * multiplier));
    }
    
    // Check for duplicate submission of the exact same code for this challenge
    const duplicateSubmission = await prisma.submission.findFirst({
      where: {
        userId: currentUser.id,
        challengeId: parseInt(challengeId),
        submittedCode: submittedCode.trim() // Check for exact same code
      }
    });

    if (duplicateSubmission) {
      return new Response(JSON.stringify({ 
        success: false,
        message: 'You have already submitted this exact code for this challenge',
        isCorrect,
        pointsEarned: 0 // NO POINTS for resubmissions
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Check if user already has a CORRECT submission for this challenge
    const existingCorrectSubmission = await prisma.submission.findFirst({
      where: {
        userId: currentUser.id,
        challengeId: parseInt(challengeId),
        isCorrect: true
      }
    });

    // ANTI-CHEAT: Prevent multiple attempts on same challenge after correct submission
    if (existingCorrectSubmission) {
      return new Response(JSON.stringify({ 
        success: false,
        message: 'You have already completed this challenge successfully',
        isCorrect: false,
        pointsEarned: 0 // NO POINTS for completed challenges
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Check submission cooldown (prevent rapid resubmissions)
    const recentSubmission = await prisma.submission.findFirst({
      where: {
        userId: currentUser.id,
        challengeId: parseInt(challengeId)
      },
      orderBy: {
        submittedAt: 'desc'
      }
    });

    if (recentSubmission && (Date.now() - recentSubmission.submittedAt.getTime()) < 5000) { // 5 second cooldown
      return new Response(JSON.stringify({ 
        success: false,
        message: 'Please wait before submitting again (5 second cooldown)',
        isCorrect: false,
        pointsEarned: 0 // NO POINTS during cooldown
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    // Save the submission (either wrong answer or first correct attempt)
    const submission = await prisma.submission.create({
      data: {
        userId: currentUser.id,
        challengeId: parseInt(challengeId),
        submittedCode,
        isCorrect,
        timeTaken,
        pointsEarned: isCorrect ? pointsEarned : 0 // Only award points for correct answers
      }
    });
    
    // Calculate leaderboard position if correct
    let leaderboardPosition = 0;
    if (isCorrect) {
      const userPoints = await prisma.submission.groupBy({
        by: ['userId'],
        _sum: { pointsEarned: true }
      });
      const sortedUsers = userPoints.sort((a, b) => (b._sum.pointsEarned || 0) - (a._sum.pointsEarned || 0));
      leaderboardPosition = sortedUsers.findIndex(u => u.userId === currentUser.id) + 1;
    }
    
    return new Response(JSON.stringify({ 
      success: true,
      isCorrect,
      pointsEarned: isCorrect ? pointsEarned : 0, // Clear: 0 points for incorrect
      leaderboardPosition,
      isTimeout: isTimeout || false,
      message: isCorrect 
        ? (isTimeout 
          ? `⏰ Correct but late! You earned ${pointsEarned} points (late submission penalty). "${challenge.title}" completed!`
          : `🎉 Correct! You earned ${pointsEarned} points and completed "${challenge.title}"!`)
        : 'Incorrect. Try again!',
      submissionsCount: submission.id, // Help track attempts
      challengeCompleted: isCorrect // Flag to indicate challenge is finished
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
    
  } catch (error) {
    console.error('Error submitting solution:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
