import { X, Sparkles, CheckCircle2 } from 'lucide-react';
import type { ZoneConfig } from '../../world/zones';

interface SpaceModalProps {
  zone: ZoneConfig;
  onClose: () => void;
}

export function SpaceModal({ zone, onClose }: SpaceModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3B32]/25 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border-2 border-white bg-[#FFFDF9]/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-13 w-13 items-center justify-center rounded-2xl text-2xl shadow-sm"
              style={{ backgroundColor: zone.pastelBg }}
            >
              {zone.emoji}
            </div>
            <div>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: zone.accentColor }}
              >
                <Sparkles className="h-3 w-3" /> {zone.issueRef} 예정 공간
              </span>
              <h2 className="mt-1 text-xl font-extrabold text-[#4A3B32]">{zone.name}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="cursor-pointer rounded-full bg-[#FFEAF2] p-2 text-[#C95A82] transition hover:bg-[#FFD6E6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 rounded-2xl bg-[#FFF7F0] px-4 py-3 text-sm font-medium text-[#6B574C]">
          {zone.subtitle}
        </p>

        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#9A8174]">
            설계된 핵심 기능
          </h3>
          <ul className="mt-2.5 space-y-2">
            {zone.plannedFeatures.map((feat) => (
              <li
                key={feat}
                className="flex items-start gap-2.5 rounded-2xl border border-[#F6E8DF] bg-white px-3.5 py-2.5 text-sm text-[#4A3B32]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: zone.accentColor }} />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-2xl bg-[#FFEAF2]/60 px-4 py-3 text-xs text-[#7D5566]">
          <span>
            💡 <strong>{zone.issueRef}</strong>를 AI에게 맡기면 이 공간의 실제 기능이 구현됩니다.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-[#FF9EBB] px-3.5 py-1.5 font-bold text-white shadow-sm transition hover:bg-[#FF85A9]"
          >
            광장으로 돌아가기
          </button>
        </div>
      </div>
    </div>
  );
}
