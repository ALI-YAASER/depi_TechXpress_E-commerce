import { useState } from "react";
import { useLanguage } from "../../context/LanguageContext";

interface TickerItem {
  icon: string;
  text: string;
}

export default function MarqueeTicker({ items }: { items?: TickerItem[] }) {
  const [isPaused, setIsPaused] = useState(false);
  const { t } = useLanguage();

  const activeItems: TickerItem[] = items || [
    { icon: "🛡️", text: t("ticker.1") },
    { icon: "🔍", text: t("ticker.2") },
    { icon: "🚚", text: t("ticker.3") },
    { icon: "⚡", text: t("ticker.4") },
    { icon: "💳", text: t("ticker.5") },
    { icon: "🔄", text: t("ticker.6") },
    { icon: "📦", text: t("ticker.7") },
    { icon: "💬", text: t("ticker.8") }
  ];

  return (
    <div
      className="relative w-full bg-indigo-600 text-white py-2.5 sm:py-3 overflow-hidden select-none border-y border-indigo-700 shadow-sm group cursor-pointer"
      aria-label="Tech store highlights and guarantees"
      role="region"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      onTouchCancel={() => setIsPaused(false)}
    >
      <div className="w-full overflow-hidden" dir="ltr">
        <div
          className="animate-marquee flex items-center group-hover:[animation-play-state:paused] active:[animation-play-state:paused]"
          style={{ animationPlayState: isPaused ? "paused" : "running" }}
        >
          {/* Group 1 */}
          <div className="flex shrink-0 items-center gap-8 px-4 font-bold text-xs sm:text-sm tracking-wide">
            {activeItems.map((item, idx) => (
              <span key={`ticker-1-${idx}`} className="inline-flex items-center gap-2 shrink-0">
                <span className="text-base sm:text-lg leading-none">{item.icon}</span>
                <span>{item.text}</span>
                <span className="text-white/40 font-black mr-4 text-xs select-none">•</span>
              </span>
            ))}
          </div>

          {/* Group 2 (Clone for infinite seamless wrap) */}
          <div className="flex shrink-0 items-center gap-8 px-4 font-bold text-xs sm:text-sm tracking-wide" aria-hidden="true">
            {activeItems.map((item, idx) => (
              <span key={`ticker-2-${idx}`} className="inline-flex items-center gap-2 shrink-0">
                <span className="text-base sm:text-lg leading-none">{item.icon}</span>
                <span>{item.text}</span>
                <span className="text-white/40 font-black mr-4 text-xs select-none">•</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
