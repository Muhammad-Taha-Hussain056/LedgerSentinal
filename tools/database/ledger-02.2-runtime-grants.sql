DO $grants$
BEGIN
  IF current_database() <> 'ledgersentinel_test' OR current_user <> 'ledgersentinel_migrator'
     OR to_regprocedure('public.lock_journal_for_reversal(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Reviewed atomic ledger target required';
  END IF;
END;
$grants$;
REVOKE ALL ON public.accounts, public.journal_entries, public.postings FROM PUBLIC, ledgersentinel_runtime;
GRANT SELECT ON public.accounts TO ledgersentinel_runtime;
GRANT SELECT, INSERT ON public.journal_entries, public.postings TO ledgersentinel_runtime;
REVOKE ALL ON FUNCTION public.lock_journal_for_reversal(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lock_journal_for_reversal(uuid) TO ledgersentinel_runtime;
