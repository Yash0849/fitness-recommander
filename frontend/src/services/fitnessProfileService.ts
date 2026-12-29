import { apiRequest } from '../lib/apiClient';

export interface FitnessProfile {
  _id?: string;
  fullName: string;
  username: string;
  profilePhoto?: string;
  age: number;
  gender: 'male' | 'female' | 'non-binary' | 'prefer-not-to-say';
  height: number;
  weight: number;
  bmi: number;
  fitnessGoal: 'weight-loss' | 'muscle-gain' | 'maintenance' | 'endurance' | 'general-fitness';
  sleepHours: number;
  injuryHistory: string[];
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
  createdAt?: string;
  updatedAt?: string;
}

export type FitnessProfilePayload = Omit<FitnessProfile, '_id' | 'bmi' | 'createdAt' | 'updatedAt'>;

export const fitnessProfileService = {
  getMyProfile: async () => {
    const response = await apiRequest<{ success: boolean; profile: FitnessProfile | null }>('/profiles/me');
    return response.profile;
  },

  saveMyProfile: async (payload: FitnessProfilePayload) => {
    const response = await apiRequest<{ success: boolean; message: string; profile: FitnessProfile }>('/profiles/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    return response.profile;
  },
};
