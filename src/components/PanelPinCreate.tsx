import { useEffect, useId, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Uppy from "@uppy/core";
import emojiRegex from "emoji-regex";
import EmojiPicker, { EmojiStyle } from "emoji-picker-react";
import { ArrowDown, ArrowLeft, ArrowUp, ImagePlus, MapPin, SmilePlus, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Pin } from "@/types";

const maxImageSize = 5 * 1024 * 1024;
const maxImages = 3;

const pinFieldsSchema = z.object({
  title: z.string().trim().min(1, "タイトルを入力してください。"),
  body: z.string(),
  emoji: z.string().refine(
    (value) => !value || emojiRegex().exec(value)?.[0] === value,
    "絵文字を1つ選んでください。",
  ),
});
const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

type PinFields = z.infer<typeof pinFieldsSchema>;
type Coordinates = Pick<Pin, "latitude" | "longitude">;

export type PinCreateSubmission = PinFields & Coordinates & {
  status: Pin["status"];
  images: File[];
};

type PanelPinCreateProps = {
  coordinates?: Coordinates;
  onBack: () => void;
  onSelectLocation?: () => void;
  onSave?: (pin: PinCreateSubmission) => void | Promise<void>;
};

type SelectedImage = { id: string; file: File };

export function PanelPinCreate({ coordinates, onBack, onSelectLocation, onSave }: PanelPinCreateProps) {
  const id = useId();
  const imageInput = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [imageError, setImageError] = useState("");
  const [submittedWithoutLocation, setSubmittedWithoutLocation] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [uppy] = useState(() => new Uppy({
    restrictions: { allowedFileTypes: ["image/*"], maxFileSize: maxImageSize, maxNumberOfFiles: maxImages },
  }));
  const { register, watch, setValue, handleSubmit, formState: { errors, isSubmitting } } = useForm<PinFields>({
    resolver: zodResolver(pinFieldsSchema),
    defaultValues: { title: "", body: "", emoji: "" },
  });
  const emoji = watch("emoji");
  const location = coordinatesSchema.safeParse(coordinates);

  function addImages(files: FileList) {
    const added: SelectedImage[] = [];
    const problems: string[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || /\.svgz?$/i.test(file.name)) {
        problems.push("SVG以外の画像を選んでください。");
      } else if (file.size > maxImageSize) {
        problems.push("画像は1枚につき5MBまでです。");
      } else if (uppy.getFiles().length >= maxImages) {
        problems.push("画像は3枚まで追加できます。");
      } else {
        try {
          const fileId = uppy.addFile({ name: file.name, type: file.type, data: file });
          added.push({ id: fileId, file });
        } catch {
          problems.push(`${file.name}を追加できませんでした。`);
        }
      }
    }
    setImages((previous) => [...previous, ...added]);
    setImageError([...new Set(problems)].join(" "));
  }

  function moveImage(index: number, offset: number) {
    setImages((previous) => {
      const next = [...previous];
      const destination = index + offset;
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  }

  function submit(status: Pin["status"]) {
    return handleSubmit(async (fields) => {
      if (!location.success) {
        setSubmittedWithoutLocation(true);
        setMessage({ text: "場所を選んでから保存してください。", error: true });
        return;
      }
      setMessage(undefined);
      try {
        await onSave?.({ ...fields, ...location.data, status, images: images.map(({ file }) => file) });
        const action = status === "draft" ? "下書き保存" : "公開";
        setMessage({ text: onSave ? `${action}しました。` : `${action}を確認しました（モック）。`, error: false });
      } catch {
        setMessage({ text: "ピンを保存できませんでした。もう一度お試しください。", error: true });
      }
    }, () => {
      setSubmittedWithoutLocation(!location.success);
      setMessage({
        text: location.success ? "入力欄のエラーを確認してください。" : "入力欄のエラーを確認し、場所を選んでください。",
        error: true,
      });
    });
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon" aria-label="戻る" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </Button>
        <h2 id={`${id}-heading`} className="text-lg font-semibold">ピンを作成</h2>
      </header>

      <form noValidate onSubmit={submit("published")} className="space-y-4">
        <div className="space-y-1">
          <label htmlFor={`${id}-title`} className="text-sm font-semibold">
            タイトル <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <Input id={`${id}-title`} required placeholder="ピンのタイトルを入力" aria-invalid={!!errors.title}
            aria-describedby={errors.title ? `${id}-title-error` : undefined}
            className="rounded-lg border-border bg-card" {...register("title")} />
          {errors.title && <p id={`${id}-title-error`} role="alert" className="text-xs text-destructive">{errors.title.message}</p>}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold">絵文字</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" aria-expanded={emojiPickerOpen} onClick={() => setEmojiPickerOpen((open) => !open)}>
              {emoji || <SmilePlus aria-hidden="true" />} 絵文字を選択
            </Button>
            {emoji && <Button type="button" variant="ghost" onClick={() => setValue("emoji", "", { shouldValidate: true })}>解除</Button>}
          </div>
          {emojiPickerOpen && (
            <EmojiPicker emojiStyle={EmojiStyle.NATIVE} width="100%" height={300} onEmojiClick={({ emoji: selected }) => {
              setValue("emoji", selected, { shouldValidate: true });
              setEmojiPickerOpen(false);
            }} />
          )}
          {errors.emoji && <p role="alert" className="text-xs text-destructive">{errors.emoji.message}</p>}
        </div>

        <div className="space-y-1">
          <label htmlFor={`${id}-body`} className="text-sm font-semibold">本文</label>
          <Textarea id={`${id}-body`} rows={3} placeholder="場所の紹介や思い出を入力" className="rounded-lg border-border bg-card" {...register("body")} />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">場所 <span className="text-destructive">必須</span></legend>
          <p className="flex items-start gap-2 rounded-lg bg-muted p-2 text-sm text-muted-foreground">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            {location.success
              ? `緯度 ${location.data.latitude.toFixed(5)}・経度 ${location.data.longitude.toFixed(5)}`
              : "地図でピンを置く場所を選んでください。"}
          </p>
          {onSelectLocation && <Button type="button" variant="outline" onClick={onSelectLocation}>場所を選ぶ</Button>}
          {submittedWithoutLocation && !location.success && (
            <p role="alert" className="text-xs text-destructive">保存するには場所を選んでください。</p>
          )}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">画像</legend>
          <input type="file" ref={imageInput} accept="image/*" multiple hidden onChange={(event) => {
            const { files } = event.currentTarget;
            if (files?.length) addImages(files);
            event.currentTarget.value = "";
          }} />
          <Button type="button" variant="outline" className="h-auto min-h-16 w-full flex-col rounded-lg border-dashed whitespace-normal"
            disabled={images.length >= maxImages}
            onClick={() => imageInput.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addImages(event.dataTransfer.files);
            }}
          >
            <ImagePlus aria-hidden="true" className="text-primary" />
            画像を追加（{images.length}/{maxImages}）
            <span className="text-xs font-normal text-muted-foreground">クリックまたはドロップ・1枚5MBまで</span>
          </Button>
          {imageError && <p role="alert" className="text-xs text-destructive">{imageError}</p>}
          {images.length > 0 && (
            <ol className="space-y-2">
              {images.map(({ id: fileId, file }, index) => (
                <li key={fileId} className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
                  <PinImageThumbnail file={file} />
                  <span className="min-w-0 flex-1 truncate text-xs" title={file.name}>{file.name}</span>
                  <div className="flex shrink-0 gap-0.5">
                    <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} aria-label={`${file.name}を前へ`} onClick={() => moveImage(index, -1)}><ArrowUp aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={index === images.length - 1} aria-label={`${file.name}を後ろへ`} onClick={() => moveImage(index, 1)}><ArrowDown aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`${file.name}を削除`} onClick={() => {
                      uppy.removeFile(fileId);
                      setImages((previous) => previous.filter(({ id: imageId }) => imageId !== fileId));
                      setImageError("");
                    }}><Trash2 aria-hidden="true" /></Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={submit("draft")}>下書き保存</Button>
          <Button type="submit" disabled={isSubmitting}>公開</Button>
        </div>
        {message && <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-destructive" : "text-muted-foreground"}`}>{message.text}</p>}
      </form>
    </section>
  );
}

function PinImageThumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return url && <img src={url} alt="" className="size-9 rounded object-cover" />;
}
