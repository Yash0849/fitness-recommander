import { apiRequest } from './apiClient';

const notifyProfileListeners = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('profile-updated'));
  }
};

export interface AuthResponse {
  token: string;
  user?: {
    id: string;
    username?: string;
    email: string;
  };
  message?: string;
}

// Authentication API
export const authAPI = {
  register: async (data: { username: string; email: string; password: string }) => {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  login: async (data: { email: string; password: string }) => {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// Workout API
export const workoutAPI = {
  create: async (data: { workoutType: string; duration: number; caloriesBurned: number; date?: string }) => {
    return apiRequest('/workouts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAll: async () => {
    return apiRequest('/workouts');
  },

  getById: async (workoutId: string) => {
    return apiRequest(`/workouts/single/${workoutId}`);
  },

  update: async (workoutId: string, data: any) => {
    return apiRequest(`/workouts/${workoutId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (workoutId: string) => {
    return apiRequest(`/workouts/${workoutId}`, {
      method: 'DELETE',
    });
  },
};

// Goal API
export const goalAPI = {
  create: async (data: { targetCalories?: number; targetSteps?: number; targetMinutes?: number }) => {
    return apiRequest('/goals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAll: async () => {
    return apiRequest('/goals');
  },

  update: async (goalId: string, data: any) => {
    return apiRequest(`/goals/${goalId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (goalId: string) => {
    return apiRequest(`/goals/${goalId}`, {
      method: 'DELETE',
    });
  },
};

// Diet Log API
export const dietLogAPI = {
  create: async (data: { date?: string; mealType?: string; meals: any[]; totalCalories?: number }) => {
    return apiRequest('/dietlogs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAll: async () => {
    return apiRequest('/dietlogs');
  },

  update: async (id: string, data: any) => {
    return apiRequest(`/dietlogs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/dietlogs/${id}`, {
      method: 'DELETE',
    });
  },
};

// Progress Log API
export const progressLogAPI = {
  create: async (data: { date?: string; weight?: number; bodyFat?: number; notes?: string }) => {
    return apiRequest('/progresslogs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAll: async () => {
    return apiRequest('/progresslogs');
  },

  update: async (id: string, data: any) => {
    return apiRequest(`/progresslogs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/progresslogs/${id}`, {
      method: 'DELETE',
    });
  },
};

// Todo API
export const todoAPI = {
  create: async (data: { text: string }) => {
    return apiRequest('/todos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getAll: async () => {
    return apiRequest('/todos');
  },

  update: async (id: string, data: any) => {
    return apiRequest(`/todos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/todos/${id}`, {
      method: 'DELETE',
    });
  },
};

// User Profile API (using localStorage for now since backend doesn't have profile endpoints)
export const profileAPI = {
  get: (userId: string) => {
    const profiles = JSON.parse(localStorage.getItem('fitness_tracker_user_profiles') || '[]');
    return profiles.find((p: any) => p.id === userId)?.profile;
  },

  save: (userId: string, profile: any, email?: string) => {
    const profiles = JSON.parse(localStorage.getItem('fitness_tracker_user_profiles') || '[]');
    const index = profiles.findIndex((p: any) => p.id === userId);
    
    if (index >= 0) {
      profiles[index].profile = profile;
      if (email) {
        profiles[index].email = email;
      }
    } else {
      profiles.push({ id: userId, email: email || '', profile });
    }
    
    localStorage.setItem('fitness_tracker_user_profiles', JSON.stringify(profiles));
    notifyProfileListeners();
  },

  // Ensure user exists in profiles (for login/registration)
  ensureUser: (userId: string, email: string) => {
    const profiles = JSON.parse(localStorage.getItem('fitness_tracker_user_profiles') || '[]');
    const index = profiles.findIndex((p: any) => p.id === userId);
    
    if (index < 0) {
      // User doesn't exist, create entry
      profiles.push({ 
        id: userId, 
        email: email, 
        profile: {
          username: email.split('@')[0],
          fullName: email.split('@')[0]
        }
      });
      localStorage.setItem('fitness_tracker_user_profiles', JSON.stringify(profiles));
      notifyProfileListeners();
    } else if (!profiles[index].email) {
      // User exists but email is missing, update it
      profiles[index].email = email;
      localStorage.setItem('fitness_tracker_user_profiles', JSON.stringify(profiles));
      notifyProfileListeners();
    }
  },
};

// Health Metrics API (using localStorage for now)
export const healthMetricsAPI = {
  get: (userId: string) => {
    const metrics = JSON.parse(localStorage.getItem('fitness_tracker_health_metrics') || '[]');
    return metrics.filter((m: any) => m.userId === userId);
  },

  save: (metrics: any) => {
    const allMetrics = JSON.parse(localStorage.getItem('fitness_tracker_health_metrics') || '[]');
    const index = allMetrics.findIndex((m: any) => m.id === metrics.id);
    
    if (index >= 0) {
      allMetrics[index] = metrics;
    } else {
      allMetrics.push(metrics);
    }
    
    localStorage.setItem('fitness_tracker_health_metrics', JSON.stringify(allMetrics));
  },
};

// Chat API (using localStorage for now)
export const chatAPI = {
  getMessages: (userId: string) => {
    const messages = JSON.parse(localStorage.getItem('fitness_tracker_chat_messages') || '[]');
    return messages.filter((msg: any) => msg.senderId === userId || msg.receiverId === userId);
  },

  saveMessage: (message: any) => {
    const messages = JSON.parse(localStorage.getItem('fitness_tracker_chat_messages') || '[]');
    messages.push(message);
    localStorage.setItem('fitness_tracker_chat_messages', JSON.stringify(messages));
  },

  getAllUsers: () => {
    return JSON.parse(localStorage.getItem('fitness_tracker_user_profiles') || '[]');
  },
};

// Food Nutrition API using Local Database and authenticated backend nutrition proxy
import { searchLocalFoodDatabase } from './foodDatabase';

export interface FoodNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

interface NutritionSearchResponse {
  success: boolean;
  nutrition: FoodNutrition | null;
  source?: string | null;
}

export const foodAPI = {
  // Get nutrition data for a food item
  // First checks local database (Indian foods, snacks, fruits, common foods)
  // Then calls the backend proxy (/api/vision/nutrition-search) if not found locally
  // Note: This function only returns nutrition data, it preserves the user's food name
  searchFood: async (foodName: string): Promise<FoodNutrition | null> => {
    const query = foodName.trim();
    if (!query) {
      return null;
    }

    // First, try local database (fast and reliable for Indian foods)
    const localFood = searchLocalFoodDatabase(query);
    if (localFood) {
      return {
        calories: localFood.calories,
        protein: localFood.protein,
        carbs: localFood.carbs,
        fats: localFood.fats,
      };
    }

    try {
      const response = await apiRequest<NutritionSearchResponse>(
        `/vision/nutrition-search?q=${encodeURIComponent(query)}`,
        { fallbackErrorMessage: 'Failed to fetch nutrition data' }
      );
      return response.nutrition ?? null;
    } catch (error) {
      console.error('Error fetching food nutrition:', error);
      return null;
    }
  },
};
