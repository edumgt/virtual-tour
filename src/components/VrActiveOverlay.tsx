import React from 'react';
import { X, MapPin } from 'lucide-react';
import { VrMode, SceneZone } from '../types';

interface VrActiveOverlayProps {
  vrMode: VrMode;
  activeZone: SceneZone;
  onExitVr: () => void;
  onTeleport: (position: [number, number, number], target: [number, number, number]) => void;
  lang: 'ko' | 'en';
}

export const VrActiveOverlay: React.FC<VrActiveOverlayProps> = ({
  vrMode,
  activeZone,
  onExitVr,
  onTeleport,
  lang,
}) => {
  if (vrMode === 'none') return null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none">
      {/* Google Cardboard Center Split Alignment Line */}
      {vrMode === 'cardboard' && (
        <>
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-stone-700/80 pointer-events-none shadow-sm" />
          {/* Cardboard alignment notch circle at center */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 border-stone-500/80 bg-stone-900 pointer-events-none" />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 border-stone-500/80 bg-stone-900 pointer-events-none" />
        </>
      )}

      {/* Top Bar with Exit Button and Status */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-auto">
        {/* Status Pill */}
        <div className="px-3 py-1 rounded-full bg-stone-900/90 border border-amber-600/60 shadow-lg text-amber-200 text-xs font-mono flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>
            {vrMode === 'webxr'
              ? lang === 'ko'
                ? 'WebXR 몰입 세션 실행 중'
                : 'WebXR Session Active'
              : lang === 'ko'
              ? '카드보드 3D 뷰어 모드'
              : 'Cardboard 3D Stereo Mode'}
          </span>
        </div>

        {/* Exit VR Mode Button */}
        <button
          onClick={onExitVr}
          data-testid="exit-vr-button"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/90 hover:bg-red-900 text-red-200 border border-red-700/80 shadow-xl text-xs font-medium transition-colors"
          title={lang === 'ko' ? 'VR 모드 종료' : 'Exit VR Mode'}
        >
          <X className="w-4 h-4" />
          <span>{lang === 'ko' ? 'VR 종료' : 'Exit VR'}</span>
        </button>
      </div>

      {/* Bottom Teleport Hotspots in Cardboard/VR View */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2 pointer-events-auto max-w-[95vw] overflow-x-auto p-1 bg-stone-900/90 rounded-2xl border border-stone-700/80 shadow-2xl">
        <div className="text-[10px] text-stone-400 px-2 font-mono flex items-center gap-1 shrink-0">
          <MapPin className="w-3 h-3 text-amber-400" />
          <span className="hidden sm:inline">{lang === 'ko' ? '순간이동' : 'Teleport'}:</span>
        </div>

        {activeZone === 'gwanghwamun' ? (
          <>
            <button
              onClick={() => onTeleport([0, 0, 24], [0, 4.5, 0])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '광화문 월대' : 'Gwanghwamun Woldae'}
            </button>

            <button
              onClick={() => onTeleport([0, 0, -48], [0, 6, -70])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '근정전 조정' : 'Geunjeongjeon Court'}
            </button>

            <button
              onClick={() => onTeleport([-68, 0, -50], [-68, 5, -68])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '경회루 연못' : 'Gyeonghoeru Lake'}
            </button>

            <button
              onClick={() => onTeleport([0, 0, 145], [0, 8, 120])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '광화문 사거리' : 'Crossroad'}
            </button>

            <button
              onClick={() => onTeleport([52, 0, 155], [70, 22, 160])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '교보생명 빌딩' : 'Kyobo Building'}
            </button>
          </>
        ) : activeZone === 'jamsil' ? (
          <>
            <button
              onClick={() => onTeleport([54, 1, 22], [52, 65, -36])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '석촌호수 수변데크' : 'Seokchon Lake Deck'}
            </button>

            <button
              onClick={() => onTeleport([-68, 2, 32], [-68, 12, 56])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '매직아일랜드' : 'Magic Island'}
            </button>

            <button
              onClick={() => onTeleport([0, 0, 65], [52, 55, -36])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '잠실호수교' : 'Jamsil Lake Bridge'}
            </button>

            <button
              onClick={() => onTeleport([0, 0, 10], [52, 48, -36])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '잠실역 사거리' : 'Jamsil Crossroad'}
            </button>
          </>
        ) : activeZone === 'namsan_han' ? (
          <>
            <button
              onClick={() => onTeleport([-3.4, 7.2, 108], [0, 32, -98])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '한강대교 남단' : 'Bridge South Deck'}
            </button>

            <button
              onClick={() => onTeleport([-3.4, 7.2, 62], [0, 34, -98])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '한강대교 중앙' : 'Mid-Bridge Crossing'}
            </button>

            <button
              onClick={() => onTeleport([-20, 4, -22], [3, 72, -102])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '한남동 언덕길' : 'Hannam Hillside'}
            </button>

            <button
              onClick={() => onTeleport([-12, 46, -90], [3, 78, -102])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '남산 정상 광장' : 'Namsan Summit'}
            </button>
          </>
        ) : activeZone === 'namhae_german' ? (
          <>
            <button
              onClick={() => onTeleport([-44, 2, 64], [0, 14, -20])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '물건항 방파제' : 'Mulgeon Breakwater'}
            </button>

            <button
              onClick={() => onTeleport([0, 1, 24], [0, 18, -32])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '방조어부림 산책로' : 'Windbreak Forest'}
            </button>

            <button
              onClick={() => onTeleport([-20, 13, -18], [10, 10, 40])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '독일로 언덕길' : 'German-ro Promenade'}
            </button>

            <button
              onClick={() => onTeleport([0, 21, -35], [0, 8, 60])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '파독전시관 전망대' : 'Deutscher Platz Outlook'}
            </button>
          </>
        ) : activeZone === 'jeonju_hanok' ? (
          <>
            <button
              onClick={() => onTeleport([14, 0.5, 18], [-78, 12, 18])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '태조로 중심가' : 'Taejo-ro Center'}
            </button>

            <button
              onClick={() => onTeleport([-10, 0.5, -18], [-10, 6, -42])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '경기전 정전' : 'Gyeonggijeon Shrine'}
            </button>

            <button
              onClick={() => onTeleport([-54, 0.5, 18], [-78, 14, 18])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '전동성당 앞' : 'Jeondong Cathedral'}
            </button>

            <button
              onClick={() => onTeleport([80, 17, 28], [-10, 10, 18])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '오목대 전망' : 'Omokdae Overlook'}
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => onTeleport([34, 15, 22], [40, 17, 4])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '청학동 서당' : 'Cheonghak Seodang'}
            </button>

            <button
              onClick={() => onTeleport([-38, 16, 12], [-54, 16, -4])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '삼성궁 연못' : 'Samseonggung Pond'}
            </button>

            <button
              onClick={() => onTeleport([-2, 5.5, 26], [-19, 15, -52])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '청학 목교 · 폭포' : 'Bridge & Waterfall'}
            </button>

            <button
              onClick={() => onTeleport([14, 58, 12], [0, 74, -148])}
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-900/60 text-stone-200 hover:text-amber-100 border border-stone-700/70 text-xs whitespace-nowrap transition-colors"
            >
              {lang === 'ko' ? '천왕봉 · 운해' : 'Cheonwangbong'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
