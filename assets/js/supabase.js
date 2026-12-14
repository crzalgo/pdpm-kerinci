import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

if (SUPABASE_URL.includes("YOUR_PROJECT") || SUPABASE_ANON_KEY.includes("YOUR_")) {
  console.warn("Isi SUPABASE_URL dan SUPABASE_ANON_KEY di assets/js/config.js");
}
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
