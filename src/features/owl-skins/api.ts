// Hand-written client for the owl-skin admin endpoints (learning service), like features/featured/api.ts.
// Temporary: switch to the generated learning service once `pnpm swagger-generate` can run against a gateway that
// serves every spec, and delete this file.
import { api } from "@/lib/axios"
import { data } from "@/lib/unwrap"

const ADMIN = "/api/v1/learning/admin"

/** Mirrors learning's wardrobe OwlSkinResponse. Season dates are inclusive, Asia/Ho_Chi_Minh, YYYY-MM-DD. */
export interface OwlSkin {
  code: string
  slot: "PALETTE" | "HEAD" | "FACE" | "EFFECT" | "HOLD"
  unlockRule: "FREE" | "STREAK" | "SEASON"
  streakDays?: number | null
  seasonStartsOn?: string | null
  seasonEndsOn?: string | null
  name: string
  active: boolean
  sortOrder: number
}

/** Omitted fields stay as they are; dates apply to SEASON items only. */
export interface UpdateOwlSkin {
  active?: boolean
  seasonStartsOn?: string
  seasonEndsOn?: string
}

export const OwlSkinsApi = {
  list: () => data<OwlSkin[]>(api.get(`${ADMIN}/owl-skins`)),
  update: (code: string, body: UpdateOwlSkin) => data<OwlSkin>(api.patch(`${ADMIN}/owl-skins/${encodeURIComponent(code)}`, body)),
}
