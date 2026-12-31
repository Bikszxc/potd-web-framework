"use server"

import { createClient } from "@/utils/supabase/server"
import { createAdminClient } from "@/utils/supabase/admin"

const LINK_ERRORS: Record<string, string> = {
  INVALID_CODE: "Invalid or expired code. Please check your spelling or generate a new one in-game.",
  RATE_LIMITED: "Too many wrong codes. Please wait 15 minutes and try again.",
  ALREADY_LINKED: "This Project Zomboid account is already linked to another user.",
}

export async function linkAccount(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: "You must be logged in to link an account." }
  }

  // Codes are only readable with the service role. The database function checks the code, limits
  // wrong guesses, links the account and deletes the code in one transaction.
  const { data, error } = await createAdminClient().rpc("claim_link_code", {
    p_user_id: user.id,
    p_code: code,
  })

  if (error) {
    console.error("Account linking failed:", error)
    return { error: "Failed to link profile. Please try again." }
  }
  if (!data?.success) {
    return { error: LINK_ERRORS[data?.error] ?? "Failed to link profile. Please try again." }
  }

  return { success: true, username: data.username as string }
}
