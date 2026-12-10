ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS chk_audit_action;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT chk_audit_action
  CHECK (
    upper(action::text) = ANY (
      ARRAY['CREATE', 'UPDATE', 'DELETE', 'CANCEL', 'LOGIN', 'QUEUE', 'CREDENTIAL']
    )
  );
