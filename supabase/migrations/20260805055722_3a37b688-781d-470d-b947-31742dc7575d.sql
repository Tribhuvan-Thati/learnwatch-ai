REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_officer(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.user_institute_id(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.user_classroom_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_officer(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.user_institute_id(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.user_classroom_id(uuid) TO authenticated, service_role;