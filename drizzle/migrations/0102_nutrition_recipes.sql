CREATE TABLE public.venue_nutrition_recipes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
 payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.venue_nutrition_recipes TO service_role;
ALTER TABLE public.venue_nutrition_recipes ENABLE ROW LEVEL SECURITY;
CREATE INDEX venue_nutrition_recipes_venue_name_idx ON public.venue_nutrition_recipes(venue_id, name);