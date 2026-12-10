import { api } from '@/lib/axios'
import type { ApiResponse, UpdateProfileRequest, UserDto } from '@/types'

/**
 * The signed-in operator's profile on the user service. Written by hand: the generated UserService still calls
 * `/api/v1/users/*`, which the backend no longer serves (regenerate src/services to retire this).
 */
export const ProfileApi = {
  async getMe(): Promise<ApiResponse<UserDto>> {
    const { data } = await api.get('/api/v1/profiles/me')
    return data
  },

  async update(id: string, body: UpdateProfileRequest): Promise<ApiResponse<UserDto>> {
    const { data } = await api.put(`/api/v1/profiles/${id}`, body)
    return data
  },
}
