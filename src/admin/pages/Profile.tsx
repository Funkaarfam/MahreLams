import * as React from "react"
import { Camera, Check, Trash2 } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { cn } from "@/lib/utils"
import { Avatar, Btn, Card, Field, Modal, Page, Switch, inp } from "../ui"
import { useProfile } from "../profile"

export type Prefs = {
  theme: "light" | "dark"; onTheme: (t: "light" | "dark") => void
  palette: string; onPalette: (p: any) => void
  sound: boolean; onSound: () => void
}

const PALETTES = [
  { id: "mono", label: "Mono", sw: ["#121212", "#b4b4af", "#6a6a66"] },
  { id: "pastel", label: "Pastel", sw: ["#2a6f9a", "#a7e1ca", "#f6b4a3"] },
  { id: "ocean", label: "Ocean", sw: ["#173f5f", "#9fcbef", "#9fdce0"] },
  { id: "sage", label: "Sage", sw: ["#2f6b4f", "#bfe0c4", "#ece2a8"] },
]

/** Drag to move, slide to zoom: the square that stays inside the circle becomes the photo. */
function Cropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (b: Blob) => void }) {
  const V = 264
  const [img, setImg] = React.useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = React.useState(1)
  const [pos, setPos] = React.useState({ x: 0, y: 0 })
  const drag = React.useRef<{ px: number; py: number; ox: number; oy: number } | null>(null)

  React.useEffect(() => {
    const url = URL.createObjectURL(file)
    const i = new Image()
    i.onload = () => setImg(i)
    i.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  const base = img ? V / Math.min(img.naturalWidth, img.naturalHeight) : 1
  const scale = base * zoom
  const clamp = React.useCallback((p: { x: number; y: number }, z = zoom) => {
    if (!img) return p
    const s = base * z
    const mx = Math.max(0, (img.naturalWidth * s - V) / 2), my = Math.max(0, (img.naturalHeight * s - V) / 2)
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) }
  }, [img, base, zoom])

  const render = () => {
    if (!img) return
    const OUT = 384
    const c = document.createElement("canvas"); c.width = c.height = OUT
    const g = c.getContext("2d")!
    const side = V / scale
    const cx = img.naturalWidth / 2 - pos.x / scale, cy = img.naturalHeight / 2 - pos.y / scale
    g.fillStyle = "#fff"; g.fillRect(0, 0, OUT, OUT)
    g.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, OUT, OUT)
    c.toBlob((b) => b && onDone(b), "image/jpeg", 0.88)
  }

  return (
    <Modal title="Adjust your photo" onClose={onCancel} footer={<><Btn onClick={onCancel}>Cancel</Btn><Btn v="primary" onClick={render} disabled={!img}>Use photo</Btn></>}>
      <div className="grid place-items-center">
        <div
          className="relative cursor-grab touch-none overflow-hidden rounded-full bg-[var(--cb-well)] active:cursor-grabbing"
          style={{ width: V, height: V }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y } }}
          onPointerMove={(e) => { const d = drag.current; if (d) setPos(clamp({ x: d.ox + e.clientX - d.px, y: d.oy + e.clientY - d.py })) }}
          onPointerUp={() => { drag.current = null }}
          onPointerCancel={() => { drag.current = null }}
        >
          {img && <img src={img.src} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none"
            style={{ width: img.naturalWidth * scale, height: img.naturalHeight * scale, left: V / 2 - (img.naturalWidth * scale) / 2 + pos.x, top: V / 2 - (img.naturalHeight * scale) / 2 + pos.y }} />}
          <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-black/10" />
        </div>
      </div>
      <label className="block text-[13px]"><span className="mb-1 block font-medium">Zoom</span>
        <input type="range" min={1} max={3} step={0.01} value={zoom} className="w-full accent-[var(--cb-pill)]"
          onChange={(e) => { const z = Number(e.target.value); setZoom(z); setPos((p) => clamp(p, z)) }} />
      </label>
      <p className="text-[12px] text-[var(--cb-muted)]">Drag the photo to move it. It is saved as a small square picture.</p>
    </Modal>
  )
}

export default function ProfilePage({ prefs }: { prefs: Prefs }) {
  const pr = useProfile()
  const [f, setF] = React.useState({ display_name: pr.profile.display_name, role_title: pr.profile.role_title, phone: pr.profile.phone, bio: pr.profile.bio, store_name: pr.profile.store_name })
  const [msg, setMsg] = React.useState<{ t: string; ok: boolean } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [crop, setCrop] = React.useState<File | null>(null)
  const [photoMsg, setPhotoMsg] = React.useState("")
  const [email, setEmail] = React.useState(pr.email ?? "")
  const [emailMsg, setEmailMsg] = React.useState<{ t: string; ok: boolean } | null>(null)
  const [pw, setPw] = React.useState({ a: "", b: "" })
  const [pwMsg, setPwMsg] = React.useState<{ t: string; ok: boolean } | null>(null)

  // the profile loads after the page opens
  const loaded = React.useRef(false)
  React.useEffect(() => {
    if (pr.loading || loaded.current) return
    loaded.current = true
    setF({ display_name: pr.profile.display_name, role_title: pr.profile.role_title, phone: pr.profile.phone, bio: pr.profile.bio, store_name: pr.profile.store_name })
  }, [pr.loading, pr.profile])

  const dirty = (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== pr.profile[k])
  const set = (k: keyof typeof f, v: string) => { setF((x) => ({ ...x, [k]: v })); setMsg(null) }

  const saveProfile = async () => {
    setBusy(true); setMsg(null)
    const err = await pr.save({ display_name: f.display_name.trim(), role_title: f.role_title.trim(), phone: f.phone.trim(), bio: f.bio.trim(), store_name: f.store_name.trim() })
    setBusy(false)
    setMsg(err ? { t: err, ok: false } : { t: "Profile saved", ok: true })
  }

  const pick = (files: FileList | null) => {
    const file = files?.[0]
    setPhotoMsg("")
    if (!file) return
    if (!file.type.startsWith("image/")) return setPhotoMsg("Choose an image file (JPG, PNG or WebP).")
    if (file.size > 15 * 1024 * 1024) return setPhotoMsg("That image is over 15 MB. Choose a smaller one.")
    setCrop(file)
  }
  const savePhoto = async (b: Blob) => {
    setCrop(null); setPhotoMsg("Uploading…")
    const err = await pr.uploadAvatar(b)
    setPhotoMsg(err ?? "")
  }

  const changeEmail = async () => {
    const v = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return setEmailMsg({ t: "Enter a valid email address.", ok: false })
    if (v === pr.email) return setEmailMsg({ t: "That is already your email.", ok: false })
    const { error } = await supabase.auth.updateUser({ email: v })
    setEmailMsg(error ? { t: error.message, ok: false } : { t: "Check your inbox. Open the confirmation link to finish changing your email.", ok: true })
  }
  const changePw = async () => {
    if (pw.a.length < 8) return setPwMsg({ t: "Use at least 8 characters.", ok: false })
    if (pw.a !== pw.b) return setPwMsg({ t: "The two passwords do not match.", ok: false })
    const { error } = await supabase.auth.updateUser({ password: pw.a })
    if (error) return setPwMsg({ t: error.message, ok: false })
    setPw({ a: "", b: "" }); setPwMsg({ t: "Password changed.", ok: true })
  }

  const note = (m: { t: string; ok: boolean } | null) => m && <span role="status" className={cn("text-[12.5px]", m.ok ? "text-[var(--cb-up)]" : "text-[var(--cb-down)]")}>{m.t}</span>

  return (
    <Page title="Profile" wide>
      {pr.needsSetup && <p className="mb-4 rounded-xl bg-[var(--cb-warn-soft)] p-3 text-[13px] text-[var(--cb-warn)]">Profiles are not switched on yet. Run <code>supabase/perfumes.sql</code> once in the Supabase SQL editor, then reload this page.</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card title="About you">
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="relative">
                <Avatar name={pr.name} src={pr.profile.avatar_url} size={92} />
                <label className="absolute -bottom-1 -right-1 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-md" title="Change photo">
                  <Camera size={15} /><span className="sr-only">Change photo</span>
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = "" }} />
                </label>
              </div>
              <div className="min-w-0">
                <p className="truncate text-[16px] font-bold">{pr.name}</p>
                <p className="truncate text-[13px] text-[var(--cb-muted)]">{pr.profile.role_title || "Add your role below"}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="cb-btn cb-btn-sm cursor-pointer">Change photo<input type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = "" }} /></label>
                  {pr.profile.avatar_url && <Btn onClick={async () => setPhotoMsg((await pr.removeAvatar()) ?? "")}><Trash2 size={13} />Remove</Btn>}
                </div>
                {photoMsg && <p className="mt-2 text-[12.5px] text-[var(--cb-muted)]">{photoMsg}</p>}
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Name"><input className={inp} value={f.display_name} onChange={(e) => set("display_name", e.target.value)} placeholder={pr.name} maxLength={60} /></Field>
              <Field label="Role"><input className={inp} value={f.role_title} onChange={(e) => set("role_title", e.target.value)} placeholder="Owner" maxLength={60} /></Field>
              <Field label="Phone"><input className={inp} inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0300 1234567" maxLength={30} /></Field>
              <Field label="Store name" hint="Shown at the top of the dashboard."><input className={inp} value={f.store_name} onChange={(e) => set("store_name", e.target.value)} placeholder="Mehre Lams" maxLength={60} /></Field>
              <div className="sm:col-span-2"><Field label="Bio"><textarea className={inp} rows={3} value={f.bio} onChange={(e) => set("bio", e.target.value)} placeholder="A line about you or the shop." maxLength={300} /></Field></div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-3">
              {note(msg)}
              <Btn v="primary" onClick={saveProfile} disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</Btn>
            </div>
          </Card>

          <Card title="Sign-in">
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div className="space-y-3">
                <Field label="Email"><input className={inp} type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setEmailMsg(null) }} /></Field>
                <div className="flex flex-wrap items-center gap-3"><Btn onClick={changeEmail}>Update email</Btn>{note(emailMsg)}</div>
              </div>
              <div className="space-y-3">
                <Field label="New password" hint="At least 8 characters."><input className={inp} type="password" autoComplete="new-password" value={pw.a} onChange={(e) => { setPw({ ...pw, a: e.target.value }); setPwMsg(null) }} /></Field>
                <Field label="Repeat password"><input className={inp} type="password" autoComplete="new-password" value={pw.b} onChange={(e) => { setPw({ ...pw, b: e.target.value }); setPwMsg(null) }} /></Field>
                <div className="flex flex-wrap items-center gap-3"><Btn onClick={changePw} disabled={!pw.a}>Change password</Btn>{note(pwMsg)}</div>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Look">
            <div className="mt-4 space-y-4">
              <div>
                <p className="mb-2 text-[13px] font-medium">Theme</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["light", "dark"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => prefs.onTheme(t)} aria-pressed={prefs.theme === t}
                      className={cn("rounded-xl border px-3 py-2 text-[13px] font-semibold capitalize", prefs.theme === t ? "border-[var(--cb-text)] bg-[var(--cb-glass-3)]" : "border-[var(--cb-line-2)] text-[var(--cb-muted)]")}>{t}</button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium">Colour</p>
                <div className="grid grid-cols-2 gap-2">
                  {PALETTES.map((p) => (
                    <button key={p.id} type="button" onClick={() => prefs.onPalette(p.id)} aria-pressed={prefs.palette === p.id}
                      className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13px] font-semibold", prefs.palette === p.id ? "border-[var(--cb-text)] bg-[var(--cb-glass-3)]" : "border-[var(--cb-line-2)] text-[var(--cb-muted)]")}>
                      <span className="flex -space-x-1">{p.sw.map((c) => <i key={c} className="h-4 w-4 rounded-full ring-2 ring-[var(--cb-surface)]" style={{ background: c }} />)}</span>
                      {p.label}{prefs.palette === p.id && <Check size={13} className="ml-auto" />}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[12px] text-[var(--cb-muted)]">Saved on this device.</p>
            </div>
          </Card>
          <Card title="Alerts">
            <div className="mt-4 flex items-center justify-between gap-3 text-[13px]">
              <span><span className="block font-medium">New-order sound</span><span className="text-[12px] text-[var(--cb-muted)]">A chime while the dashboard is open.</span></span>
              <Switch on={prefs.sound} onChange={prefs.onSound} label="New-order sound" />
            </div>
          </Card>
        </div>
      </div>
      {crop && <Cropper file={crop} onCancel={() => setCrop(null)} onDone={savePhoto} />}
    </Page>
  )
}
