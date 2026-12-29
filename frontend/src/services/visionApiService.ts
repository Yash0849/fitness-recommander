import { apiRequest } from '../lib/apiClient';

export interface DetectedNutritionItem {
  foodName: string;
  confidence: number;
  servingEstimate: string;
  estimationSource?: string;
  notes?: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface FoodDetectionResponse {
  success: boolean;
  recognitionId: string;
  nutritionAnalysisId: string;
  detectedItems: DetectedNutritionItem[];
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  };
  autoAddedToDiet: boolean;
  dietLogId: string;
  predictions?: { label: string; confidence: number }[];
}

export const visionApiService = {
  detectFood: async (payload: {
    imageData: string;
    fileName?: string;
    mealType: string;
    source: 'upload' | 'camera';
    predictions: { label: string; confidence: number }[];
  }) => {
    return apiRequest<FoodDetectionResponse>('/vision/food-detect', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackErrorMessage: 'Vision request failed',
    });
  },

  getNutritionResult: async (id: string) => {
    return apiRequest<{ success: boolean; analysis: unknown }>(`/vision/nutrition/${id}`, {
      fallbackErrorMessage: 'Vision request failed',
    });
  },
};
