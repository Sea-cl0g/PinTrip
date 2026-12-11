import { useState } from "react";

import { PanelPlanEditor, type PlanEditorSubmission } from "@/components/PanelPlanEditor";
import { PanelPlanList } from "@/components/PanelPlanList";
import TopPage from "@/pages/TopPage";
import type { Plan, PublicUser } from "@/types";

// The mock API has no session, so use the author of the Kyoto sample plan.
const mockAuthor: PublicUser = { id: 1, handle: "sample_sora", displayName: "そら（サンプル）" };

type PlanView = { kind: "list" } | { kind: "create" } | { kind: "edit"; plan: Plan };

export default function PlansPage() {
  const [view, setView] = useState<PlanView>({ kind: "list" });
  const [savedPlans, setSavedPlans] = useState<Plan[]>([]);
  const [saveMessage, setSaveMessage] = useState("");
  const showList = () => setView({ kind: "list" });

  function savePlan(submission: PlanEditorSubmission) {
    const existing = view.kind === "edit" ? view.plan : undefined;
    const { title, body, emoji, items, status, newImages } = submission;
    const publishedAt = status === "published" ? existing?.publishedAt ?? new Date().toISOString() : null;

    setSavedPlans((previous) => {
      const plan: Plan = {
        id: existing?.id ?? Math.min(0, ...previous.map(({ id }) => id)) - 1,
        author: existing?.author ?? mockAuthor,
        title,
        body,
        emoji,
        items,
        status,
        publishedAt,
        images: newImages.length > 0 ? newImages : existing?.images ?? [],
      };
      return [plan, ...previous.filter(({ id }) => id !== plan.id)];
    });
    setSaveMessage(status === "draft" ? "下書きを保存しました（モック）。" : "旅行計画を保存しました（モック）。");
    showList();
  }

  return (
    <TopPage
      detail={
        <>
          <div hidden={view.kind !== "list"}>
            {saveMessage && <p role="status" className="px-4 pt-4 text-sm text-muted-foreground">{saveMessage}</p>}
            <PanelPlanList
              currentUserId={mockAuthor.id}
              onCreatePlan={() => {
                setSaveMessage("");
                setView({ kind: "create" });
              }}
              onSelectPlan={(plan) => {
                setSaveMessage("");
                setView({ kind: "edit", plan });
              }}
              savedPlans={savedPlans}
            />
          </div>
          {view.kind !== "list" && (
            <PanelPlanEditor
              plan={view.kind === "edit" ? view.plan : undefined}
              onBack={showList}
              onSave={savePlan}
            />
          )}
        </>
      }
    />
  );
}
