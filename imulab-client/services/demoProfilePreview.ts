import type { ClientDietStyle, ClientOnboardingProfile } from "../lib/types";

export interface DemoRecipeSuggestion {
  id: string;
  title: string;
  subtitle: string;
  mealMoment: "Breakfast" | "Lunch" | "Dinner" | "Snack";
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  dietTags: ClientDietStyle[];
  goalTags: string[];
}

export interface DemoProfilePreview {
  headline: string;
  summary: string;
  focusAreas: string[];
  recipeSuggestions: DemoRecipeSuggestion[];
}

const GOAL_LABELS: Record<string, string> = {
  "Improve energy": "Energy support",
  "Improve recovery": "Recovery support",
  "Improve body composition": "Body composition",
  "Improve endurance": "Endurance fuel",
  "Improve strength/power": "Strength and power",
  "Improve sleep quality": "Sleep quality",
  "Reduce inflammation markers": "Inflammation support",
  "Improve hormone balance": "Hormone balance",
};

const RECIPE_LIBRARY: DemoRecipeSuggestion[] = [
  {
    id: "overnight-oats-recovery",
    title: "Overnight Oats + Greek Yogurt",
    subtitle: "Steady carbs and protein to start recovery-focused days.",
    mealMoment: "Breakfast",
    calories: 460,
    proteinGrams: 32,
    carbsGrams: 54,
    fatsGrams: 12,
    dietTags: ["balanced", "high_carb", "mediterranean", "vegetarian"],
    goalTags: ["Improve recovery", "Improve endurance", "Improve energy"],
  },
  {
    id: "salmon-rice-bowl",
    title: "Salmon Rice Bowl",
    subtitle: "Omega-3 rich meal with performance carbs and micronutrients.",
    mealMoment: "Lunch",
    calories: 610,
    proteinGrams: 40,
    carbsGrams: 58,
    fatsGrams: 24,
    dietTags: ["balanced", "high_carb", "mediterranean", "pescatarian"],
    goalTags: ["Reduce inflammation markers", "Improve recovery", "Improve energy"],
  },
  {
    id: "beef-quinoa-power",
    title: "Lean Beef + Quinoa Power Plate",
    subtitle: "High-protein mixed meal to support strength adaptations.",
    mealMoment: "Dinner",
    calories: 640,
    proteinGrams: 48,
    carbsGrams: 52,
    fatsGrams: 22,
    dietTags: ["balanced", "high_carb", "carnivore"],
    goalTags: ["Improve strength/power", "Improve body composition"],
  },
  {
    id: "tofu-noodle-stirfry",
    title: "Tofu Soba Stir-Fry",
    subtitle: "Plant-focused meal with complete carb-protein balance.",
    mealMoment: "Dinner",
    calories: 520,
    proteinGrams: 30,
    carbsGrams: 60,
    fatsGrams: 16,
    dietTags: ["plant_focused", "vegetarian", "vegan", "high_carb"],
    goalTags: ["Improve endurance", "Improve recovery", "Improve energy"],
  },
  {
    id: "eggs-avocado-plate",
    title: "Eggs + Avocado Plate",
    subtitle: "Lower-carb, higher-fat breakfast for stable morning energy.",
    mealMoment: "Breakfast",
    calories: 470,
    proteinGrams: 28,
    carbsGrams: 16,
    fatsGrams: 32,
    dietTags: ["keto", "low_carb", "balanced"],
    goalTags: ["Improve body composition", "Improve energy"],
  },
  {
    id: "coconut-chia-bowl",
    title: "Coconut Chia Protein Bowl",
    subtitle: "Low-carb snack with fibre and protein support.",
    mealMoment: "Snack",
    calories: 320,
    proteinGrams: 24,
    carbsGrams: 14,
    fatsGrams: 18,
    dietTags: ["keto", "low_carb", "plant_focused", "vegan"],
    goalTags: ["Improve body composition", "Improve hormone balance"],
  },
];

function toSportLabel(value: ClientOnboardingProfile["primarySport"]): string {
  if (!value) return "training";
  return value.replace(/_/g, " ");
}

function toPhaseLabel(value: ClientOnboardingProfile["trainingPhase"]): string {
  if (!value) return "current phase";
  return value.replace(/_/g, " ");
}

function rankRecipes(profile: ClientOnboardingProfile): DemoRecipeSuggestion[] {
  const diet = profile.dietStyle;
  const goals = profile.goals ?? [];

  const scored = RECIPE_LIBRARY.map((recipe) => {
    let score = 0;
    if (diet && recipe.dietTags.includes(diet)) score += 3;
    for (const goal of goals) {
      if (recipe.goalTags.includes(goal)) score += 2;
    }
    return { recipe, score };
  }).sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((entry) => entry.recipe);
}

export function buildDemoProfilePreview(
  profile: ClientOnboardingProfile
): DemoProfilePreview {
  const focusAreas = (profile.goals ?? [])
    .slice(0, 3)
    .map((goal) => GOAL_LABELS[goal] ?? goal);

  const headline = focusAreas.length
    ? `Profile built around ${focusAreas[0].toLowerCase()}`
    : "Profile built from your intake";

  const summary = profile.trainingPhase
    ? `Using your ${toSportLabel(profile.primarySport)} context in ${toPhaseLabel(
        profile.trainingPhase
      )}, IMULAB can now tailor blood-test timing, wearable context, and nutrition direction.`
    : `Using your ${toSportLabel(profile.primarySport)} context, IMULAB can now tailor blood-test timing, wearable context, and nutrition direction.`;

  return {
    headline,
    summary,
    focusAreas,
    recipeSuggestions: rankRecipes(profile),
  };
}
