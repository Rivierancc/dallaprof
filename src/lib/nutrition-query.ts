import { queryOptions } from '@tanstack/react-query';
import { listNutritionRecipes } from './nutrition.functions';

export const nutritionRecipesQuery = queryOptions({
  queryKey: ['nutrition-recipes'],
  queryFn: () => listNutritionRecipes(),
  staleTime: 15000,
});
