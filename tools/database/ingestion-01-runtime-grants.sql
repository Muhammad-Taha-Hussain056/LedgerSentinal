-- Run as the migration owner only after both reviewed migrations succeeded.
DO $grants$
BEGIN
  IF current_database() <> 'ledgersentinel_test' OR current_user <> 'ledgersentinel_migrator'
     OR to_regclass('public.webhook_events') IS NULL THEN
    RAISE EXCEPTION 'Reviewed inbox migration target required';
  END IF;
END;
$grants$;
REVOKE ALL ON public.webhook_events FROM PUBLIC, ledgersentinel_runtime;
GRANT SELECT, INSERT ON public.webhook_events TO ledgersentinel_runtime;
GRANT UPDATE (status, attempt_count, processing_version, next_attempt_at,
              last_error_code, processed_at, updated_at)
ON public.webhook_events TO ledgersentinel_runtime;
REVOKE ALL ON FUNCTION public.enforce_webhook_event_immutability() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_webhook_event_immutability() TO ledgersentinel_runtime;
