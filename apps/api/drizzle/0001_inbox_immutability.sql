-- Accepted identity/content never changes; processing fields remain separately mutable.
CREATE FUNCTION public.enforce_webhook_event_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF ROW(NEW.id, NEW.provider, NEW.provider_event_id, NEW.event_type,
         NEW.payload, NEW.payload_hash, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.provider, OLD.provider_event_id, OLD.event_type,
         OLD.payload, OLD.payload_hash, OLD.created_at) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'Accepted event content is immutable',
      CONSTRAINT = 'webhook_events_accepted_immutable';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE TRIGGER webhook_events_accepted_immutable
BEFORE UPDATE ON public.webhook_events
FOR EACH ROW EXECUTE FUNCTION public.enforce_webhook_event_immutability();
