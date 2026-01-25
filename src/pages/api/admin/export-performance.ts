import type { APIRoute } from 'astro';
import prisma from '../../../db/config';
import { getAuthenticatedUser } from '../../../lib/auth';

export const GET: APIRoute = async ({ request }) => {
    try {
        const user = await getAuthenticatedUser(request);
        if (!user || user.role !== 'admin') {
            return new Response('Unauthorized', { status: 401 });
        }

        // Get all distinct categories to build dynamic headers
        const categories = await prisma.challenge.findMany({
            select: { category: true },
            distinct: ['category']
        }).then(res => res.map(c => c.category).filter(Boolean).sort());

        const students = await prisma.user.findMany({
            where: { role: 'student' },
            include: {
                submissions: {
                    include: {
                        challenge: true
                    }
                }
            },
            orderBy: {
                name: 'asc'
            }
        });

        const headers = [
            'Roll No.',
            'Name',
            'Admission No',
            'Branch',
            'Section',
            'Email',
            'Faculty',
            'Subject Name',
            'Subject Code',
            'No. of Questions Completed',
            'Avg Time (sec)',
            'Points Earned',
            ...categories
        ];

        const rows = students.map(student => {
            // Filter for correct submissions
            const correctSubmissions = student.submissions.filter(s => s.isCorrect);

            // Calculate unique completed questions
            const uniqueSolvedChallengeIds = new Set(correctSubmissions.map(s => s.challengeId));
            const completedCount = uniqueSolvedChallengeIds.size;

            // Calculate average time for correct submissions
            // We use all correct submissions to calculate the average speed
            const totalTime = correctSubmissions.reduce((acc, curr) => acc + curr.timeTaken, 0);
            const avgTime = correctSubmissions.length > 0 ? Math.round(totalTime / correctSubmissions.length) : 0;

            // Calculate total points earned
            const totalPoints = correctSubmissions.reduce((acc, curr) => acc + curr.pointsEarned, 0);

            // Calculate attempts per category (unique challenges attempted)
            const categoryStats = categories.map(cat => {
                const attemptedInCat = new Set(
                    student.submissions
                        .filter(s => s.challenge && s.challenge.category === cat)
                        .map(s => s.challengeId)
                );
                return attemptedInCat.size;
            });

            return [
                student.userId,
                student.name,
                student.admissionNo || '',
                student.branch || '',
                student.section || '',
                student.email || '',
                student.faculty || '',
                student.subject || '',
                student.subjectCode || '',
                completedCount,
                avgTime,
                totalPoints,
                ...categoryStats
            ];
        });

        const csvContent = [
            headers.join(','),
            ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        return new Response(csvContent, {
            headers: {
                'Content-Type': 'text/csv',
                'Content-Disposition': 'attachment; filename="performance_report.csv"'
            }
        });
    } catch (error) {
        console.error('Export performance error:', error);
        return new Response('Internal Server Error', { status: 500 });
    }
};
