import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { dietLogAPI, foodAPI } from '../lib/api';
import { getAllFoodNames } from '../lib/foodDatabase';
import { Apple, Plus, PieChart, Coffee, Sun, Moon, Trash2, Loader2, Calendar } from 'lucide-react';
import Modal from '../components/Modal';
import { Link } from 'react-router-dom';

interface BackendMeal {
  name?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

interface BackendDietLog {
  _id: string;
  date?: string;
  mealType?: string;
  meals?: BackendMeal[];
  totalCalories?: number;
}

interface DietLogEntry {
  id: string;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  mealType: string;
  loggedAt: string;
}

const formatMealLabel = (mealType: string) =>
  mealType ? mealType.charAt(0).toUpperCase() + mealType.slice(1) : 'Lunch';

const roundMacro = (value: number) => Math.round(value * 10) / 10;

const toLocalDateKey = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizeDietLog = (log: BackendDietLog): DietLogEntry => {
  const meals = Array.isArray(log.meals) ? log.meals : [];
  const mealNames = meals.map((meal) => meal.name?.trim()).filter(Boolean);
  const sumCalories = meals.reduce((sum, meal) => sum + (Number(meal.calories) || 0), 0);
  const sumProtein = meals.reduce((sum, meal) => sum + (Number(meal.protein) || 0), 0);
  const sumCarbs = meals.reduce((sum, meal) => sum + (Number(meal.carbs) || 0), 0);
  const sumFats = meals.reduce((sum, meal) => sum + (Number(meal.fat) || 0), 0);

  return {
    id: log._id,
    foodName: mealNames.join(', ') || 'Logged Meal',
    calories: roundMacro(sumCalories > 0 ? sumCalories : Number(log.totalCalories) || 0),
    protein: roundMacro(sumProtein),
    carbs: roundMacro(sumCarbs),
    fats: roundMacro(sumFats),
    mealType: (log.mealType || 'lunch').toLowerCase(),
    loggedAt: log.date || new Date().toISOString(),
  };
};

const sortByNewest = (logs: DietLogEntry[]) =>
  [...logs].sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

export default function DietTracking() {
  const { user } = useAuth();
  const [dietLogs, setDietLogs] = useState<DietLogEntry[]>([]);
  const [selectedMeal, setSelectedMeal] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateKey(new Date()));
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [logToDelete, setLogToDelete] = useState<string | null>(null);
  const [newMeal, setNewMeal] = useState({
    foodName: '',
    calories: '',
    protein: '',
    carbs: '',
    fats: '',
    mealType: 'breakfast',
  });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoadingNutrition, setIsLoadingNutrition] = useState(false);
  const [nutritionError, setNutritionError] = useState<string | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const clearPendingSearch = () => {
    searchRequestIdRef.current += 1;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsLoadingNutrition(false);
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      searchRequestIdRef.current += 1;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setDietLogs([]);
      return;
    }

    let cancelled = false;
    const loadDietLogs = async () => {
      setIsLoadingLogs(true);
      setLogsError(null);
      try {
        const response = (await dietLogAPI.getAll()) as BackendDietLog[];
        if (!cancelled) {
          setDietLogs(sortByNewest(Array.isArray(response) ? response.map(normalizeDietLog) : []));
        }
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : 'Failed to load diet logs.';
          setLogsError(message);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingLogs(false);
        }
      }
    };

    loadDietLogs();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const allFoodSuggestions = useMemo(() => {
    const names = new Set<string>(getAllFoodNames());
    dietLogs.forEach((log) => {
      if (log.foodName) {
        names.add(log.foodName);
      }
    });
    return Array.from(names).sort();
  }, [dietLogs]);

  const fetchNutritionForQuery = async (query: string) => {
    const requestId = ++searchRequestIdRef.current;
    setIsLoadingNutrition(true);
    try {
      const nutrition = await foodAPI.searchFood(query);
      if (!isMountedRef.current || requestId !== searchRequestIdRef.current) {
        return;
      }

      if (nutrition) {
        setNewMeal((prev) => ({
          ...prev,
          foodName: query,
          calories: Math.round(nutrition.calories).toString(),
          protein: roundMacro(nutrition.protein).toString(),
          carbs: roundMacro(nutrition.carbs).toString(),
          fats: roundMacro(nutrition.fats).toString(),
        }));
        setNutritionError(null);
      } else {
        setNutritionError('Nutrition data not found. Please enter manually.');
      }
    } catch {
      if (!isMountedRef.current || requestId !== searchRequestIdRef.current) {
        return;
      }
      setNutritionError('Unable to fetch nutrition data. Please enter manually.');
    } finally {
      if (isMountedRef.current && requestId === searchRequestIdRef.current) {
        setIsLoadingNutrition(false);
      }
    }
  };

  const handleFoodNameChange = (value: string) => {
    setNewMeal((prev) => ({ ...prev, foodName: value }));
    setNutritionError(null);
    clearPendingSearch();

    if (value.trim().length > 0) {
      const filtered = allFoodSuggestions.filter((food) =>
        food.toLowerCase().includes(value.toLowerCase())
      );
      setSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);

      const query = value.trim();
      if (query.length > 2) {
        debounceTimerRef.current = setTimeout(() => {
          fetchNutritionForQuery(query);
        }, 1000);
      }
    } else {
      setSuggestions(allFoodSuggestions);
      setShowSuggestions(allFoodSuggestions.length > 0);
    }
  };

  const selectSuggestion = async (foodName: string) => {
    setShowSuggestions(false);
    setNutritionError(null);
    clearPendingSearch();

    const previousEntry = dietLogs.find(
      (log) => log.foodName.toLowerCase() === foodName.toLowerCase()
    );

    if (previousEntry && previousEntry.calories) {
      setNewMeal((prev) => ({
        ...prev,
        foodName,
        calories: Math.round(previousEntry.calories).toString(),
        protein: roundMacro(previousEntry.protein).toString(),
        carbs: roundMacro(previousEntry.carbs).toString(),
        fats: roundMacro(previousEntry.fats).toString(),
      }));
      return;
    }

    setNewMeal((prev) => ({ ...prev, foodName }));
    await fetchNutritionForQuery(foodName);
  };

  const meals = [
    { id: 'all', name: 'All Meals', icon: Apple },
    { id: 'breakfast', name: 'Breakfast', icon: Sun },
    { id: 'lunch', name: 'Lunch', icon: Coffee },
    { id: 'dinner', name: 'Dinner', icon: Moon },
  ];

  const dateFilteredLogs = useMemo(() => {
    if (!selectedDate) {
      return dietLogs;
    }
    return dietLogs.filter((log) => toLocalDateKey(log.loggedAt) === selectedDate);
  }, [dietLogs, selectedDate]);

  const filteredLogs = useMemo(
    () =>
      selectedMeal === 'all'
        ? dateFilteredLogs
        : dateFilteredLogs.filter((log) => log.mealType === selectedMeal),
    [dateFilteredLogs, selectedMeal]
  );

  const totalNutrition = useMemo(() => {
    const totals = filteredLogs.reduce(
      (acc, log) => ({
        calories: acc.calories + (log.calories || 0),
        protein: acc.protein + (log.protein || 0),
        carbs: acc.carbs + (log.carbs || 0),
        fats: acc.fats + (log.fats || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fats: 0 }
    );

    return {
      calories: Math.round(totals.calories),
      protein: roundMacro(totals.protein),
      carbs: roundMacro(totals.carbs),
      fats: roundMacro(totals.fats),
    };
  }, [filteredLogs]);

  const summaryCards = [
    {
      label: 'Protein',
      value: `${totalNutrition.protein}g`,
      tone: 'from-emerald-500/20 to-cyan-500/10',
      text: 'text-emerald-100',
    },
    {
      label: 'Carbs',
      value: `${totalNutrition.carbs}g`,
      tone: 'from-amber-500/20 to-orange-500/10',
      text: 'text-amber-100',
    },
    {
      label: 'Fats',
      value: `${totalNutrition.fats}g`,
      tone: 'from-rose-500/20 to-fuchsia-500/10',
      text: 'text-rose-100',
    },
  ];

  const closeAddModal = () => {
    clearPendingSearch();
    setShowAddModal(false);
    setShowSuggestions(false);
    setNutritionError(null);
  };

  const handleAddMeal = async () => {
    const foodName = newMeal.foodName.trim();
    if (!user || !foodName || isSaving) return;

    const calories = Math.max(0, Math.round(Number(newMeal.calories) || 0));
    const protein = Math.max(0, roundMacro(Number(newMeal.protein) || 0));
    const carbs = Math.max(0, roundMacro(Number(newMeal.carbs) || 0));
    const fat = Math.max(0, roundMacro(Number(newMeal.fats) || 0));

    const logDate =
      selectedDate && selectedDate !== toLocalDateKey(new Date())
        ? new Date(`${selectedDate}T12:00:00`).toISOString()
        : new Date().toISOString();

    setIsSaving(true);
    setLogsError(null);
    clearPendingSearch();

    try {
      const created = (await dietLogAPI.create({
        date: logDate,
        mealType: newMeal.mealType,
        meals: [{ name: foodName, calories, protein, carbs, fat }],
        totalCalories: calories,
      })) as BackendDietLog;

      setDietLogs((prev) => sortByNewest([normalizeDietLog(created), ...prev]));
      setNewMeal({
        foodName: '',
        calories: '',
        protein: '',
        carbs: '',
        fats: '',
        mealType: 'breakfast',
      });
      setShowAddModal(false);
      setNutritionError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save meal.';
      setLogsError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMeal = (logId: string) => {
    setLogToDelete(logId);
    setShowDeleteConfirmModal(true);
  };

  const confirmDeleteMeal = async () => {
    if (!logToDelete) return;

    setLogsError(null);
    try {
      await dietLogAPI.delete(logToDelete);
      setDietLogs((prev) => prev.filter((log) => log.id !== logToDelete));
      setLogToDelete(null);
      setShowDeleteConfirmModal(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete meal.';
      setLogsError(message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">Nutrition Dashboard</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-white">Diet Tracking</h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300">
            Track meals, keep macros visible at a glance, and maintain a cleaner nutrition log that matches the rest of your workspace.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-3 font-medium text-white shadow-lg shadow-emerald-500/20 transition hover:opacity-95"
        >
          <Plus className="w-5 h-5" />
          <span>Log Meal</span>
        </button>
      </div>

      {logsError && (
        <div className="mb-6 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-100">
          {logsError}
        </div>
      )}

      <div className="mb-8 overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-r from-slate-900 via-emerald-900 to-cyan-700 p-6 text-white shadow-xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-emerald-100">AI Food Vision</p>
            <h2 className="mt-2 text-2xl font-semibold">Scan meals from photos and auto-add nutrition to your tracker</h2>
            <p className="mt-2 max-w-2xl text-sm text-emerald-50/90">
              Use the new AI vision workspace to recognize food from an uploaded image or camera capture, estimate macros, and sync the result into this diet log automatically.
            </p>
          </div>
          <Link
            to="/ai-vision"
            className="inline-flex rounded-2xl bg-white px-5 py-3 font-medium text-slate-900 transition hover:bg-slate-100"
          >
            Open Vision AI
          </Link>
        </div>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1.45fr_0.75fr]">
        <div>
          <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-slate-900/80 shadow-xl shadow-slate-950/30 backdrop-blur">
            <div className="border-b border-white/10 px-5 py-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-3">
                  {meals.map((meal) => (
                    <button
                      key={meal.id}
                      onClick={() => setSelectedMeal(meal.id)}
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-base font-medium transition ${
                        selectedMeal === meal.id
                          ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <meal.icon className="w-4 h-4" />
                      <span>{meal.name}</span>
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-200">
                  <Calendar className="h-4 w-4 text-emerald-300" />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-white outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="p-6">
              {isLoadingLogs ? (
                <div className="flex items-center justify-center gap-3 py-14 text-slate-300">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-300" />
                  <span>Loading diet logs...</span>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="rounded-[1.75rem] border border-dashed border-cyan-400/20 bg-white/5 px-6 py-14 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
                    <Apple className="w-8 h-8" />
                  </div>
                  <h3 className="mb-2 text-xl font-semibold text-white">No meals logged for this day</h3>
                  <p className="mb-6 text-slate-400">Start building your nutrition history with your first meal entry.</p>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-3 font-medium text-white transition hover:opacity-95"
                  >
                    Log First Meal
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredLogs.map((log) => (
                    <div key={log.id} className="rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-slate-800/95 to-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
                      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-center gap-4">
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                            <Apple className="w-7 h-7" />
                          </div>
                          <div>
                            <div className="inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.24em] text-slate-400">
                              {formatMealLabel(log.mealType)}
                            </div>
                            <h3 className="mt-3 text-2xl font-semibold text-white">{log.foodName}</h3>
                            <p className="mt-1 text-sm text-slate-400">
                              Logged {new Date(log.loggedAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 sm:pl-4">
                          <div className="rounded-2xl border border-cyan-400/15 bg-cyan-500/10 px-4 py-3 text-right">
                            <p className="text-xs uppercase tracking-[0.24em] text-cyan-200/70">Calories</p>
                            <p className="mt-1 text-xl font-semibold text-cyan-50">{Math.round(log.calories)} kcal</p>
                          </div>
                          <button
                            onClick={() => handleDeleteMeal(log.id)}
                            className="rounded-full p-3 text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid gap-4 md:grid-cols-3">
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                          <p className="text-sm text-slate-400">Protein</p>
                          <p className="mt-2 text-2xl font-semibold text-white">{roundMacro(log.protein)}g</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                          <p className="text-sm text-slate-400">Carbs</p>
                          <p className="mt-2 text-2xl font-semibold text-white">{roundMacro(log.carbs)}g</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                          <p className="text-sm text-slate-400">Fats</p>
                          <p className="mt-2 text-2xl font-semibold text-white">{roundMacro(log.fats)}g</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="glass-panel glow-border h-fit rounded-[2rem] p-6 xl:sticky xl:top-28">
          <h2 className="mb-6 flex items-center text-xl font-semibold text-white">
            <PieChart className="mr-3 h-6 w-6 text-emerald-300" />
            Nutrition Summary
          </h2>
          <div className="space-y-4">
            <div className="rounded-[1.5rem] border border-white/10 bg-gradient-to-br from-emerald-500/15 via-cyan-500/10 to-transparent p-5">
              <p className="text-sm uppercase tracking-[0.24em] text-emerald-200/75">Total Calories</p>
              <p className="mt-3 text-4xl font-semibold text-white">{totalNutrition.calories}</p>
              <p className="mt-1 text-sm text-slate-300">kcal for {selectedDate || 'all dates'}</p>
            </div>
            {summaryCards.map((card) => (
              <div
                key={card.label}
                className={`rounded-[1.5rem] border border-white/10 bg-gradient-to-br ${card.tone} p-5`}
              >
                <p className="text-sm uppercase tracking-[0.24em] text-slate-300">{card.label}</p>
                <p className={`mt-3 text-3xl font-semibold ${card.text}`}>{card.value}</p>
              </div>
            ))}
            <div className="rounded-[1.5rem] border border-dashed border-white/10 bg-white/5 p-5 text-sm text-slate-300">
              Filtering by <span className="font-medium text-white">{meals.find((meal) => meal.id === selectedMeal)?.name}</span>
              {' '}on <span className="font-medium text-white">{selectedDate || 'all dates'}</span> keeps the summary aligned with the meal list on the left.
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showAddModal}
        onClose={closeAddModal}
        title="Log New Meal"
      >
        <div className="space-y-4">
          <div className="relative">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Food Name
              {isLoadingNutrition && (
                <span className="ml-2 inline-flex items-center text-xs text-gray-500">
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  Fetching nutrition...
                </span>
              )}
            </label>
            <input
              type="text"
              value={newMeal.foodName}
              onChange={(e) => handleFoodNameChange(e.target.value)}
              onFocus={() => {
                if (newMeal.foodName.trim().length > 0) {
                  const filtered = allFoodSuggestions.filter((food) =>
                    food.toLowerCase().includes(newMeal.foodName.toLowerCase())
                  );
                  setSuggestions(filtered);
                  setShowSuggestions(filtered.length > 0);
                } else {
                  setSuggestions(allFoodSuggestions);
                  setShowSuggestions(allFoodSuggestions.length > 0);
                }
              }}
              onBlur={(e) => {
                const relatedTarget = e.relatedTarget as HTMLElement | null;
                if (!relatedTarget || !relatedTarget.closest('.suggestions-dropdown')) {
                  setTimeout(() => setShowSuggestions(false), 200);
                }
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="Enter food name (e.g., apple, chicken breast)"
            />
            {showSuggestions && suggestions.length > 0 && (
              <div className="suggestions-dropdown absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-gray-300 bg-white shadow-lg">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectSuggestion(suggestion);
                    }}
                    className="w-full px-4 py-2 text-left text-slate-700 transition hover:bg-green-50 hover:text-slate-900 focus:bg-green-50 focus:text-slate-900 focus:outline-none"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
            {nutritionError && (
              <p className="mt-1 text-xs text-amber-600">{nutritionError}</p>
            )}
            {newMeal.foodName.trim().length > 2 && !isLoadingNutrition && !nutritionError && (
              <p className="mt-1 text-xs text-gray-500">
                Nutrition data will auto-fill when available
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Meal Type
            </label>
            <select
              value={newMeal.mealType}
              onChange={(e) => setNewMeal({ ...newMeal, mealType: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Calories
              </label>
              <input
                type="number"
                value={newMeal.calories}
                onChange={(e) => setNewMeal({ ...newMeal, calories: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="kcal"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Protein
              </label>
              <input
                type="number"
                value={newMeal.protein}
                onChange={(e) => setNewMeal({ ...newMeal, protein: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="grams"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Carbs
              </label>
              <input
                type="number"
                value={newMeal.carbs}
                onChange={(e) => setNewMeal({ ...newMeal, carbs: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="grams"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Fats
              </label>
              <input
                type="number"
                value={newMeal.fats}
                onChange={(e) => setNewMeal({ ...newMeal, fats: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="grams"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              onClick={closeAddModal}
              className="px-4 py-2 text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={handleAddMeal}
              disabled={isSaving}
              className="rounded-lg bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save Meal'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showDeleteConfirmModal}
        onClose={() => {
          setShowDeleteConfirmModal(false);
          setLogToDelete(null);
        }}
        title="Delete Meal"
      >
        <div className="space-y-4">
          <p className="text-gray-600">Are you sure you want to delete this meal? This action cannot be undone.</p>
          <div className="flex justify-end space-x-3">
            <button
              onClick={() => {
                setShowDeleteConfirmModal(false);
                setLogToDelete(null);
              }}
              className="px-4 py-2 text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={confirmDeleteMeal}
              className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
