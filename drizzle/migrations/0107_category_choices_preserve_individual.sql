CREATE FUNCTION public.category_individual_choices(shared jsonb, individual jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT COALESCE(jsonb_agg(g.value ORDER BY g.ordinality), '[]'::jsonb)
 FROM jsonb_array_elements(individual) WITH ORDINALITY g(value, ordinality)
 WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(shared) s(value) WHERE s.value=g.value)
$$;
CREATE FUNCTION public.remove_legacy_category_choices() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF OLD.choice_groups IS DISTINCT FROM NEW.choice_groups THEN
   UPDATE public.menu_products p SET choice_groups=public.category_individual_choices(OLD.choice_groups,p.choice_groups)
   WHERE p.category_id=NEW.id AND p.venue_id=NEW.venue_id AND p.choice_groups IS DISTINCT FROM public.category_individual_choices(OLD.choice_groups,p.choice_groups);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER remove_legacy_category_choices AFTER UPDATE OF choice_groups ON public.menu_categories FOR EACH ROW EXECUTE FUNCTION public.remove_legacy_category_choices();
DO $$
BEGIN
 IF public.category_individual_choices('[{"name":"Wurstel","min":1}]','[{"name":"Wurstel","min":1},{"name":"Salsa","min":0}]') <> '[{"name":"Salsa","min":0}]'::jsonb THEN RAISE EXCEPTION 'Category choices must remove only exact legacy copies'; END IF;
 IF public.category_individual_choices('[{"name":"Wurstel","min":1}]','[{"name":"Wurstel","min":0}]') <> '[{"name":"Wurstel","min":0}]'::jsonb THEN RAISE EXCEPTION 'Individual custom choices must be preserved'; END IF;
 IF public.category_individual_choices('[]','[{"name":"Salsa"}]') <> '[{"name":"Salsa"}]'::jsonb THEN RAISE EXCEPTION 'Empty category must preserve individual choices'; END IF;
END $$;