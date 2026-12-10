import { useEffect, useId, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Uppy from "@uppy/core";
import { format, isValid, parseISO } from "date-fns";
import emojiRegex from "emoji-regex";
import EmojiPicker, { EmojiStyle } from "emoji-picker-react";
import { ArrowLeft, Ellipsis, Image } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { getPins } from "@/api/mock-api";
import { PanelPlanItinerary, type ActiveItineraryRow } from "@/components/PanelPlanItinerary";
import { StarButton } from "@/components/StarButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Pin, Plan, PlanItem } from "@/types";

const suggestedEmojis = [
  { emoji: "⛩️", label: "神社" }, { emoji: "🌳", label: "公園" },
  { emoji: "☕", label: "カフェ" }, { emoji: "📷", label: "写真" },
  { emoji: "🌸", label: "桜" }, { emoji: "🍜", label: "ラーメン" },
  { emoji: "🗼", label: "タワー" },
  { emoji: "🚃", label: "電車" }, { emoji: "🏖️", label: "ビーチ" },
];
const maxImageSize = 5 * 1024 * 1024;
const inputClass = "border-border bg-card";

const planSchema = z.object({
  title: z.string().trim().min(1, "旅行計画名を入力してください。"),
  body: z.string(),
  emoji: z.string().refine(
    (value) => emojiRegex().exec(value)?.[0] === value,
    "絵文字を1つ選んでください。",
  ),
});

type PlanFields = z.infer<typeof planSchema>;

export type PlanEditorSubmission = PlanFields & {
  planId: number | undefined;
  items: PlanItem[];
  newImages: Blob[];
  status: Plan["status"];
};

type PanelPlanEditorProps = {
  plan?: Plan;
  onBack: () => void;
  onSave?: (submission: PlanEditorSubmission) => void;
};

export function PanelPlanEditor(props: PanelPlanEditorProps) {
  return <PlanEditorForm key={props.plan?.id ?? "new"} {...props} />;
}

function PlanEditorForm({ plan, onBack, onSave }: PanelPlanEditorProps) {
  const formId = useId();
  const [items, setItems] = useState<PlanItem[]>(() =>
    [...(plan?.items ?? [])].sort((first, second) => first.position - second.position),
  );
  const [pinOptions, setPinOptions] = useState<Pin[]>();
  const [activeRow, setActiveRow] = useState<ActiveItineraryRow>(null);
  const [pinLoadFailed, setPinLoadFailed] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiPicker = useRef<HTMLDivElement>(null);
  const emojiPickerTrigger = useRef<HTMLButtonElement>(null);
  const [feedback, setFeedback] = useState("");
  const [isStarred, setIsStarred] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const [imageName, setImageName] = useState("");
  const [imageError, setImageError] = useState("");
  const [uppy] = useState(() => new Uppy({
    restrictions: {
      allowedFileTypes: ["image/*"],
      maxFileSize: maxImageSize,
      maxNumberOfFiles: 1,
    },
  }));

  const {
    register, handleSubmit, watch, setValue, formState: { errors },
  } = useForm<PlanFields>({
    resolver: zodResolver(planSchema),
    defaultValues: { title: plan?.title ?? "", body: plan?.body ?? "", emoji: plan?.emoji ?? "" },
  });
  const emoji = watch("emoji");
  const hasDraftPin = items.some((item) => item.type === "pin" && item.pin?.status === "draft");
  const publishedDate = plan?.publishedAt ? parseISO(plan.publishedAt) : null;
  const availablePins = pinOptions?.filter((pin) => plan?.status !== "published" || pin.status !== "draft");

  useEffect(() => {
    if (!showEmojiPicker) return;

    function closeOnOutsidePress(event: PointerEvent) {
      const path = event.composedPath();
      if (
        (emojiPicker.current && path.includes(emojiPicker.current)) ||
        (emojiPickerTrigger.current && path.includes(emojiPickerTrigger.current))
      ) return;

      setShowEmojiPicker(false);
    }

    document.addEventListener("pointerdown", closeOnOutsidePress, true);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress, true);
  }, [showEmojiPicker]);

  useEffect(() => {
    let active = true;
    getPins().then(
      (pins) => { if (active) setPinOptions(pins); },
      () => { if (active) setPinLoadFailed(true); },
    );
    return () => { active = false; };
  }, []);

  function chooseImage(file: File) {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name)) {
      setImageError("SVG以外の画像を選択してください。");
      return;
    }
    if (file.size > maxImageSize) {
      setImageError("5MB以下の画像を選択してください。");
      return;
    }

    const [previousImage] = uppy.getFiles();
    if (previousImage) uppy.removeFile(previousImage.id);
    uppy.addFile({ name: file.name, type: file.type, data: file });
    setImageName(file.name);
    setImageError("");
  }

  function save(status: Plan["status"]) {
    return handleSubmit((fields) => {
      if (activeRow !== null || (status === "published" && hasDraftPin)) return;
      const submission = {
        ...fields,
        planId: plan?.id,
        items: items.map((item, position) => ({ ...item, position })),
        newImages: uppy.getFiles().map((file) => file.data).filter((data) => data instanceof Blob),
        status,
      };
      onSave?.(submission);
      setFeedback(status === "draft" ? "下書き保存を確認しました（モック）。" : "公開を確認しました（モック）。");
    });
  }

  return (
    <section className="space-y-4 p-4" aria-labelledby={`${formId}-heading`}>
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label="戻る" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </Button>
          <h2 id={`${formId}-heading`} className="flex-1 text-lg font-semibold">
            {plan ? "旅行計画を編集" : "旅行計画を作成"}
          </h2>
          {plan && (
            <StarButton
              count={Number(isStarred)}
              isLiked={isStarred}
              onClick={() => setIsStarred((previous) => !previous)}
            />
          )}
        </div>
        {publishedDate && isValid(publishedDate) && (
          <p className="text-sm text-muted-foreground">公開日 {format(publishedDate, "yyyy/MM/dd")}</p>
        )}
      </header>

      <form className="space-y-4" noValidate onSubmit={save("published")}>
        <div className="space-y-1">
          <input
            ref={imageInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) chooseImage(file);
              event.currentTarget.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-24 w-full flex-col gap-1 rounded-xl border-dashed border-primary/35 bg-card px-3 py-2 whitespace-normal hover:border-primary hover:bg-card"
            onClick={() => imageInput.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const { files } = event.dataTransfer;
              if (files.length > 1) {
                setImageError("画像は1枚だけ選択してください。");
              } else if (files[0]) {
                chooseImage(files[0]);
              }
            }}
          >
            <Image aria-hidden="true" className="size-6 shrink-0 text-primary" />
            <span className="min-w-0 wrap-break-word">
              {imageName || (plan?.images.length ? "登録済みの画像を変更" : "クリックして画像を選択")}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              または、ここにドラッグ＆ドロップ（1枚・5MB以下）
            </span>
          </Button>
          {imageName && (
            <Button type="button" variant="ghost" size="sm" onClick={() => {
              const [file] = uppy.getFiles();
              if (file) uppy.removeFile(file.id);
              setImageName("");
              setImageError("");
            }}>
              選択を取り消す
            </Button>
          )}
          {imageError && <p role="alert" className="text-sm text-destructive">{imageError}</p>}
        </div>
        <div className="space-y-1">
          <label className="text-sm font-semibold" htmlFor={`${formId}-title`}>タイトル <span aria-hidden="true" className="text-destructive">*</span></label>
          <Input id={`${formId}-title`} required placeholder="旅行計画名を入力" className={`rounded-lg ${inputClass}`} aria-invalid={!!errors.title} {...register("title")} />
          {errors.title && <p role="alert" className="text-sm text-destructive">{errors.title.message}</p>}
        </div>
        <div className="space-y-2">
          <p id={`${formId}-emoji-label`} className="text-sm font-semibold">
            絵文字 <span aria-hidden="true" className="text-destructive">*</span>
            <span className="sr-only">（必須）</span>
          </p>
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-labelledby={`${formId}-emoji-label`}
            aria-describedby={errors.emoji ? `${formId}-emoji-error` : undefined}
          >
            {suggestedEmojis.map(({ emoji: option, label }) => (
              <Button
                key={option}
                type="button"
                variant="outline"
                size="icon"
                aria-label={label}
                aria-pressed={emoji === option}
                className="h-9 w-10 rounded-full bg-card text-base aria-pressed:border-primary aria-pressed:bg-primary/10"
                onClick={() => setValue("emoji", option, { shouldValidate: true })}
              >
                {option}
              </Button>
            ))}
            {emoji && !suggestedEmojis.some(({ emoji: option }) => option === emoji) && (
              <span className="px-1 text-lg" aria-label="選択中の絵文字">{emoji}</span>
            )}
            <Button ref={emojiPickerTrigger} type="button" variant="outline" size="icon" className="h-9 w-10 rounded-full bg-card" aria-label="その他の絵文字" aria-expanded={showEmojiPicker} onClick={() => setShowEmojiPicker((open) => !open)}>
              <Ellipsis aria-hidden="true" />
            </Button>
          </div>
          {showEmojiPicker && (
            <div ref={emojiPicker}>
              <EmojiPicker
                emojiStyle={EmojiStyle.NATIVE}
                width="100%"
                height={320}
                onEmojiClick={({ emoji: selected }) => {
                  setValue("emoji", selected, { shouldValidate: true });
                  setShowEmojiPicker(false);
                }}
              />
            </div>
          )}
          {errors.emoji && <p id={`${formId}-emoji-error`} role="alert" className="text-sm text-destructive">{errors.emoji.message}</p>}
        </div>
        <div className="space-y-1">
          <label className="text-sm font-semibold" htmlFor={`${formId}-body`}>説明</label>
          <Textarea id={`${formId}-body`} rows={3} placeholder="旅行の概要や見どころを入力" className={`rounded-lg ${inputClass}`} {...register("body")} />
        </div>

        <PanelPlanItinerary
          items={items}
          pins={availablePins ?? []}
          activeRow={activeRow}
          onActiveRowChange={setActiveRow}
          onItemsChange={setItems}
        />
        {pinLoadFailed && <p role="alert" className="text-sm text-destructive">ピンを読み込めませんでした。予定名は自由に入力できます。</p>}
        {!pinOptions && !pinLoadFailed && <p role="status" className="text-sm">ピンを読み込み中…</p>}

        {hasDraftPin && <p className="text-sm text-muted-foreground">下書きのピンを含む旅行計画は公開できません。</p>}
        <div className="flex flex-wrap gap-2">
          {plan?.status !== "published" && (
            <Button type="button" variant="outline" disabled={activeRow !== null} onClick={save("draft")}>下書き保存</Button>
          )}
          <Button type="submit" disabled={hasDraftPin || activeRow !== null}>{plan?.status === "published" ? "変更を保存" : "公開"}</Button>
        </div>
        {activeRow !== null && <p className="text-xs text-muted-foreground">行程の変更を反映してから旅行計画を保存できます。</p>}
        {feedback && <p role="status" className="text-sm">{feedback}</p>}
      </form>
    </section>
  );
}
