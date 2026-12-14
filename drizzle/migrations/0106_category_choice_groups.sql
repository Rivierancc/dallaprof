ALTER TABLE public.menu_categories ADD COLUMN choice_groups jsonb NOT NULL DEFAULT '[]'::jsonb;
COMMENT ON COLUMN public.menu_categories.choice_groups IS 'Scelte condivise per tutti i piatti della categoria; precedono gruppi omonimi del piatto.';
UPDATE public.menu_categories c SET choice_groups = (SELECT p.choice_groups FROM public.menu_products p WHERE p.category_id=c.id AND p.active ORDER BY p.position,p.id LIMIT 1)
WHERE c.id='1cdf0d03-add6-483d-8d0e-e682fc3f8eaf' AND c.venue_id='00000000-0000-0000-0000-000000000001'
AND EXISTS (SELECT 1 FROM public.menu_products p WHERE p.category_id=c.id AND p.active AND jsonb_array_length(p.choice_groups)>0)
AND NOT EXISTS (SELECT 1 FROM public.menu_products p WHERE p.category_id=c.id AND p.active AND p.choice_groups IS DISTINCT FROM (SELECT q.choice_groups FROM public.menu_products q WHERE q.category_id=c.id AND q.active ORDER BY q.position,q.id LIMIT 1));