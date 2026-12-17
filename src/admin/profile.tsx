import * as React from "react"
import { supabase } from "../lib/supabase"

export type Profile = { display_name: string; role_title: string; phone: string; bio: string; store_name: string; avatar_url: string | null }
const EMPTY: Profile = { display_name: "", role_title: "", phone: "", bio: "", store_name: "", avatar_url: null }
const AVATARS = "avatars"

type Ctx = {
  profile: Profile
  email?: string
  userId: string
  loading: boolean
  /** Shown when the profiles table / avatars bucket have not been created yet. */
  needsSetup: boolean
  /** Name to show everywhere: what was saved, otherwise taken from the email. */
  name: string
  storeName: string
  save: (patch: Partial<Profile>) => Promise<string | null>
  uploadAvatar: (blob: Blob) => Promise<string | null>
  removeAvatar: () => Promise<string | null>
}
const C = React.createContext<Ctx>(null as any)
export const useProfile = () => React.useContext(C)

const fromEmail = (email?: string) => (email ?? "Admin").split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
const SETUP_HINT = "Run supabase/perfumes.sql once in the Supabase SQL editor to turn on profiles."

export function ProfileProvider({ userId, email, children }: { userId: string; email?: string; children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<Profile>(EMPTY)
  const [loading, setLoading] = React.useState(true)
  const [needsSetup, setNeedsSetup] = React.useState(false)

  React.useEffect(() => {
    let on = true
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle().then(({ data, error }) => {
      if (!on) return
      if (error) setNeedsSetup(true)
      else if (data) setProfile({ ...EMPTY, ...data })
      setLoading(false)
    })
    return () => { on = false }
  }, [userId])

  const save = React.useCallback(async (patch: Partial<Profile>) => {
    const next = { ...profile, ...patch }
    const { error } = await supabase.from("profiles").upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
    if (error) return /profiles|relation|schema cache/i.test(error.message) ? SETUP_HINT : error.message
    setProfile(next); setNeedsSetup(false)
    return null
  }, [profile, userId])

  const uploadAvatar = React.useCallback(async (blob: Blob) => {
    const ext = blob.type === "image/webp" ? "webp" : "jpg"
    const path = `${userId}/avatar-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from(AVATARS).upload(path, blob, { cacheControl: "31536000", contentType: blob.type })
    if (error) return /bucket|not found/i.test(error.message) ? SETUP_HINT : error.message
    const url = supabase.storage.from(AVATARS).getPublicUrl(path).data.publicUrl
    const old = profile.avatar_url
    const err = await save({ avatar_url: url })
    if (err) return err
    if (old?.includes(`/${AVATARS}/`)) await supabase.storage.from(AVATARS).remove([decodeURIComponent(old.split(`/${AVATARS}/`)[1])])
    return null
  }, [profile.avatar_url, save, userId])

  const removeAvatar = React.useCallback(async () => {
    const old = profile.avatar_url
    const err = await save({ avatar_url: null })
    if (err) return err
    if (old?.includes(`/${AVATARS}/`)) await supabase.storage.from(AVATARS).remove([decodeURIComponent(old.split(`/${AVATARS}/`)[1])])
    return null
  }, [profile.avatar_url, save])

  const name = profile.display_name.trim() || fromEmail(email)
  const storeName = profile.store_name.trim() || "Mehre Lams"
  const value = React.useMemo(() => ({ profile, email, userId, loading, needsSetup, name, storeName, save, uploadAvatar, removeAvatar }), [profile, email, userId, loading, needsSetup, name, storeName, save, uploadAvatar, removeAvatar])
  return <C.Provider value={value}>{children}</C.Provider>
}
