/*
  Supabase settings.

  Paste your project's URL and its PUBLIC key here (Supabase dashboard ->
  Project Settings -> API). Use the "anon" / "publishable" key only.

  NEVER paste the "service_role" / "secret" key in this file: anything in a
  frontend file can be read by every visitor. The anon key is safe here
  because the database rules in supabase/setup.sql only let visitors
  (1) read approved messages and (2) add new, unapproved messages.
*/
window.GUESTBOOK_CONFIG = {
  SUPABASE_URL: "https://krlxguttbdgvnylpkjby.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_Vnf8uQp3eC7fZOJO01DQhA_KNSXr4d1"
};
