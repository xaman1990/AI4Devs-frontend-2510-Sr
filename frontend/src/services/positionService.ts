const API_BASE_URL = 'http://localhost:3010';

export interface InterviewStep {
    id: number;
    interviewFlowId: number;
    interviewTypeId: number;
    name: string;
    orderIndex: number;
}

export interface InterviewFlow {
    id: number;
    description: string;
    interviewSteps: InterviewStep[];
}

export interface InterviewFlowResponse {
    positionName: string;
    interviewFlow: InterviewFlow;
}

export interface Candidate {
    fullName: string;
    currentInterviewStep: string;
    averageScore: number;
    id: number;
    applicationId: number;
}

export const getInterviewFlow = async (positionId: number): Promise<InterviewFlowResponse> => {
    try {
        const response = await fetch(`${API_BASE_URL}/positions/${positionId}/interviewFlow`);
        if (!response.ok) {
            throw new Error(`Error al obtener el flujo de entrevistas: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        throw new Error(`Error al obtener el flujo de entrevistas: ${error instanceof Error ? error.message : 'Error desconocido'}`);
    }
};

export const getCandidatesByPosition = async (positionId: number): Promise<Candidate[]> => {
    try {
        const response = await fetch(`${API_BASE_URL}/positions/${positionId}/candidates`);
        if (!response.ok) {
            throw new Error(`Error al obtener los candidatos: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        throw new Error(`Error al obtener los candidatos: ${error instanceof Error ? error.message : 'Error desconocido'}`);
    }
};

export const updateCandidateStage = async (
    candidateId: number,
    applicationId: number,
    interviewStepId: number
): Promise<any> => {
    try {
        const response = await fetch(`${API_BASE_URL}/candidates/${candidateId}/stage`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                applicationId: applicationId.toString(),
                currentInterviewStep: interviewStepId.toString(),
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `Error al actualizar la etapa: ${response.statusText}`);
        }

        const data = await response.json();
        return data;
    } catch (error) {
        throw new Error(`Error al actualizar la etapa del candidato: ${error instanceof Error ? error.message : 'Error desconocido'}`);
    }
};
