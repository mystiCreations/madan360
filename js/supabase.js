
"use strict";

/* SUPABASE CONFIGURATION */
const SUPABASE_URL = "https://ioxhxabwaiosiwijtjma.supabase.co";
const SUPABASE_KEY = "sb_publishable_pw3L17Ffo22Zj05dw6PsKw_dZNjIaoj";

/* MAKE CLIENT AVAILABLE TO ALL APP SCRIPTS */
window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
