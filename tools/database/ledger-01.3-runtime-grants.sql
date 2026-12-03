-- Runtime financial writes remain disabled until the reviewed unit of work.
DO $grants$
BEGIN
  IF current_database() <> 'ledgersentinel_test' OR current_user <> 'ledgersentinel_migrator'
     OR to_regprocedure('public.validate_ledger_journal(uuid)') IS NULL
     OR to_regprocedure('public.enforce_ledger_journal_insert()') IS NULL THEN
    RAISE EXCEPTION 'Reviewed ledger invariant target required';
  END IF;
END;
$grants$;
REVOKE ALL ON public.accounts, public.journal_entries, public.postings FROM PUBLIC, ledgersentinel_runtime;
GRANT SELECT ON public.accounts, public.journal_entries, public.postings TO ledgersentinel_runtime;
REVOKE ALL ON FUNCTION public.validate_ledger_journal(uuid), public.enforce_ledger_journal_insert() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_ledger_journal(uuid), public.enforce_ledger_journal_insert()
TO ledgersentinel_runtime;
