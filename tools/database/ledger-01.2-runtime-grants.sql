-- Keep financial access read-only until deferred aggregate protections (01.3).
DO $grants$
BEGIN
  IF current_database() <> 'ledgersentinel_test' OR current_user <> 'ledgersentinel_migrator'
     OR to_regclass('public.postings') IS NULL
     OR to_regprocedure('public.reject_financial_history_mutation()') IS NULL THEN
    RAISE EXCEPTION 'Reviewed immutable ledger migration target required';
  END IF;
END;
$grants$;
REVOKE ALL ON public.accounts, public.journal_entries, public.postings FROM PUBLIC, ledgersentinel_runtime;
GRANT SELECT ON public.accounts, public.journal_entries, public.postings TO ledgersentinel_runtime;
REVOKE ALL ON FUNCTION public.reject_financial_history_mutation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_financial_history_mutation() TO ledgersentinel_runtime;
