import * as React from "react"
import type { PolicyDetailResponse, PolicySectionRequest } from "@/types"

export interface PolicyFields {
  title: string
  slug: string
  policyType: "PRIVACY" | "TERMS" | "REFUND" | "COOKIE" | "GENERAL"
  summary: string
  effectiveAt: string
  displayOrder: number
}

const EMPTY: PolicyFields = { title: "", slug: "", policyType: "GENERAL", summary: "", effectiveAt: "", displayOrder: 0 }

/** Field and section state of the create and edit policy forms, with the section list operations. */
export function usePolicyForm() {
  const [fields, setFields] = React.useState<PolicyFields>(EMPTY)
  const [sections, setSections] = React.useState<PolicySectionRequest[]>([])

  const setField = React.useCallback(<K extends keyof PolicyFields>(key: K, value: PolicyFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }))
  }, [])

  const reset = React.useCallback(() => {
    setFields(EMPTY)
    setSections([])
  }, [])

  const load = React.useCallback((p: PolicyDetailResponse) => {
    setFields({
      title: p.title || "",
      slug: p.slug || "",
      policyType: p.policyType || "GENERAL",
      summary: p.summary || "",
      effectiveAt: p.effectiveAt ? p.effectiveAt.substring(0, 16) : "",
      displayOrder: p.displayOrder ?? 0,
    })
    setSections(p.sections?.map((s) => ({
      heading: s.heading || "",
      anchor: s.anchor || "",
      bodyMarkdown: s.bodyMarkdown || "",
      orderIndex: s.orderIndex ?? 0,
    })) || [])
  }, [])

  const addSection = () => {
    setSections((prev) => [...prev, { heading: "", anchor: "", bodyMarkdown: "", orderIndex: prev.length + 1 }])
  }

  const removeSection = (index: number) => {
    setSections((prev) => prev.filter((_, i) => i !== index).map((s, i) => ({ ...s, orderIndex: i + 1 })))
  }

  const updateSectionField = (index: number, field: keyof PolicySectionRequest, value: string) => {
    setSections((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)))
  }

  const moveSection = (index: number, direction: "up" | "down") => {
    setSections((prev) => {
      const targetIndex = direction === "up" ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= prev.length) return prev
      const list = [...prev]
      const temp = list[index]
      list[index] = list[targetIndex]
      list[targetIndex] = temp
      return list.map((s, i) => ({ ...s, orderIndex: i + 1 }))
    })
  }

  return { fields, sections, setField, reset, load, addSection, removeSection, updateSectionField, moveSection }
}

export type PolicyForm = ReturnType<typeof usePolicyForm>
