-- Financial history is append-only, including for ordinary migration-owner DML.
-- Deferred aggregate completeness is deliberately added in LEDGER-01.3.
CREATE FUNCTION public.reject_financial_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $immutable$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = '23514',
    MESSAGE = 'Financial history is immutable',
    CONSTRAINT = 'financial_history_immutable';
END;
$immutable$;
--> statement-breakpoint
CREATE TRIGGER journal_entries_immutable
BEFORE UPDATE OR DELETE ON public.journal_entries
FOR EACH ROW EXECUTE FUNCTION public.reject_financial_history_mutation();
--> statement-breakpoint
CREATE TRIGGER postings_immutable
BEFORE UPDATE OR DELETE ON public.postings
FOR EACH ROW EXECUTE FUNCTION public.reject_financial_history_mutation();
