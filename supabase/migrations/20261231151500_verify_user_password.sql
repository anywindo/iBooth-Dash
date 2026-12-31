-- Server-side password verification for sensitive dashboard actions (service_role only).
-- Avoids requiring a Turnstile CAPTCHA token from authenticated dashboard sessions.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.verify_user_password(
  p_user_id uuid,
  p_password text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_encrypted_password text;
BEGIN
  IF p_user_id IS NULL OR p_password IS NULL OR length(p_password) = 0 THEN
    RETURN false;
  END IF;

  SELECT u.encrypted_password
  INTO v_encrypted_password
  FROM auth.users u
  WHERE u.id = p_user_id;

  IF v_encrypted_password IS NULL OR length(v_encrypted_password) = 0 THEN
    RETURN false;
  END IF;

  RETURN crypt(p_password, v_encrypted_password) = v_encrypted_password;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_user_password(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_user_password(uuid, text) TO service_role;
