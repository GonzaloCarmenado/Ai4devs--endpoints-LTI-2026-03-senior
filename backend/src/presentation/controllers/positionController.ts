import { Request, Response } from 'express';
import { getCandidatesByPositionId, updateApplicationStage } from '../../application/services/positionService';

export const getCandidatesByPosition = async (req: Request, res: Response) => {
    try {
        const positionId = parseInt(req.params.id);
        if (isNaN(positionId)) {
            return res.status(400).json({ error: 'Invalid position ID format' });
        }

        const candidates = await getCandidatesByPositionId(positionId);
        res.json(candidates);
    } catch (error: unknown) {
        if (error instanceof Error && error.message === 'Position not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
};

export const updateCandidateStage = async (req: Request, res: Response) => {
    try {
        const candidateId = parseInt(req.params.id);
        if (isNaN(candidateId)) {
            return res.status(400).json({ error: 'Invalid candidate ID format' });
        }

        const { applicationId, currentInterviewStep } = req.body;

        if (
            !Number.isInteger(applicationId) || applicationId <= 0 ||
            !Number.isInteger(currentInterviewStep) || currentInterviewStep <= 0
        ) {
            return res.status(400).json({ error: 'applicationId and currentInterviewStep must be positive integers' });
        }

        const updated = await updateApplicationStage(candidateId, applicationId, currentInterviewStep);
        res.json({ message: 'Stage updated successfully', data: updated });
    } catch (error: unknown) {
        if (error instanceof Error) {
            const clientErrors = [
                'Application not found for this candidate',
                'Interview step does not belong to this position\'s flow',
            ];
            if (clientErrors.includes(error.message)) {
                return res.status(400).json({ error: error.message });
            }
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
};
