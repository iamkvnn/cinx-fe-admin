import type { ApiResponse } from "@/types"

/** Unwraps the gateway's `ApiResponse` envelope from an axios call. */
export async function data<T>(p: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const { data } = await p
  return data.data as T
}
