import { useEffect, useState, type ReactNode } from "react";
import { useOutletContext } from "react-router";

import { getPins } from "@/api/mock-api";
import type { AppLayoutOutletContext } from "@/components/AppLayout";
import { MapDetailEmpty } from "@/components/PanelEmpty";
import { MapDetailPanel } from "@/components/MapDetailPanel";
import { MapWorkspace } from "@/components/MapWorkspace";
import { PinDetail } from "@/components/PinDetail";
import { Button } from "@/components/ui/button";
import type { Pin } from "@/types";

type TopPageProps = {
  map?: ReactNode;
  detail?: ReactNode;
  selectedPinId?: number;
};

type PinState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; pin: Pin | undefined };

function SelectedPinDetail({ pinId }: { pinId: number }) {
  const [state, setState] = useState<PinState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getPins().then(
      (pins) => {
        if (active) setState({ status: "ready", pin: pins.find((pin) => pin.id === pinId) });
      },
      () => {
        if (active) setState({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [pinId, attempt]);

  if (state.status === "loading") {
    return <p role="status" className="p-4">読み込み中…</p>;
  }

  if (state.status === "error") {
    return (
      <div className="space-y-2 p-4">
        <p role="alert" className="text-destructive">ピンを読み込めませんでした。</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setState({ status: "loading" });
            setAttempt((previous) => previous + 1);
          }}
        >
          再試行
        </Button>
      </div>
    );
  }

  return state.pin
    ? <PinDetail key={state.pin.id} pin={state.pin} />
    : <p className="p-4">ピンが見つかりません。</p>;
}

export default function TopPage({ map, detail, selectedPinId }: TopPageProps) {
  const { onCreatePost, onCreatePlan } = useOutletContext<AppLayoutOutletContext>();
  const pinPanel = selectedPinId === undefined
    ? <MapDetailEmpty onCreatePost={onCreatePost} onCreatePlan={onCreatePlan} />
    : <SelectedPinDetail key={selectedPinId} pinId={selectedPinId} />;

  return (
    <MapWorkspace map={map}>
      <MapDetailPanel>{detail ?? pinPanel}</MapDetailPanel>
    </MapWorkspace>
  );
}
