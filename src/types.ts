export type SceneZone =
  | 'gwanghwamun'
  | 'jamsil'
  | 'namsan_han'
  | 'namhae_german'
  | 'jeonju_hanok'
  | 'jirisan_cheonghak';

export type TimePreset = 'day' | 'sunset' | 'night' | 'dawn';

export type RenderingMode = 'pbr' | 'architectural' | 'night_lanterns';

export type WeatherEffect = 'clear' | 'snow' | 'rain';

export type VrMode = 'none' | 'webxr' | 'cardboard';

export interface VrState {
  isPresenting: boolean;
  mode: VrMode;
  isSupported?: boolean;
  error?: string | null;
}

export interface LandmarkInfo {
  id: string;
  zone: SceneZone;
  nameKo: string;
  nameEn: string;
  nameHanja: string;
  category:
    | '국보'
    | '사적'
    | '명소'
    | '조각/상징'
    | '자연'
    | '건축/기법'
    | '마천루'
    | '테마파크'
    | '한강/교량'
    | '해안/마을'
    | '한옥/전통'
    | '산악/전통';
  summaryKo: string;
  summaryEn: string;
  detailsKo: string[];
  detailsEn: string[];
  historicalEra: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  highlightCoordinates: [number, number, number];
  audioPrompt?: string;
}

export interface CameraPreset {
  id: string;
  zone?: SceneZone;
  titleKo: string;
  titleEn: string;
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface CameraTelemetry {
  position: [number, number, number];
  target: [number, number, number];
}
