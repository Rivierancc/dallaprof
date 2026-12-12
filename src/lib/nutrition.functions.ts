import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { Json } from '@/integrations/supabase/types';
import { cleanCashMode } from './cash-bank';
import { cleanNutritionRecipe, nutritionRecipeSchema, type NutritionRecipe } from './nutrition';

// Stessa protezione dello Scadenziario: lettura con accesso personale o Titolare, scrittura solo Titolare.
const nutritionDb = createServerOnlyFn(async (write: boolean) => {
  const { requireManager, staffStatus, managerStatus } = await import('@/lib/staff.server');
  if (write) await requireManager();
  else if (!(await staffStatus()).unlocked && !(await managerStatus()).unlocked) return null;
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off' || data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) throw new Error('Cassa non abilitata o licenza scaduta.');
  return db;
});

export const listNutritionRecipes = createServerFn({ method: 'GET' }).handler(async (): Promise<NutritionRecipe[]> => {
  const db = await nutritionDb(false);
  if (!db) return [];
  const { data, error } = await db.from('venue_nutrition_recipes').select('id,name,payload').order('name').limit(500);
  if (error) throw new Error('Impossibile caricare le ricette.');
  return (data ?? []).map(row => cleanNutritionRecipe(row.id, row.name, row.payload));
});

export const saveNutritionRecipe = createServerFn({ method: 'POST' })
  .inputValidator((input: NutritionRecipe) => nutritionRecipeSchema.parse(input))
  .handler(async ({ data }) => {
    const db = await nutritionDb(true);
    if (!db) throw new Error('Accesso non autorizzato.');
    const { id, name, ...rest } = data;
    const fields = { name, payload: rest as unknown as { [key: string]: Json }, updated_at: new Date().toISOString() };
    if (id) {
      const { data: row, error } = await db.from('venue_nutrition_recipes').update(fields).eq('id', id).select('id').maybeSingle();
      if (error || !row) throw new Error('Impossibile aggiornare la ricetta.');
      return { id: row.id };
    }
    const { currentVenueId } = await import('@/lib/venue.server');
    const { data: row, error } = await db.from('venue_nutrition_recipes').insert({ ...fields, venue_id: await currentVenueId() }).select('id').single();
    if (error || !row) throw new Error('Impossibile salvare la ricetta.');
    return { id: row.id };
  });

export const deleteNutritionRecipe = createServerFn({ method: 'POST' })
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const db = await nutritionDb(true);
    if (!db) throw new Error('Accesso non autorizzato.');
    const { error } = await db.from('venue_nutrition_recipes').delete().eq('id', data.id);
    if (error) throw new Error('Impossibile eliminare la ricetta.');
    return { ok: true as const };
  });
