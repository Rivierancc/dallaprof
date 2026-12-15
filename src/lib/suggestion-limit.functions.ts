import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { SUGGESTION_LIMIT_KEY } from './suggestion-limit';

export const saveSuggestionLimit = createServerFn({ method: 'POST' })
  .inputValidator((data: { limit: number }) => z.object({ limit: z.number().int().min(0).max(999) }).parse(data))
  .handler(async ({ data }) => {
    const { requireStaff } = await import('./staff.server');
    await requireStaff();
    const { writeBannerSettings } = await import('./banner-settings.server');
    await writeBannerSettings({ [SUGGESTION_LIMIT_KEY]: data.limit }, false, true);
    return { ok: true };
  });
