ALTER TABLE public.menu_categories
ADD COLUMN IF NOT EXISTS cash_color text NOT NULL DEFAULT '';