import type { ClientDietStyle, ClientPrimarySport } from "./types";

/** Profile choices shared by setup and the profile editor. */
export const sportOptions: { value: ClientPrimarySport; label: string }[] = [
  { value: "hyrox", label: "HYROX" },
  { value: "running", label: "Running" },
  { value: "cycling", label: "Cycling" },
  { value: "triathlon", label: "Triathlon" },
  { value: "crossfit", label: "CrossFit" },
  { value: "strength_training", label: "Strength training" },
  { value: "football", label: "Football" },
  { value: "rugby", label: "Rugby" },
  { value: "combat_sports", label: "Combat sports" },
  { value: "general_fitness", label: "General fitness" },
  { value: "swimming", label: "Swimming" },
  { value: "skiing", label: "Skiing" },
  { value: "endurance", label: "Endurance" },
];

export const dietOptions: { value: ClientDietStyle; label: string }[] = [
  { value: "balanced", label: "Balanced" },
  { value: "keto", label: "Keto" },
  { value: "low_carb", label: "Low carb" },
  { value: "high_carb", label: "High carb" },
  { value: "mediterranean", label: "Mediterranean" },
  { value: "plant_focused", label: "Plant-focused" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "pescatarian", label: "Pescatarian" },
  { value: "carnivore", label: "Carnivore" },
  { value: "gluten_free", label: "Gluten-free" },
  { value: "dairy_free", label: "Dairy-free" },
  { value: "intermittent_fasting", label: "Intermittent fasting" },
  { value: "other", label: "Other" },
];

export const goalOptions = [
  "Improve energy",
  "Improve recovery",
  "Improve body composition",
  "Improve endurance",
  "Improve strength/power",
  "Improve sleep quality",
  "Reduce inflammation markers",
  "Improve hormone balance",
  "Other",
];
