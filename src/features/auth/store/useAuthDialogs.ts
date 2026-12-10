import { create } from 'zustand'

interface AuthDialogsState {
  stepUpOpen: boolean
  passwordOpen: boolean
  setStepUpOpen: (open: boolean) => void
  setPasswordOpen: (open: boolean) => void
}

/** Which account dialogs are open; they are mounted once at the router root (AuthDialogs). */
export const useAuthDialogs = create<AuthDialogsState>()((set) => ({
  stepUpOpen: false,
  passwordOpen: false,
  setStepUpOpen: (stepUpOpen) => set({ stepUpOpen }),
  setPasswordOpen: (passwordOpen) => set({ passwordOpen }),
}))
