/** Shared types. Features depend on these, never on each other's internals. */

export type Rotation = 0 | 90 | 180 | 270;
export type PageSizeKey = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal' | 'fit';
export type Orientation = 'auto' | 'portrait' | 'landscape';
export type FitMode = 'contain' | 'cover';
export type Quality = 'original' | 'balanced' | 'small';
export type Theme = 'auto' | 'light' | 'dark';
export type Lang = 'en' | 'ar';

/** One image the user added. Width and height are as displayed (EXIF orientation applied). */
export interface ImageItem {
  id: string;
  file: File;
  name: string;
  type: string;
  size: number;
  lastModified: number;
  width: number;
  height: number;
  /** EXIF orientation tag (1 to 8). 1 means "as stored". */
  exifOrientation: number;
  /** Extra clockwise rotation the user asked for. */
  rotation: Rotation;
  /** Small, already-oriented preview. */
  thumb: ImageBitmap | null;
}

export interface Settings {
  pageSize: PageSizeKey;
  orientation: Orientation;
  marginMm: number;
  fit: FitMode;
  perPage: 1 | 2 | 4;
  quality: Quality;
  grayscale: boolean;
  pageNumbers: boolean;
  fileName: string;
  title: string;
  author: string;
  theme: Theme;
  lang: Lang;
}

export interface ResultPdf {
  bytes: Uint8Array;
  fileName: string;
  pages: number;
  createdAt: number;
}

export interface AppState {
  items: ImageItem[];
  settings: Settings;
  busy: boolean;
  progress: { done: number; total: number } | null;
  result: ResultPdf | null;
}
