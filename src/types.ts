export interface PublicUser {
  id: number;
  handle: string;
  displayName: string;
}

export interface Pin {
  id: number;
  title: string;
  body: string;
  emoji: string;
  latitude: number;
  longitude: number;
  status: "draft" | "published";
  publishedAt: string | null;
  images: unknown[];
  likeCount: number;
  author: PublicUser;
}

export type PlanItemCategory = "transport" | "meal" | "sightseeing" | "activity" | "break" | "lodging";

interface PlanItemBase {
  id: number;
  position: number;
  durationMinutes: number | null;
  category?: PlanItemCategory;
  startTime?: string;
  endTime?: string;
}

export interface PlanPinItem extends PlanItemBase {
  type: "pin";
  title?: string;
  pin: Pin | null;
}

export interface PlanMomentItem extends PlanItemBase {
  type: "moment";
  title: string;
}

export type PlanItem = PlanPinItem | PlanMomentItem;

export interface Plan {
  id: number;
  title: string;
  body: string;
  emoji: string;
  status: "draft" | "published";
  publishedAt: string | null;
  images: unknown[];
  author: PublicUser;
  items: PlanItem[];
}

export interface ApiClient {
  getPins(): Promise<Pin[]>;
  getPlans(): Promise<Plan[]>;
}
