-- This reviewed checkpoint is for an empty financial store. Do not silently
-- accept unvalidated historical journals or rewrite financial evidence.
DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM public.journal_entries) OR EXISTS (SELECT 1 FROM public.postings) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Empty financial tables required for invariant installation',
      CONSTRAINT = 'ledger_invariant_installation_empty';
  END IF;
END;
$preflight$;
--> statement-breakpoint
CREATE FUNCTION public.validate_ledger_journal(p_journal_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $validate$
DECLARE
  entry public.journal_entries%ROWTYPE;
  original public.journal_entries%ROWTYPE;
  leg_count bigint;
  account_count bigint;
  bank_count bigint;
  receipts_count bigint;
  leg_sum numeric;
  direction smallint;
BEGIN
  SELECT j.* INTO entry FROM public.journal_entries j WHERE j.id = p_journal_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid ledger journal',
      CONSTRAINT = 'ledger_journal_complete';
  END IF;
  direction := CASE WHEN entry.kind = 'PAYMENT' THEN 1 ELSE -1 END;
  SELECT count(*), count(DISTINCT p.account_id), sum(p.amount),
    count(*) FILTER (WHERE a.code = 'BANK_USD' AND p.amount = direction * entry.amount),
    count(*) FILTER (WHERE a.code = 'UNAPPLIED_RECEIPTS_USD' AND p.amount = -direction * entry.amount)
  INTO leg_count, account_count, leg_sum, bank_count, receipts_count
  FROM public.postings p JOIN public.accounts a ON a.id = p.account_id
  WHERE p.journal_entry_id = entry.id;
  IF leg_count <> 2 OR account_count <> 2 OR leg_sum IS DISTINCT FROM 0::numeric
     OR bank_count <> 1 OR receipts_count <> 1 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid ledger journal',
      CONSTRAINT = 'ledger_journal_complete';
  END IF;
  IF entry.kind = 'REVERSAL' THEN
    SELECT j.* INTO original FROM public.journal_entries j WHERE j.id = entry.reversal_of_id;
    IF NOT FOUND OR original.kind IS DISTINCT FROM 'PAYMENT'::public.journal_kind
       OR original.amount IS DISTINCT FROM entry.amount OR original.currency IS DISTINCT FROM entry.currency
       OR original.settled_at IS DISTINCT FROM entry.settled_at THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid ledger reversal',
        CONSTRAINT = 'ledger_reversal_inverse';
    END IF;
    IF (SELECT count(*) FROM public.postings p WHERE p.journal_entry_id = original.id) <> 2
       OR (SELECT count(*) FROM public.postings rp JOIN public.postings op
           ON op.journal_entry_id = original.id AND op.account_id = rp.account_id AND op.amount = -rp.amount
           WHERE rp.journal_entry_id = entry.id) <> 2 THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid ledger reversal',
        CONSTRAINT = 'ledger_reversal_inverse';
    END IF;
  END IF;
  RETURN;
END;
$validate$;
--> statement-breakpoint
CREATE FUNCTION public.enforce_ledger_journal_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $enforce$
BEGIN
  IF TG_TABLE_SCHEMA <> 'public' OR TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid ledger trigger context',
      CONSTRAINT = 'ledger_journal_complete';
  END IF;
  IF TG_TABLE_NAME = 'journal_entries' THEN
    PERFORM public.validate_ledger_journal(NEW.id);
  ELSIF TG_TABLE_NAME = 'postings' THEN
    PERFORM public.validate_ledger_journal(NEW.journal_entry_id);
  ELSE
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid ledger trigger context',
      CONSTRAINT = 'ledger_journal_complete';
  END IF;
  RETURN NULL;
END;
$enforce$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER journal_entries_complete
AFTER INSERT ON public.journal_entries
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.enforce_ledger_journal_insert();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER postings_journal_complete
AFTER INSERT ON public.postings
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.enforce_ledger_journal_insert();
