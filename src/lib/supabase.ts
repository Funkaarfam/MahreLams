import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** False until you add your keys to .env — the store then shows an empty catalogue instead of crashing. */
export const configured = Boolean(url && key)
export const supabase = createClient(url || "http://localhost:54321", key || "public-anon-key")
