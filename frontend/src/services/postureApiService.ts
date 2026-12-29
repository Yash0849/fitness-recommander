import { apiRequest } from '../lib/apiClient';

export interface PoseLandmarkPoint {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface FeedbackMessage {
  message: string;
  severity: 'success' | 'info' | 'warning' | 'error';
  postureScore?: number;
  repCount?: number;
  angles?: Record<string, number>;
}

export interface PostureAnalysisResponse {
  success: boolean;
  analysis: {
    angles: Record<string, number>;
    postureScore: number;
    feedback: FeedbackMessage[];
    repDelta: number;
    phase: string;
  };
}

export const postureApiService = {
  analyze: async (payload: { exercise: string; landmarks: PoseLandmarkPoint[]; previousState: { phase: string } }) => {
    return apiRequest<PostureAnalysisResponse>('/posture/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackErrorMessage: 'Posture request failed',
    });
  },

  saveSession: async (payload: {
    exercise: string;
    reps: number;
    averageScore: number;
    durationSeconds: number;
    startedAt: string;
    endedAt: string;
    framesAnalyzed: number;
    feedback: FeedbackMessage[];
  }) => {
    return apiRequest<{ success: boolean; sessionId: string }>('/posture/session', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackErrorMessage: 'Posture request failed',
    });
  },

  getHistory: async (userId: string) => {
    return apiRequest<{ success: boolean; sessions: any[] }>(`/posture/history/${userId}`, {
      fallbackErrorMessage: 'Posture request failed',
    });
  },
};
