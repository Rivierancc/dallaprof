import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireStaff } from './staff.server';
import { venueAdmin } from './venue.server';
import { writeBannerSettings } from './banner-settings.server';
import { cleanRecipes, RECIPES_SETTINGS_KEY } from './recipes';

/** Ricette private del locale: solo personale, mai esposte al totem pubblico. */
export const getRecipes = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff();
  const { admin, venueId } = await venueAdmin();
  const { data } = await admin.from('kiosk_banner').select('settings').eq('venue_id', venueId).maybeSingle();
  const settings = (data?.settings ?? {}) as Record<string, unknown>;
  return cleanRecipes(settings[RECIPES_SETTINGS_KEY]);
});

const ingredientSchema = z.object({
  id: z.string().max(80),
  name: z.string().max(80),
  qty: z.number().finite().min(0).max(1000000),
  unit: z.enum(['g', 'kg', 'ml', 'l', 'pz']),
});

const recipeSchema = z.object({
  id: z.string().max(80),
  name: z.string().max(80),
  notes: z.string().max(2000),
  ingredients: z.array(ingredientSchema).max(100),
});

export const saveRecipes = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ recipes: z.array(recipeSchema).max(100) }))
  .handler(async ({ data }) => {
    await requireStaff();
    const recipes = cleanRecipes(data.recipes);
    await writeBannerSettings({ [RECIPES_SETTINGS_KEY]: recipes }, false, true);
    return recipes;
  });
