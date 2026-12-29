const REQUEST_TIMEOUT_MS = 8000;

const roundMacro = (value) => Math.round((Number(value) || 0) * 10) / 10;

const isConfiguredCredential = (value, placeholder) =>
  typeof value === 'string' && value.trim() !== '' && value.trim() !== placeholder;

const fetchJsonWithTimeout = async (url) => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    return null;
  }

  return response.json();
};

const searchEdamam = async (query) => {
  const appId = process.env.EDAMAM_APP_ID;
  const appKey = process.env.EDAMAM_APP_KEY;

  if (!isConfiguredCredential(appId, 'demo_app_id') || !isConfiguredCredential(appKey, 'demo_app_key')) {
    return null;
  }

  const url = `https://api.edamam.com/api/food-database/v2/parser?ingr=${encodeURIComponent(query)}&app_id=${encodeURIComponent(appId.trim())}&app_key=${encodeURIComponent(appKey.trim())}`;
  const data = await fetchJsonWithTimeout(url);

  if (!data || !Array.isArray(data.hints) || data.hints.length === 0) {
    return null;
  }

  const nutrients = data.hints[0]?.food?.nutrients;
  if (!nutrients) {
    return null;
  }

  return {
    calories: Math.round(Number(nutrients.ENERC_KCAL) || 0),
    protein: roundMacro(nutrients.PROCNT),
    carbs: roundMacro(nutrients.CHOCDF),
    fats: roundMacro(nutrients.FAT),
  };
};

const searchUsda = async (query) => {
  const rawUsdaKey = process.env.USDA_API_KEY;
  const apiKey = typeof rawUsdaKey === 'string' && rawUsdaKey.trim() !== '' ? rawUsdaKey.trim() : 'DEMO_KEY';

  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(query)}&pageSize=1`;
  const data = await fetchJsonWithTimeout(url);

  if (!data || !Array.isArray(data.foods) || data.foods.length === 0) {
    return null;
  }

  const nutrients = Array.isArray(data.foods[0]?.foodNutrients) ? data.foods[0].foodNutrients : [];
  const getNutrient = (nutrientId) => {
    const match = nutrients.find((n) => n && n.nutrientId === nutrientId);
    return match ? Number(match.value) || 0 : 0;
  };

  return {
    calories: Math.round(getNutrient(1008)),
    protein: roundMacro(getNutrient(1003)),
    carbs: roundMacro(getNutrient(1005)),
    fats: roundMacro(getNutrient(1004)),
  };
};

const searchExternalNutrition = async (query) => {
  try {
    const edamamNutrition = await searchEdamam(query);
    if (edamamNutrition) {
      return { nutrition: edamamNutrition, source: 'edamam' };
    }
  } catch (err) {
    console.error('Edamam nutrition lookup failed:', err.name || 'Error');
  }

  try {
    const usdaNutrition = await searchUsda(query);
    if (usdaNutrition) {
      return { nutrition: usdaNutrition, source: 'usda' };
    }
  } catch (err) {
    console.error('USDA nutrition lookup failed:', err.name || 'Error');
  }

  return { nutrition: null, source: null };
};

module.exports = {
  searchExternalNutrition,
};
