import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AiModelsApi, aiModelsError } from "../api/ai-models"
import { ModelsSection } from "../components/ModelsSection"
import { ProvidersSection } from "../components/ProvidersSection"

type Section = "providers" | "models"

/** Providers and models of the CozX assistant (cinx/assistant); a change applies from the next turn, no restart. */
export function AiModelsPage() {
  const [section, setSection] = React.useState<Section>("providers")

  const providers = useQuery({ queryKey: ["ai-models", "providers"], queryFn: AiModelsApi.providers })
  const models = useQuery({ queryKey: ["ai-models", "models"], queryFn: AiModelsApi.models })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight">Model AI</h2>
        <Tabs value={section} onValueChange={(v) => setSection(v as Section)}>
          <TabsList>
            <TabsTrigger value="providers">Nhà cung cấp</TabsTrigger>
            <TabsTrigger value="models">Model</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {section === "providers" ? (
        <ProvidersSection
          providers={providers.data ?? []}
          isLoading={providers.isLoading}
          loadError={providers.isError ? aiModelsError(providers.error) : null}
          onRetry={() => void providers.refetch()}
        />
      ) : (
        <ModelsSection
          models={models.data ?? []}
          providers={providers.data ?? []}
          isLoading={models.isLoading}
          loadError={models.isError ? aiModelsError(models.error) : null}
          onRetry={() => void models.refetch()}
        />
      )}
    </div>
  )
}
