import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface CandidateForPosition {
    candidateId: number;
    applicationId: number;
    fullName: string;
    currentInterviewStep: string;
    averageScore: number | null;
}

export const getCandidatesByPositionId = async (positionId: number): Promise<CandidateForPosition[]> => {
    const position = await prisma.position.findUnique({
        where: { id: positionId },
    });

    if (!position) {
        throw new Error('Position not found');
    }

    const applications = await prisma.application.findMany({
        where: { positionId },
        include: {
            candidate: {
                select: { id: true, firstName: true, lastName: true },
            },
            interviewStep: {
                select: { name: true },
            },
            interviews: {
                select: { score: true },
            },
        },
    });

    return applications.map((app) => {
        const validScores = app.interviews
            .map((i) => i.score)
            .filter((s): s is number => s !== null);

        const averageScore =
            validScores.length > 0
                ? Math.round((validScores.reduce((sum, s) => sum + s, 0) / validScores.length) * 100) / 100
                : null;

        return {
            candidateId: app.candidateId,
            applicationId: app.id,
            fullName: `${app.candidate.firstName} ${app.candidate.lastName}`,
            currentInterviewStep: app.interviewStep.name,
            averageScore,
        };
    });
};

export const updateApplicationStage = async (
    candidateId: number,
    applicationId: number,
    newInterviewStepId: number
): Promise<object> => {
    const application = await prisma.application.findFirst({
        where: { id: applicationId, candidateId },
        include: { position: { select: { interviewFlowId: true } } },
    });

    if (!application) {
        throw new Error('Application not found for this candidate');
    }

    const validStep = await prisma.interviewStep.findFirst({
        where: {
            id: newInterviewStepId,
            interviewFlowId: application.position.interviewFlowId,
        },
    });

    if (!validStep) {
        throw new Error('Interview step does not belong to this position\'s flow');
    }

    const updated = await prisma.application.update({
        where: { id: applicationId },
        data: { currentInterviewStep: newInterviewStepId },
        include: {
            candidate: { select: { firstName: true, lastName: true } },
            interviewStep: { select: { name: true } },
        },
    });

    return updated;
};
