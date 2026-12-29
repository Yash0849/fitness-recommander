import { apiRequest } from '../lib/apiClient';

export type WorkoutIntensity = 'low' | 'moderate' | 'high';
export type SleepQuality = 'poor' | 'average' | 'good';

export interface WorkoutPlanExercise {
  name: string;
  sets: number;
  reps: number;
  duration: number;
  notes: string;
  substitutedFrom?: string;
}

export interface WorkoutPlanDay {
  workoutType: string;
  exercises: WorkoutPlanExercise[];
  duration: number;
  intensity: WorkoutIntensity;
  focus: string;
  recoveryNotes: string;
  warnings: string[];
}

export interface WorkoutPlanRecord {
  _id: string;
  userId: string;
  goal: string;
  bmi: number;
  age: number;
  sleepQuality: SleepQuality;
  injuryHistory: string[];
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
  weeklyPlan: Record<string, WorkoutPlanDay>;
  recommendations: string[];
  warnings: string[];
  createdAt: string;
  updatedAt: string;
}

export const aiWorkoutPlanService = {
  generate: async (sleepHours?: number) => {
    return apiRequest<{ success: boolean; workoutPlan: WorkoutPlanRecord; message: string }>('/workouts/generate', {
      method: 'POST',
      body: JSON.stringify(sleepHours !== undefined ? { sleepHours } : {}),
    });
  },

  getByUserId: async (userId: string) => {
    return apiRequest<{ success: boolean; workoutPlans: WorkoutPlanRecord[] }>(`/workouts/plans/${userId}`);
  },

  update: async (id: string, payload: Partial<WorkoutPlanRecord>) => {
    return apiRequest<{ success: boolean; workoutPlan: WorkoutPlanRecord; message: string }>(`/workouts/plans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove: async (id: string) => {
    return apiRequest<{ success: boolean; message: string }>(`/workouts/plans/${id}`, {
      method: 'DELETE',
    });
  },
};
