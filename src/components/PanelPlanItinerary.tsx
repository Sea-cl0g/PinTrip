import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { move } from "@dnd-kit/helpers";
import { DragDropProvider } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import {
  BedDouble, CalendarClock, ChevronDown, ChevronUp, Coffee, GripVertical,
  Landmark, MapPin, Plus, Ticket, TrainFront, Trash2, Utensils,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import type { Pin, PlanItem, PlanItemCategory } from "@/types";

const categories = {
  transport: { label: "移動", icon: TrainFront, badgeClass: "bg-sky-100 text-sky-900" },
  meal: { label: "食事", icon: Utensils, badgeClass: "bg-orange-100 text-orange-900" },
  sightseeing: { label: "観光", icon: Landmark, badgeClass: "bg-emerald-100 text-emerald-900" },
  activity: { label: "体験", icon: Ticket, badgeClass: "bg-violet-100 text-violet-900" },
  break: { label: "休憩", icon: Coffee, badgeClass: "bg-amber-100 text-amber-900" },
  lodging: { label: "宿泊", icon: BedDouble, badgeClass: "bg-rose-100 text-rose-900" },
} satisfies Record<PlanItemCategory, { label: string; icon: typeof TrainFront; badgeClass: string }>;

const fieldClass = "border-border bg-card";
const placeholder = "予定名を入力・ピンを検索";

export type ActiveItineraryRow = number | "new" | null;

type PanelPlanItineraryProps = {
  items: PlanItem[];
  pins: Pin[];
  activeRow: ActiveItineraryRow;
  onActiveRowChange: (row: ActiveItineraryRow) => void;
  onItemsChange: (update: (previous: PlanItem[]) => PlanItem[]) => void;
};

function itemTitle(item: PlanItem) {
  return item.title ?? (item.type === "pin" ? item.pin?.title : undefined) ?? "ピンが見つかりません";
}

function minutesSinceMidnight(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function TimeField({ label, value, initialPickerTime, onChange }: {
  label: string;
  value: string;
  initialPickerTime?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-24 flex-1 text-xs text-muted-foreground">
      {label}
      <Input
        type="time"
        className={`mt-1 cursor-pointer ${fieldClass}`}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        onClick={(event) => {
          const input = event.currentTarget;
          if (!value && initialPickerTime) {
            // The native picker reads the input value when it opens.
            flushSync(() => onChange(initialPickerTime));
          }
          if (typeof input.showPicker !== "function") return;

          try {
            input.showPicker();
            event.preventDefault();
          } catch {
            // Browsers that restrict showPicker can still use the native input.
          }
        }}
      />
    </label>
  );
}

export function PanelPlanItinerary({ items, pins, activeRow, onActiveRowChange, onItemsChange }: PanelPlanItineraryProps) {
  const headingId = useId();
  const closeRow = () => onActiveRowChange(null);

  return (
    <section aria-labelledby={headingId} className="space-y-3 border-t pt-4">
      <h3 id={headingId} className="border-l-4 border-primary pl-2 text-base font-semibold">行程</h3>
      {items.length > 1 && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          左の <GripVertical aria-hidden="true" className="size-4 shrink-0" /> をドラッグして並べ替え
        </p>
      )}
      <DragDropProvider onDragEnd={(event) => {
        if (!event.canceled) onItemsChange((previous) => move(previous, event));
      }}>
        <ol className="space-y-2">
          {items.map((item, index) => (
            <ItineraryRow
              key={item.id}
              item={item}
              index={index}
              pins={pins}
              previousEndTime={items[index - 1]?.endTime}
              expanded={activeRow === item.id}
              anotherRowOpen={activeRow !== null && activeRow !== item.id}
              onToggle={() => onActiveRowChange(activeRow === item.id ? null : item.id)}
              onRemove={() => {
                onItemsChange((previous) => previous.filter(({ id }) => id !== item.id));
                if (activeRow === item.id) closeRow();
              }}
              onApply={(updated) => {
                onItemsChange((previous) => previous.map((entry) => entry.id === item.id ? updated : entry));
                closeRow();
              }}
            />
          ))}
        </ol>
      </DragDropProvider>

      {activeRow === "new" ? (
        <div className="rounded-lg border border-primary/60 bg-primary/5 p-3">
          <ItineraryEntryEditor pins={pins} previousEndTime={items.at(-1)?.endTime} onCancel={closeRow} onApply={(item) => {
            onItemsChange((previous) => [
              ...previous,
              { ...item, id: Math.min(0, ...previous.map(({ id }) => id)) - 1, position: previous.length },
            ]);
            closeRow();
          }} />
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={activeRow !== null}
          className="h-auto min-h-10 w-full justify-start rounded-lg border-primary/55 px-2 whitespace-normal"
          onClick={() => onActiveRowChange("new")}
        >
          <Plus aria-hidden="true" className="shrink-0 text-primary" />
          <span className="min-w-0 flex-1 text-left">{placeholder}</span>
          <ChevronDown aria-hidden="true" className="shrink-0" />
        </Button>
      )}
    </section>
  );
}

function ItineraryRow({ item, index, pins, previousEndTime, expanded, anotherRowOpen, onToggle, onApply, onRemove }: {
  item: PlanItem;
  index: number;
  pins: Pin[];
  previousEndTime?: string;
  expanded: boolean;
  anotherRowOpen: boolean;
  onToggle: () => void;
  onApply: (item: PlanItem) => void;
  onRemove: () => void;
}) {
  const { ref, handleRef } = useSortable({ id: item.id, index });
  const editorId = useId();
  const title = itemTitle(item);
  const category = item.category && categories[item.category];
  const Icon = category?.icon ?? (item.type === "pin" ? MapPin : CalendarClock);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const timeRange = item.startTime || item.endTime
    ? `${item.startTime ?? "—"}〜${item.endTime ?? "—"}`
    : undefined;

  return (
    <li ref={ref} className={`rounded-lg border ${expanded ? "border-primary/60 bg-primary/5" : "bg-card"}`}>
      <div className="flex items-center gap-0.5 p-1">
        <Button ref={handleRef} type="button" variant="ghost" size="icon-sm" className="shrink-0 cursor-grab touch-none rounded-md text-muted-foreground hover:bg-primary/10 active:cursor-grabbing" aria-label={`${title}を並べ替える`}>
          <GripVertical aria-hidden="true" />
        </Button>
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1.5 text-left enabled:hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring" aria-expanded={expanded} aria-controls={expanded ? editorId : undefined} disabled={anotherRowOpen} onClick={onToggle}>
          <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="min-w-0 text-sm font-semibold wrap-break-word">{title}</span>
              {category && (
                <span className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${category.badgeClass}`}>
                  {category.label}
                </span>
              )}
            </span>
            {(timeRange || item.durationMinutes !== null) && (
              <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground tabular-nums">
                {timeRange && <span>{timeRange}</span>}
                {item.durationMinutes !== null && <span>{item.durationMinutes}分</span>}
              </span>
            )}
          </span>
          <Chevron aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </button>
        <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:text-destructive" aria-label={`${title}を削除`} onClick={onRemove}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {expanded && (
        <div id={editorId} className="border-t border-primary/20 p-3">
          <ItineraryEntryEditor item={item} pins={pins} previousEndTime={previousEndTime} onCancel={onToggle} onApply={onApply} />
        </div>
      )}
    </li>
  );
}

function ItineraryEntryEditor({ item, pins, previousEndTime, onApply, onCancel }: {
  item?: PlanItem;
  pins: Pin[];
  previousEndTime?: string;
  onApply: (item: PlanItem) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(item ? itemTitle(item) : "");
  const [pin, setPin] = useState<Pin | null | undefined>(item?.type === "pin" ? item.pin : undefined);
  const [category, setCategory] = useState<PlanItemCategory | "">(item?.category ?? "");
  const [startTime, setStartTime] = useState(item?.startTime ?? previousEndTime ?? "");
  const [endTime, setEndTime] = useState(item?.endTime ?? "");
  const [manualDuration, setManualDuration] = useState<number | null>(
    item?.startTime && item.endTime ? null : item?.durationMinutes ?? null,
  );
  const hasTimeRange = !!(startTime && endTime);
  const crossesMidnight = hasTimeRange && endTime < startTime;
  const duration = hasTimeRange
    ? minutesSinceMidnight(endTime) - minutesSinceMidnight(startTime) + (crossesMidnight ? 1440 : 0)
    : manualDuration;

  function changeStartTime(value: string) {
    setStartTime(value);
    setEndTime(value);
  }

  function setEndTimeAfter(minutes: number) {
    const end = (minutesSinceMidnight(startTime) + minutes) % 1440;
    const hours = String(Math.floor(end / 60)).padStart(2, "0");
    const remainder = String(end % 60).padStart(2, "0");
    setEndTime(`${hours}:${remainder}`);
  }

  function apply() {
    const title = name.trim();
    if (!title) return;
    const fields = {
      id: item?.id ?? 0,
      position: item?.position ?? 0,
      durationMinutes: duration,
      category: category || undefined,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
    };
    if (pin !== undefined) {
      const isDefaultTitle = title === pin?.title || (!pin && item && !item.title && title === itemTitle(item));
      onApply({ ...fields, type: "pin", pin, title: isDefaultTitle ? undefined : title });
    } else {
      onApply({ ...fields, type: "moment", title });
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label className="text-xs font-medium" htmlFor={`${id}-name`}>予定名</label>
        <Combobox<Pin>
          defaultOpen={!item}
          items={pins}
          itemToStringLabel={(option) => option.title}
          itemToStringValue={(option) => String(option.id)}
          inputValue={name}
          value={pin ?? null}
          onInputValueChange={(value, details) => {
            if (details.reason === "input-change") {
              setName(value);
            }
          }}
          onValueChange={(value) => {
            if (value) {
              setPin(value);
              setName(value.title);
            }
          }}
        >
          <ComboboxInput id={`${id}-name`} autoFocus showTrigger={false} className={`w-full ${fieldClass}`} placeholder={placeholder} />
          <ComboboxContent>
            <ComboboxEmpty>入力した名前で予定を追加できます。</ComboboxEmpty>
            <ComboboxList>
              {(option: Pin) => (
                <ComboboxItem key={option.id} value={option}>
                  <MapPin aria-hidden="true" />{option.title}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        {pin !== undefined && (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{pin ? `選択中のピン：${pin.title}` : "ピンが見つかりません"}</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => {
              setPin(undefined);
              if (!pin && item && !item.title && name === itemTitle(item)) setName("");
            }}>ピンとの連携を外す</Button>
          </div>
        )}
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium" htmlFor={`${id}-category`}>カテゴリ（任意）</label>
        <select id={`${id}-category`} className={`block h-9 w-full rounded-lg border px-2 text-sm ${fieldClass}`} value={category}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setCategory(Object.hasOwn(categories, value) ? value as PlanItemCategory : "");
          }}
        >
          <option value="">指定なし</option>
          {Object.entries(categories).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <fieldset className="space-y-1">
        <legend className="text-xs font-medium">時刻（任意）</legend>
        <div className="flex flex-wrap gap-2">
          <TimeField label="開始" value={startTime} onChange={changeStartTime} />
          <TimeField
            label="終了"
            value={endTime}
            initialPickerTime={startTime}
            onChange={setEndTime}
          />
        </div>
        {previousEndTime && startTime !== previousEndTime && (
          <Button type="button" size="xs" variant="outline" onClick={() => changeStartTime(previousEndTime)}>
            前の予定の終了時刻を使う（{previousEndTime}）
          </Button>
        )}
        {startTime && (
          <div role="group" aria-label="開始時刻から終了時刻を設定" className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs text-muted-foreground">開始から</span>
            {[15, 30, 45, 60].map((minutes) => (
              <Button key={minutes} type="button" size="xs" variant="outline" onClick={() => setEndTimeAfter(minutes)}>
                {minutes}分後
              </Button>
            ))}
          </div>
        )}
      </fieldset>

      {hasTimeRange ? (
        <p className="text-sm tabular-nums">所要時間 <output>{duration}分{crossesMidnight ? "（翌日まで）" : ""}</output></p>
      ) : (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          所要時間
          <Input type="number" min={0} step={1} className={`h-8 w-16 px-2 ${fieldClass}`} value={manualDuration ?? ""}
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber;
              setManualDuration(Number.isFinite(value) && value >= 0 ? value : null);
            }}
          />
          分
        </label>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>キャンセル</Button>
        <Button type="button" disabled={!name.trim()} onClick={apply}>{item ? "反映" : "行程に追加"}</Button>
      </div>
    </div>
  );
}
