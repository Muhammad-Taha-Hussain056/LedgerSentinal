-- SELECT FOR UPDATE needs UPDATE privilege. Keep runtime journal UPDATE denied;
-- expose only this fixed row-lock operation through an owner-executed helper.
CREATE FUNCTION public.lock_journal_for_reversal(p_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $lock$
BEGIN
  PERFORM j.id FROM public.journal_entries j WHERE j.id = p_id FOR UPDATE;
  RETURN FOUND;
END;
$lock$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.lock_journal_for_reversal(uuid) FROM PUBLIC;
