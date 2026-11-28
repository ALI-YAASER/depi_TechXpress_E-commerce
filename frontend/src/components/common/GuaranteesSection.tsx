import { ShieldCheck, Eye, Truck, RefreshCw } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

export default function GuaranteesSection() {
  const { t, isRTL } = useLanguage();

  const items = [
    {
      num: "01",
      icon: <ShieldCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
      title: t("guarantees.1.title"),
      desc: t("guarantees.1.desc")
    },
    {
      num: "02",
      icon: <Eye className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
      title: t("guarantees.2.title"),
      desc: t("guarantees.2.desc")
    },
    {
      num: "03",
      icon: <Truck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
      title: t("guarantees.3.title"),
      desc: t("guarantees.3.desc")
    },
    {
      num: "04",
      icon: <RefreshCw className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
      title: t("guarantees.4.title"),
      desc: t("guarantees.4.desc")
    }
  ];

  return (
    <section className="py-14 sm:py-20 bg-slate-50 dark:bg-slate-950 border-y border-slate-200 dark:border-slate-800" id="guarantees" aria-label={t("guarantees.badge")}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Head */}
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60">
            {t("guarantees.badge")}
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            {t("guarantees.titlePrefix")} <span className="text-indigo-600 dark:text-indigo-400">TechXpress</span>{isRTL ? "؟" : "?"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t("guarantees.subtitle")}
          </p>
        </div>

        {/* Values Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="relative rounded-2xl p-6 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-500 transition-all duration-300 hover:shadow-xl group"
            >
              <span className={`absolute top-4 ${isRTL ? "left-4" : "right-4"} font-black text-2xl text-slate-200 group-hover:text-indigo-200 transition-colors`}>
                {item.num}
              </span>

              <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                {item.icon}
              </div>

              <h3 className="font-extrabold text-base text-slate-900 dark:text-white mb-2">
                {item.title}
              </h3>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
