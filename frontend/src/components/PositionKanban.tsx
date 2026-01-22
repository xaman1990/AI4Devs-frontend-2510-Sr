import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Spinner, Alert } from 'react-bootstrap';
import { ArrowLeft } from 'react-bootstrap-icons';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
    useDroppable,
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    getInterviewFlow,
    getCandidatesByPosition,
    updateCandidateStage,
    InterviewStep,
    Candidate,
} from '../services/positionService';

interface CandidateCardProps {
    candidate: Candidate;
}

const CandidateCard: React.FC<CandidateCardProps> = ({ candidate }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: candidate.applicationId.toString() });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    const renderScoreCircles = (score: number) => {
        const circles = [];
        const roundedScore = Math.round(score);
        for (let i = 0; i < Math.min(roundedScore, 5); i++) {
            circles.push(
                <span
                    key={i}
                    style={{
                        display: 'inline-block',
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: '#28a745',
                        marginRight: '4px',
                    }}
                />
            );
        }
        return circles;
    };

    return (
        <Card
            ref={setNodeRef}
            style={style}
            className="mb-2 shadow-sm"
            {...attributes}
            {...listeners}
        >
            <Card.Body>
                <Card.Title className="h6 mb-2">{candidate.fullName}</Card.Title>
                <div className="d-flex align-items-center">
                    {renderScoreCircles(candidate.averageScore)}
                </div>
            </Card.Body>
        </Card>
    );
};

interface ColumnProps {
    step: InterviewStep;
    candidates: Candidate[];
}

const Column: React.FC<ColumnProps> = ({ step, candidates }) => {
    const candidateIds = candidates.map((c) => c.applicationId.toString());
    const { setNodeRef, isOver } = useDroppable({
        id: step.id.toString(),
    });

    return (
        <Col xs={12} md={6} lg={3} className="mb-4">
            <Card
                ref={setNodeRef}
                className="h-100 shadow-sm"
                style={{
                    backgroundColor: isOver ? '#e7f3ff' : undefined,
                    transition: 'background-color 0.2s',
                }}
            >
                <Card.Header className="bg-light">
                    <Card.Title className="h6 mb-0">{step.name}</Card.Title>
                </Card.Header>
                <Card.Body>
                    <SortableContext
                        items={candidateIds}
                        strategy={verticalListSortingStrategy}
                    >
                        {candidates.length === 0 ? (
                            <p className="text-muted text-center">Sin candidatos</p>
                        ) : (
                            candidates.map((candidate) => (
                                <CandidateCard key={candidate.applicationId} candidate={candidate} />
                            ))
                        )}
                    </SortableContext>
                </Card.Body>
            </Card>
        </Col>
    );
};

const PositionKanban: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [positionName, setPositionName] = useState<string>('');
    const [interviewSteps, setInterviewSteps] = useState<InterviewStep[]>([]);
    const [candidates, setCandidates] = useState<Candidate[]>([]);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    useEffect(() => {
        const loadData = async () => {
            if (!id) {
                setError('ID de posición no válido');
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                setError(null);

                const positionId = parseInt(id, 10);
                const [flowData, candidatesData] = await Promise.all([
                    getInterviewFlow(positionId),
                    getCandidatesByPosition(positionId),
                ]);

                setPositionName(flowData.positionName);
                const sortedSteps = [...flowData.interviewFlow.interviewSteps].sort(
                    (a, b) => a.orderIndex - b.orderIndex
                );
                setInterviewSteps(sortedSteps);
                setCandidates(candidatesData);
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : 'Error al cargar los datos de la posición'
                );
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [id]);

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;

        if (!over) {
            return;
        }

        const draggedCandidateId = active.id.toString();
        const newStepId = over.id.toString();

        const draggedCandidate = candidates.find(
            (c) => c.applicationId.toString() === draggedCandidateId
        );

        if (!draggedCandidate) {
            return;
        }

        const newStep = interviewSteps.find((step) => step.id.toString() === newStepId);
        if (!newStep) {
            return;
        }

        if (draggedCandidate.currentInterviewStep === newStep.name) {
            return;
        }

        const oldCandidates = [...candidates];
        const updatedCandidates = candidates.map((candidate) => {
            if (candidate.applicationId === draggedCandidate.applicationId) {
                return {
                    ...candidate,
                    currentInterviewStep: newStep.name,
                };
            }
            return candidate;
        });

        setCandidates(updatedCandidates);

        try {
            await updateCandidateStage(
                draggedCandidate.id,
                draggedCandidate.applicationId,
                newStep.id
            );
            setError(null);
        } catch (err) {
            setCandidates(oldCandidates);
            setError(
                err instanceof Error
                    ? err.message
                    : 'Error al actualizar la etapa del candidato'
            );
            setTimeout(() => setError(null), 5000);
        }
    };

    const getCandidatesForStep = (stepName: string): Candidate[] => {
        return candidates.filter((candidate) => candidate.currentInterviewStep === stepName);
    };

    if (loading) {
        return (
            <Container className="mt-5 text-center">
                <Spinner animation="border" role="status">
                    <span className="visually-hidden">Cargando...</span>
                </Spinner>
            </Container>
        );
    }

    if (error) {
        return (
            <Container className="mt-5">
                <Alert variant="danger">{error}</Alert>
                <button
                    className="btn btn-secondary mt-3"
                    onClick={() => navigate('/positions')}
                >
                    Volver a Posiciones
                </button>
            </Container>
        );
    }

    return (
        <Container className="mt-4">
            <div className="d-flex align-items-center mb-4">
                <ArrowLeft
                    size={24}
                    className="me-3"
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate('/positions')}
                />
                <h2 className="mb-0">{positionName}</h2>
            </div>

            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
            >
                <Row>
                    {interviewSteps.map((step) => (
                        <Column
                            key={step.id}
                            step={step}
                            candidates={getCandidatesForStep(step.name)}
                        />
                    ))}
                </Row>
            </DndContext>
        </Container>
    );
};

export default PositionKanban;
