/* ---------------------------------------------------------------
   Connect the site to YOUR Supabase project.
   Supabase dashboard > Project Settings > API (or "API Keys"):
     SUPABASE_URL       = Project URL        (https://xxxx.supabase.co)
     SUPABASE_ANON_KEY  = the "anon" / "publishable" key
   These two values are MEANT to be public: Row Level Security in the
   database is what protects your data. NEVER paste the "service_role"
   or "secret" key here (the site will refuse to start if you do).
---------------------------------------------------------------- */
window.STT_CONFIG = {
  SUPABASE_URL: 'https://YOUR-PROJECT-REF.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR-ANON-PUBLIC-KEY'
};
