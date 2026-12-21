import { serverMessage } from "@/utils/errorHandler"
import * as React from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { 
  User, 
  Mail, 
  Phone, 
  Lock, 
  CheckCircle,
  Shield,
  Calendar,
  KeyRound,
  Camera,
  Loader2
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { PresignedUrlService, UserService } from "@/services"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { roleLabel } from "@/features/auth/claims"
import { changePassword } from "@/features/auth/session"

// Zod schemas for validation
const profileSchema = z.object({
  name: z.string().min(2, "Tên phải có ít nhất 2 ký tự"),
  phoneNumber: z.string().regex(/^[0-9]*$/, "Số điện thoại chỉ được chứa chữ số").optional().or(z.literal("")),
  gender: z.enum(["MALE", "FEMALE"]).optional(),
})

type ProfileFormData = z.infer<typeof profileSchema>

export function ProfilePage() {
  const queryClient = useQueryClient()
  const claims = useAuthStore((state) => state.claims)
  const [profileSuccess, setProfileSuccess] = React.useState<string | null>(null)
  const [profileError, setProfileError] = React.useState<string | null>(null)

  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false)

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setUploadingAvatar(true)
      setProfileError(null)
      setProfileSuccess(null)

      // 1. Get presigned URL
      const presignedRes = await PresignedUrlService.getPresignedUrl({
        fileName: file.name,
        contentType: file.type
      })

      if (!presignedRes.success || !presignedRes.data?.presignedUrl || !presignedRes.data?.fileKey) {
        throw new Error(presignedRes.message || "Không thể lấy link tải lên (presigned URL)")
      }

      const { presignedUrl, fileKey } = presignedRes.data

      // 2. Upload file to presigned URL using PUT method
      // Set headers: x-amz-acl: public-read, Content-Type: file.type
      const uploadRes = await fetch(presignedUrl, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type,
          "x-amz-acl": "public-read"
        }
      })
      if (!uploadRes.ok) {
        throw new Error(`Tải tệp lên thất bại: ${uploadRes.status} ${uploadRes.statusText}`)
      }

      // 3. Update user profile with the uploaded fileKey
      if (!currentUser?.userId) throw new Error("Không tìm thấy thông tin định danh người dùng")

      const updateRes = await UserService.updateUser({
        id: currentUser.userId,
        body: {
          name: currentUser.name || "",
          gender: currentUser.gender,
          phoneNumber: currentUser.phoneNumber,
          avatarFileKey: fileKey
        }
      })

      if (updateRes.success) {
        setProfileSuccess("Cập nhật ảnh đại diện thành công!")
        void queryClient.invalidateQueries({ queryKey: ["current-user"] })
      } else {
        setProfileError(updateRes.message || "Cập nhật ảnh đại diện thất bại.")
      }
    } catch (err: unknown) {
      console.error(err)
      setProfileError(serverMessage(err) || (err instanceof Error ? err.message : "") || "Đã xảy ra lỗi khi tải lên ảnh đại diện.")
    } finally {
      setUploadingAvatar(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  // 1. Fetch current user profile
  const { data: currentUserData, isLoading } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => UserService.getCurrentUser(),
  })

  const currentUser = currentUserData?.data

  // 2. Setup forms
  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
  })

  // Set default values when user is loaded
  React.useEffect(() => {
    if (currentUser) {
      resetProfile({
        name: currentUser.name || "",
        phoneNumber: currentUser.phoneNumber || "",
        gender: currentUser.gender || "MALE",
      })
    }
  }, [currentUser, resetProfile])

  // 3. Setup mutations
  const updateProfileMutation = useMutation({
    mutationFn: (body: ProfileFormData) => {
      if (!currentUser?.userId) throw new Error("Không tìm thấy UserId")
      return UserService.updateUser({ id: currentUser.userId, body })
    },
    onSuccess: (res) => {
      if (res.success) {
        setProfileSuccess("Cập nhật thông tin hồ sơ thành công!")
        setProfileError(null)
        void queryClient.invalidateQueries({ queryKey: ["current-user"] })
      } else {
        setProfileError(res.message || "Cập nhật hồ sơ thất bại.")
        setProfileSuccess(null)
      }
    },
    onError: (err: unknown) => {
      setProfileError(serverMessage(err) || "Đã xảy ra lỗi khi kết nối hệ thống.")
      setProfileSuccess(null)
    }
  })

  const onUpdateProfile = (data: ProfileFormData) => {
    setProfileSuccess(null)
    setProfileError(null)
    updateProfileMutation.mutate(data)
  }

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto pb-10">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-96 lg:col-span-2 w-full rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!currentUser) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Không thể tải thông tin hồ sơ của bạn. Vui lòng đăng nhập lại.
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">Trang cá nhân</h2>
        <p className="text-sm text-muted-foreground">
          Xem thông tin cá nhân và quản lý thiết lập tài khoản của bạn.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Side: Profile Summary Card */}
        <Card className="overflow-hidden border border-border/80 shadow-md">
          <div className="h-28 bg-gradient-to-r from-primary/30 to-indigo-500/20 relative" />
          <CardContent className="pt-0 px-6 pb-6 relative text-center flex flex-col items-center">
            {/* Avatar block with border & hover zoom */}
            <div 
              role="button"
              tabIndex={0}
              onClick={() => !uploadingAvatar && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  if (!uploadingAvatar) fileInputRef.current?.click()
                }
              }}
              className="relative group -mt-14 h-24 w-24 rounded-full overflow-hidden border-4 border-card bg-muted flex items-center justify-center text-primary font-bold text-3xl shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer"
            >
              {currentUser.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt={currentUser.name} className="h-full w-full object-cover" />
              ) : (
                currentUser.name?.charAt(0).toUpperCase() || "A"
              )}

              {/* Upload overlay */}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-xs transition-opacity duration-300 select-none">
                {uploadingAvatar ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Camera className="h-5 w-5 mb-1" />
                    <span>Thay đổi</span>
                  </>
                )}
              </div>
            </div>

            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={handleAvatarChange} 
              disabled={uploadingAvatar}
            />

            <div className="mt-4">
              <h3 className="text-xl font-bold tracking-tight">{currentUser.name}</h3>
              <div className="flex items-center justify-center gap-1.5 mt-1 text-sm text-muted-foreground">
                <Shield className="h-3.5 w-3.5 text-primary" />
                <span className="font-semibold text-primary uppercase text-xs tracking-wider">
                  {roleLabel(claims)}
                </span>
              </div>
            </div>

            <div className="w-full border-t border-border/50 my-6" />

            <div className="w-full space-y-3.5 text-left text-sm">
              <div className="flex items-center gap-3 text-muted-foreground">
                <Mail className="h-4 w-4 shrink-0 text-muted-foreground/75" />
                <span className="truncate text-foreground font-medium">{currentUser.email}</span>
              </div>

              {currentUser.phoneNumber && (
                <div className="flex items-center gap-3 text-muted-foreground">
                  <Phone className="h-4 w-4 shrink-0 text-muted-foreground/75" />
                  <span className="text-foreground font-medium">{currentUser.phoneNumber}</span>
                </div>
              )}

              <div className="flex items-center gap-3 text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0 text-muted-foreground/75" />
                <span className="text-foreground">
                  Tham gia: <span className="font-semibold">{currentUser.createdAt ? new Date(currentUser.createdAt).toLocaleDateString('vi-VN') : "N/A"}</span>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Side: Tab Panel Form */}
        <div className="lg:col-span-2">
          <Tabs defaultValue="info" className="w-full">
            <TabsList className="mb-4 bg-muted/60 p-1 rounded-xl">
              <TabsTrigger value="info" className="rounded-lg gap-2 text-sm">
                <User className="h-4 w-4" />
                Thông tin cá nhân
              </TabsTrigger>
              <TabsTrigger value="security" className="rounded-lg gap-2 text-sm">
                <Lock className="h-4 w-4" />
                Đổi mật khẩu
              </TabsTrigger>
            </TabsList>

            {/* Profile Info Tab */}
            <TabsContent value="info" className="outline-none">
              <Card className="border border-border/80 shadow-md">
                <CardHeader>
                  <CardTitle className="text-lg">Cập nhật hồ sơ</CardTitle>
                  <CardDescription>
                    Thay đổi thông tin liên lạc và chi tiết hiển thị trong hồ sơ của bạn.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitProfile(onUpdateProfile)} className="space-y-4">
                    {profileSuccess && (
                      <Alert className="border-green-500/20 bg-green-500/5 text-green-600 dark:text-green-400">
                        <CheckCircle className="h-4 w-4 shrink-0" />
                        <AlertTitle>Thành công</AlertTitle>
                        <AlertDescription>{profileSuccess}</AlertDescription>
                      </Alert>
                    )}

                    {profileError && (
                      <Alert variant="destructive">
                        <AlertTitle>Lỗi cập nhật</AlertTitle>
                        <AlertDescription>{profileError}</AlertDescription>
                      </Alert>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Họ và tên</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                          <Input id="name" className="pl-9" {...registerProfile("name")} />
                        </div>
                        {profileErrors.name && (
                          <p className="text-xs text-destructive">{profileErrors.name.message}</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phoneNumber">Số điện thoại</Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                          <Input id="phoneNumber" className="pl-9" {...registerProfile("phoneNumber")} />
                        </div>
                        {profileErrors.phoneNumber && (
                          <p className="text-xs text-destructive">{profileErrors.phoneNumber.message}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="gender">Giới tính</Label>
                        <select
                          id="gender"
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          {...registerProfile("gender")}
                        >
                          <option value="MALE">Nam</option>
                          <option value="FEMALE">Nữ</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="emailRead">Email (Không thể thay đổi)</Label>
                        <div className="relative opacity-60">
                          <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                          <Input id="emailRead" className="pl-9 bg-muted cursor-not-allowed" value={currentUser.email} disabled />
                        </div>
                      </div>
                    </div>



                    <Button type="submit" disabled={updateProfileMutation.isPending} className="w-full md:w-auto">
                      {updateProfileMutation.isPending ? "Đang cập nhật..." : "Cập nhật hồ sơ"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Change Password Tab */}
            <TabsContent value="security" className="outline-none">
              <Card className="border border-border/80 shadow-md">
                <CardHeader>
                  <CardTitle className="text-lg">Thay đổi mật khẩu</CardTitle>
                  <CardDescription>
                    Mật khẩu đổi tại đây. Xác thực 2 lớp (TOTP) là bắt buộc với tài khoản quản trị.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Bấm nút dưới đây để đặt mật khẩu mới; các thiết bị khác sẽ bị đăng xuất. Với thao tác nhạy cảm, hệ thống sẽ hỏi lại mã 6 số từ ứng dụng xác thực (hiệu lực 15 phút).
                  </p>
                  <Button onClick={() => void changePassword("/profile")} className="w-full md:w-auto gap-2">
                    <KeyRound className="h-4 w-4" />
                    Đổi mật khẩu
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
