import { useId, useState } from "react";
import { intlFormat } from "date-fns";
import { ExternalLink, Plus } from "lucide-react";

import { StarButton } from "@/components/StarButton";
import { Button } from "@/components/ui/button";
import type { Pin } from "@/types";

export function PinDetail({ pin }: { pin: Pin }) {
  const titleId = useId();
  const [isLiked, setIsLiked] = useState(false);
  const mapQuery = encodeURIComponent(`${pin.latitude},${pin.longitude}`);
  const imageUrls = pin.images.filter(
    (image): image is string => typeof image === "string" && image.trim() !== "",
  );

  return (
    <article aria-labelledby={titleId} className="space-y-4 p-4">
      <header className="flex flex-wrap items-start gap-2">
        {pin.emoji && (
          <span aria-hidden="true" className="shrink-0 text-3xl">{pin.emoji}</span>
        )}
        <div className="min-w-0 flex-1 wrap-break-word">
          <h2 id={titleId} className="text-lg font-bold">{pin.title}</h2>
          <p className="text-sm text-muted-foreground">{pin.author.displayName}</p>
          {pin.publishedAt && (
            <time dateTime={pin.publishedAt} className="text-xs text-muted-foreground">
              {intlFormat(pin.publishedAt, { dateStyle: "medium" }, { locale: "ja-JP" })}
            </time>
          )}
        </div>
        <StarButton
          count={pin.likeCount + Number(isLiked)}
          isLiked={isLiked}
          onClick={() => setIsLiked((liked) => !liked)}
        />
      </header>

      {pin.body && <p className="font-diary whitespace-pre-wrap wrap-break-word">{pin.body}</p>}
      {imageUrls.map((url, index) => (
        <img
          key={`${index}-${url}`}
          src={url}
          alt={`${pin.title}の画像 ${index + 1}`}
          loading="lazy"
          className="w-full rounded-lg"
        />
      ))}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => console.log("旅行計画に追加", { pinId: pin.id })}
        >
          <Plus aria-hidden="true" />
          旅行計画に追加
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="地図アプリで開く（新しいタブ）"
            />
          }
        >
          <ExternalLink aria-hidden="true" />
          地図アプリで開く
        </Button>
      </div>
    </article>
  );
}
