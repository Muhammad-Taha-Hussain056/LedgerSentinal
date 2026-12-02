-- Reviewed row-schema checkpoint only. Do not enable financial writes before
-- immutable/deferred protections in LEDGER-01.2/01.3 have been installed.
DO $grants$
BEGIN
  IF current_database() <> 'ledgersentinel_test' OR current_user <> 'ledgersentinel_migrator'
     OR to_regclass('public.accounts') IS NULL OR to_regclass('public.journal_entries') IS NULL THEN
    RAISE EXCEPTION 'Reviewed account/journal migration target required';
  END IF;
END;
$grants$;
REVOKE ALL ON public.accounts, public.journal_entries FROM PUBLIC, ledgersentinel_runtime;
GRANT SELECT ON public.accounts, public.journal_entries TO ledgersentinel_runtime;
