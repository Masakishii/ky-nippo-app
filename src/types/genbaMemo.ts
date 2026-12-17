export type StickyColor = "yellow" | "red" | "blue" | "green";
export type StickyStatus = "未対応" | "確認中" | "完了";
export type DeviceViewMode = "auto" | "mobile" | "tablet" | "pc";
export type ActiveStageTool = "sticky" | "pen" | "mamezu";

export interface GenbaStickyNote {
  id: string;
  x: number;
  y: number;
  color: StickyColor;
  status: StickyStatus;
  title: string;
  body: string;
  assignee: string;
  category: string;
  updatedAt: string;
  synced: boolean;
  photoId: string | null;
  yachoRef: string;
}

export interface GenbaPhotoPin {
  id: string;
  x: number;
  y: number;
  title: string;
  time: string;
  category: string;
  note: string;
  imageDataUrl?: string;
  synced: boolean;
  color: string;
}

export interface GenbaChatMessage {
  id: string;
  sender: string;
  role: string;
  time: string;
  text: string;
}

export interface GenbaTimelineEntry {
  id: string;
  time: string;
  actor: string;
  summary: string;
  accent: "amber" | "sky" | "emerald";
}

export interface GenbaInkStroke {
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

export interface GenbaMamezuStamp {
  id: string;
  x: number;
  y: number;
  width: number;
  title: string;
  pngDataUrl: string;
  jsonData: string;
}

export interface GenbaLayerVisibility {
  base: boolean;
  ink: boolean;
  stickies: boolean;
  photos: boolean;
  stamps: boolean;
}

export interface GenbaMemoProject {
  format: "genba-memo-interchange-v2";
  id: string;
  koubanNo: string;
  siteName: string;
  drawingTitle: string;
  drawingRevision: string;
  backgroundDataUrl?: string;
  stickies: GenbaStickyNote[];
  photos: GenbaPhotoPin[];
  chats: GenbaChatMessage[];
  timeline: GenbaTimelineEntry[];
  strokes: GenbaInkStroke[];
  stamps: GenbaMamezuStamp[];
  updatedAt: string;
}
