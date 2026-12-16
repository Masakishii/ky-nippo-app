import type { MamezuToolId } from "./constants";

export interface MamezuPoint {
  x: number;
  y: number;
}

export interface MamezuObject {
  id?: string;
  type: string;
  color?: string;
  width?: number;
  lineStyle?: string;
  dashPattern?: string;
  fill?: boolean;
  fillColor?: string;
  fillAlpha?: number;
  // 2点・矩形・円・寸法系
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  // 折れ線・ペン・角度寸法・引き出し線
  points?: MamezuPoint[];
  closed?: boolean;
  // 矢印・寸法・バルーン・テキスト・ハッチング・表
  arrowStart?: string;
  arrowEnd?: string;
  parallelGap?: number;
  dimText?: string;
  dimTextPos?: string;
  dimExtStyle?: string;
  dimOffset?: number;
  balloonNum?: number;
  balloonStyle?: string;
  text?: string;
  fontSize?: number;
  textBoxStyle?: string;
  hatchPattern?: string;
  rows?: number;
  cols?: number;
  cells?: string[][];
  // 拡張プロパティ互換
  [key: string]: any;
}

export interface MamezuEngineState {
  tool: MamezuToolId;
  color: string;
  strokeWidth: number;
  lineStyle: string;
  dashPattern: string;
  arrowStart: string;
  arrowEnd: string;
  parallelGap: number;
  dimExtStyle: string;
  dimTextPos: string;
  textBoxStyle: string;
  hatchPattern: string;
  balloonStyle: string;
  balloonCounter: number;
  gridSnap: boolean;
  angleSnap: boolean;
  geoSnap: boolean;
  pxPerMm: number;
}
