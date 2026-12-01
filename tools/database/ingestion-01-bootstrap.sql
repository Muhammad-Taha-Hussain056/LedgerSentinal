-- Reviewed owned-test bootstrap only. Passwords are provisioned in process by the runner.
DO $bootstrap$
BEGIN
  IF current_database() <> 'ledgersentinel_test' OR current_user <> 'ledger_test' THEN
    RAISE EXCEPTION 'Owned test bootstrap target required';
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname IN ('ledgersentinel_migrator', 'ledgersentinel_runtime'))
     OR to_regclass('public.webhook_events') IS NOT NULL THEN
    RAISE EXCEPTION 'Fresh owned test roles and target required';
  END IF;
  CREATE ROLE ledgersentinel_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  CREATE ROLE ledgersentinel_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
END;
$bootstrap$;
REVOKE ALL ON DATABASE ledgersentinel_test FROM PUBLIC;
GRANT CONNECT, CREATE ON DATABASE ledgersentinel_test TO ledgersentinel_migrator;
GRANT CONNECT ON DATABASE ledgersentinel_test TO ledgersentinel_runtime;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO ledgersentinel_migrator;
GRANT USAGE ON SCHEMA public TO ledgersentinel_runtime;
ALTER ROLE ledgersentinel_migrator SET search_path = public, pg_catalog;
ALTER ROLE ledgersentinel_runtime SET search_path = pg_catalog, public;
ALTER DEFAULT PRIVILEGES FOR ROLE ledgersentinel_migrator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE ledgersentinel_migrator REVOKE ALL ON TABLES FROM PUBLIC;
