export type PinStatus = "unprocessed" | "in_progress" | "done";

export interface ZumenPin {
  id: string;
  num: string;
  icon: string;
  status: PinStatus;
  category: string;
  location: string;
  comment: string;
  x: number; // 0-100 (%)
  y: number; // 0-100 (%)
  photoDataUrl?: string;
  createdAt: string;
}

export interface ZumenPageData {
  id: string;
  name: string;
  scaleDenominator: number;
  underlayDataUrl?: string;
  fabricJson?: string;
  pins: ZumenPin[];
}

export interface ZumenProjectState {
  version: number;
  koubanNo: string;
  projectName: string;
  activePageId: string;
  pages: ZumenPageData[];
  updatedAt: string;
}
