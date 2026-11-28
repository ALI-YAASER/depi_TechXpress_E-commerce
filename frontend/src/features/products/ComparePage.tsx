import { useState, useMemo, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Scale,
  X,
  ShoppingBag,
  Plus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Sparkles,
  Trophy,
  Send,
  Loader2,
  ThumbsUp,
  ThumbsDown
} from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { aiService } from "../../services/aiService";
import type { AiCompareResponse } from "../../types/ai";

export default function ComparePage() {
  const {
    products,
    compareList,
    toggleCompare,
    addToCart,
    setIsCartOpen,
    openCheckoutWithProduct,
    sendDirectWhatsApp
  } = useShop();

  const { t, isRTL, language } = useLanguage();
  const isAr = language === "ar";
  const [highlightDiffs, setHighlightDiffs] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AiCompareResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [userFocus, setUserFocus] = useState("");

  // Get compared products
  const comparedProducts = useMemo(() => {
    return products.filter((p) => compareList.includes(p.id));
  }, [products, compareList]);

  const runAiCompare = useCallback(
    async (focus?: string) => {
      if (comparedProducts.length < 2) {
        setAiAnalysis(null);
        return;
      }
      setIsAnalyzing(true);
      try {
        const res = await aiService.compare(
          comparedProducts.map((p) => p.id),
          language,
          focus,
          comparedProducts
        );
        setAiAnalysis(res);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [comparedProducts, language]
  );

  useEffect(() => {
    if (comparedProducts.length >= 2) {
      runAiCompare();
    } else {
      setAiAnalysis(null);
    }
  }, [comparedProducts, runAiCompare]);

  // Quick preset matchup loader
  const loadMatchup = (ids: number[]) => {
    compareList.forEach((id) => toggleCompare(id));
    ids.forEach((id) => toggleCompare(id));
  };

  // Collect all unique specification names across all compared devices
  const allSpecNames = useMemo(() => {
    const set = new Set<string>();
    const prioritySpecs = ["Processor", "RAM", "Storage", "Display", "Graphics", "Battery", "Weight", "Operating System", "Warranty"];
    prioritySpecs.forEach((s) => set.add(s));

    comparedProducts.forEach((p) => {
      if ("specifications" in p && Array.isArray((p as any).specifications)) {
        (p as any).specifications.forEach((spec: { name: string; value: string }) => {
          set.add(spec.name);
        });
      }
    });

    return Array.from(set);
  }, [comparedProducts]);

  // Helper to extract a spec value by key for a product
  const getProductSpec = (product: any, specKey: string): string => {
    if (product.specifications && Array.isArray(product.specifications)) {
      const match = product.specifications.find(
        (s: { name: string; value: string }) =>
          s.name.toLowerCase() === specKey.toLowerCase()
      );
      if (match) return match.value;
    }

    const lowerName = product.name.toLowerCase();
    if (specKey.toLowerCase().includes("processor") || specKey.toLowerCase().includes("cpu")) {
      if (lowerName.includes("m3 max")) return "Apple M3 Max (16-core CPU, 40-core GPU)";
      if (lowerName.includes("xps")) return "Intel Core i9-13900H (14 cores, up to 5.4 GHz)";
      if (lowerName.includes("zephyrus")) return "Intel Core Ultra 9 185H (16 cores)";
      if (lowerName.includes("s24")) return "Snapdragon 8 Gen 3 for Galaxy";
      if (lowerName.includes("iphone")) return "Apple A18 Pro (6-core CPU, 6-core GPU)";
      if (lowerName.includes("sony")) return "Sony V1 + QN1 HD Noise Cancelling Processor";
      return "High-performance Multi-core SoC";
    }

    if (specKey.toLowerCase().includes("ram") || specKey.toLowerCase().includes("memory")) {
      if (lowerName.includes("m3 max")) return "64 GB Unified Memory";
      if (lowerName.includes("xps") || lowerName.includes("zephyrus")) return "32 GB LPDDR5X";
      if (lowerName.includes("s24")) return "12 GB LPDDR5X";
      if (lowerName.includes("iphone")) return "8 GB LPDDR5X";
      return "Standard High-Speed Architecture";
    }

    if (specKey.toLowerCase().includes("storage") || specKey.toLowerCase().includes("ssd")) {
      if (lowerName.includes("m3 max") || lowerName.includes("zephyrus")) return "1 TB PCIe 4.0 NVMe SSD";
      if (lowerName.includes("xps")) return "1 TB PCIe 4.0 NVMe SSD";
      if (lowerName.includes("s24") || lowerName.includes("iphone")) return "512 GB UFS 4.0 / NVMe";
      return "512 GB High-Speed Flash";
    }

    if (specKey.toLowerCase().includes("display") || specKey.toLowerCase().includes("screen")) {
      if (lowerName.includes("m3 max")) return '16.2" Liquid Retina XDR (3456x2234, 120Hz ProMotion, 1600 nits)';
      if (lowerName.includes("xps")) return '15.6" 3.5K OLED Touch (3456x2160, 400 nits, 100% DCI-P3)';
      if (lowerName.includes("zephyrus")) return '16.0" 2.5K OLED ROG Nebula (240Hz, 0.2ms, G-SYNC)';
      if (lowerName.includes("odyssey")) return '49" Dual QHD Curved OLED (5120x1440, 240Hz, 0.03ms)';
      if (lowerName.includes("s24")) return '6.8" Dynamic AMOLED 2X (120Hz LTPO, 2600 nits, Gorilla Armor)';
      if (lowerName.includes("iphone")) return '6.9" Super Retina XDR OLED (120Hz ProMotion, Ceramic Shield 2)';
      return "Premium Calibration Panel";
    }

    if (specKey.toLowerCase().includes("graphics") || specKey.toLowerCase().includes("gpu")) {
      if (lowerName.includes("m3 max")) return "40-core Apple Silicon Integrated GPU";
      if (lowerName.includes("xps")) return "NVIDIA GeForce RTX 4070 8GB GDDR6";
      if (lowerName.includes("zephyrus")) return "NVIDIA GeForce RTX 4080 12GB GDDR6";
      return "Dedicated / High-Performance Neural Graphics";
    }

    if (specKey.toLowerCase().includes("battery")) {
      if (lowerName.includes("m3 max")) return "100Wh Li-poly (Up to 22 Hours battery life)";
      if (lowerName.includes("xps")) return "86Wh with 130W USB-C Fast Charging";
      if (lowerName.includes("s24")) return "5000 mAh with 45W Fast Charging";
      if (lowerName.includes("iphone")) return "4685 mAh with MagSafe Fast Wireless";
      if (lowerName.includes("sony")) return "30 Hours with ANC On (3 min charge = 3 hrs playback)";
      return "All-Day Intelligent Power";
    }

    if (specKey.toLowerCase().includes("warranty")) {
      return "2-Year Official Egypt Agent Warranty + TechXpress 14-Day Replacement";
    }

    return "—";
  };

  const isRowDifferent = (specKey: string): boolean => {
    if (comparedProducts.length < 2) return false;
    const firstVal = getProductSpec(comparedProducts[0], specKey);
    return comparedProducts.some((p) => getProductSpec(p, specKey) !== firstVal);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link to="/" className="hover:text-indigo-600 transition-colors">
            {t("common.home")}
          </Link>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-semibold">{t("compare.breadcrumb")}</span>
        </nav>

        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold mb-2">
              <Scale className="w-3.5 h-3.5" />
              <span>{t("compare.badge")}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              {t("compare.title")}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t("compare.subtitle")}
            </p>
          </div>

          {comparedProducts.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setHighlightDiffs(!highlightDiffs)}
                className={`inline-flex items-center gap-2 px-4 h-11 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  highlightDiffs
                    ? "bg-amber-500 border-amber-600 text-white shadow-sm"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <span>{highlightDiffs ? t("compare.highlightingDiffs") : t("compare.highlightDiffs")}</span>
              </button>

              <button
                type="button"
                onClick={() => compareList.forEach((id) => toggleCompare(id))}
                className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <span>{t("compare.clearAll")}</span>
              </button>
            </div>
          )}
        </div>

        {comparedProducts.length === 0 ? (
          /* Empty State */
          <div className="py-16 text-center">
            <div className="w-20 h-20 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-6 shadow-inner">
              <Scale className="w-10 h-10" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {t("compare.emptyTitle")}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-2 leading-relaxed">
              {t("compare.emptyDesc")}
            </p>

            {/* Popular Curated Matchups */}
            <div className="mt-12 max-w-2xl mx-auto">
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-4">
                {t("compare.orLoadMatchup")}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => loadMatchup([1, 2])}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 hover:shadow-md transition-all text-start group cursor-pointer"
                >
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mb-1">{t("compare.creatorFlagships")}</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white group-hover:text-indigo-600">
                    Dell XPS 15 OLED vs MacBook Pro M3 Max
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Windows RTX Studio vs Apple Silicon M3</div>
                </button>

                <button
                  type="button"
                  onClick={() => loadMatchup([3, 4])}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 hover:shadow-md transition-all text-start group cursor-pointer"
                >
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mb-1">{t("compare.mobileTitans")}</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white group-hover:text-indigo-600">
                    Galaxy S24 Ultra vs iPhone 16 Pro Max
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Snapdragon 8 Gen 3 vs Apple A18 Pro</div>
                </button>
              </div>
            </div>

            <div className="mt-8">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all"
              >
                <span>{t("compare.browseCatalog")}</span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
              </Link>
            </div>
          </div>
        ) : (
          /* Active Comparison Table */
          <div className="py-8 space-y-8">
            {/* Gemini AI Smart Comparison Panel */}
            {comparedProducts.length >= 2 && (
              <div className="rounded-3xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 p-5 sm:p-7 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {isAr ? "تحليل ومقارنة Gemini AI الذكية" : "Gemini AI Smart Comparison"}
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isAr
                          ? "ملخص ذكي للفروقات وترشيح الجهاز الأنسب بناءً على المواصفات والأسعار"
                          : "Intelligent spec breakdown and personalized winner verdict"}
                      </p>
                    </div>
                  </div>

                  {/* Ask AI about compared devices */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAiCompare(userFocus);
                    }}
                    className="flex items-center gap-2 w-full sm:w-auto sm:min-w-[300px]"
                  >
                    <input
                      type="text"
                      value={userFocus}
                      onChange={(e) => setUserFocus(e.target.value)}
                      placeholder={
                        isAr ? "اسأل AI (مثلاً: أيهما أفضل للبرمجة؟)" : "Ask AI (e.g. Best for coding?)"
                      }
                      disabled={isAnalyzing}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={isAnalyzing}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isAr ? "حلّل" : "Analyze"}</span>
                    </button>
                  </form>
                </div>

                {isAnalyzing && !aiAnalysis ? (
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm text-indigo-600 dark:text-indigo-400 py-4">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isAr ? "جاري مقارنة المواصفات بالذكاء الاصطناعي..." : "Comparing hardware specs with Gemini AI..."}</span>
                  </div>
                ) : aiAnalysis ? (
                  <div className="space-y-5">
                    {/* Summary + Winner */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7 bg-white dark:bg-slate-800/80 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-700/70">
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                          {aiAnalysis.summary}
                        </p>
                        {aiAnalysis.answerToUserFocus && (
                          <div className="mt-3 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200">
                            <span className="font-bold">{isAr ? "إجابة سؤالك: " : "Answer: "}</span>
                            {aiAnalysis.answerToUserFocus}
                          </div>
                        )}
                      </div>

                      {aiAnalysis.winnerProductId && (
                        <div className="lg:col-span-5 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl p-4 flex flex-col justify-between shadow-sm">
                          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-100">
                            <Trophy className="w-4 h-4" />
                            <span>{isAr ? "الأفضل إجمالاً" : "Overall AI Pick"}</span>
                          </div>
                          <div className="my-1.5 text-base font-black">
                            {comparedProducts.find((p) => p.id === aiAnalysis.winnerProductId)?.name}
                          </div>
                          <p className="text-xs text-emerald-50 leading-relaxed">
                            {aiAnalysis.winnerReason}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Key Differences */}
                    {aiAnalysis.keyDifferences.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {aiAnalysis.keyDifferences.map((diff, i) => (
                          <span
                            key={i}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            • {diff}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Per-Device Verdicts */}
                    {aiAnalysis.deviceVerdicts.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {aiAnalysis.deviceVerdicts.map((v) => {
                          const prod = comparedProducts.find((p) => p.id === v.productId);
                          if (!prod) return null;
                          return (
                            <div
                              key={v.productId}
                              className="bg-white dark:bg-slate-800/80 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1">
                                  {prod.name}
                                </h3>
                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-black shrink-0">
                                  {v.score}/100
                                </span>
                              </div>
                              <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                                {v.bestFor}
                              </div>
                              <div className="space-y-1 text-[11px]">
                                {v.pros.slice(0, 3).map((pro, idx) => (
                                  <div key={idx} className="flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
                                    <ThumbsUp className="w-3 h-3 shrink-0 mt-0.5" />
                                    <span>{pro}</span>
                                  </div>
                                ))}
                                {v.cons.slice(0, 2).map((con, idx) => (
                                  <div key={idx} className="flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
                                    <ThumbsDown className="w-3 h-3 shrink-0 mt-0.5" />
                                    <span>{con}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}

            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
              <table className="w-full text-start border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70">
                    <th className="p-4 sm:p-6 w-48 text-xs font-bold text-slate-400 uppercase tracking-wider align-top">
                      {t("compare.hardwareOverview")}
                    </th>
                    {comparedProducts.map((p) => {
                      const img =
                        p.primaryImageUrl ||
                        p.images?.find((i) => i.isPrimary)?.imageUrl ||
                        p.images?.[0]?.imageUrl ||
                        "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&auto=format&fit=crop&q=80";

                      return (
                        <th
                          key={p.id}
                          className="p-4 sm:p-6 align-top w-72 min-w-[240px] border-s border-slate-100 dark:border-slate-800/80"
                        >
                          <div className="flex flex-col h-full">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded">
                                {p.brandName}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleCompare(p.id)}
                                className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title={t("productCard.removeComparison")}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <Link
                              to={`/products/${p.id}`}
                              className="group block mb-3"
                            >
                              <div className="w-full h-36 rounded-xl bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-2 mb-2 overflow-hidden">
                                <img
                                  src={img}
                                  alt={p.name}
                                  className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105"
                                />
                              </div>
                              <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 text-sm line-clamp-2 transition-colors">
                                {p.name}
                              </h3>
                            </Link>

                            <div className="mt-auto pt-3">
                              <div className="text-base font-black text-slate-900 dark:text-white mb-3">
                                {p.finalPrice.toLocaleString()} {t("common.egp")}
                              </div>

                              <div className="flex flex-col gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    addToCart(p, 1);
                                    setIsCartOpen(true);
                                  }}
                                  className="flex items-center justify-center gap-1.5 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>{t("wishlistDrawer.addToCart")}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openCheckoutWithProduct(p)}
                                  className="flex items-center justify-center h-9 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-colors cursor-pointer"
                                >
                                  <span>{t("quickView.buyNow")}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </th>
                      );
                    })}

                    {/* Slot to add another product if < 4 */}
                    {comparedProducts.length < 4 && (
                      <th className="p-6 align-middle text-center border-s border-slate-100 dark:border-slate-800/80 w-64 bg-slate-50/40 dark:bg-slate-800/40">
                        <Link
                          to="/products"
                          className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-2xl p-8 text-slate-500 dark:text-slate-400 hover:text-indigo-600 transition-all group"
                        >
                          <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 shadow-sm flex items-center justify-center mb-2 group-hover:bg-indigo-50">
                            <Plus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                          </div>
                          <span className="text-xs font-bold">{t("compare.addAnother")}</span>
                          <span className="text-[10px] text-slate-400 mt-1">{t("compare.upToMore", { count: 4 - comparedProducts.length })}</span>
                        </Link>
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {/* Stock status row */}
                  <tr className="bg-white dark:bg-slate-900">
                    <td className="p-4 sm:p-5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/50">
                      {t("compare.availability")}
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-5 text-xs border-s border-slate-100 dark:border-slate-800/80">
                        {p.inStock ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{t("compare.inStockUnits", { count: p.stockQuantity })}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-rose-500 font-bold">
                            <AlertCircle className="w-4 h-4" />
                            <span>{t("common.outOfStock")}</span>
                          </span>
                        )}
                      </td>
                    ))}
                    {comparedProducts.length < 4 && <td className="border-s border-slate-100 dark:border-slate-800/80 bg-slate-50/30" />}
                  </tr>

                  {/* Pricing row */}
                  <tr className="bg-white dark:bg-slate-900">
                    <td className="p-4 sm:p-5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/50">
                      {t("compare.officialPrice")}
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-5 text-xs border-s border-slate-100 dark:border-slate-800/80 font-extrabold text-slate-900 dark:text-white">
                        <div>{p.finalPrice.toLocaleString()} {t("common.egp")}</div>
                        {p.discountPrice && (
                          <div className="text-[11px] text-rose-600 font-semibold">
                            {t("compare.saveAmount", { amount: (p.price - p.discountPrice).toLocaleString() })}
                          </div>
                        )}
                      </td>
                    ))}
                    {comparedProducts.length < 4 && <td className="border-s border-slate-100 dark:border-slate-800/80 bg-slate-50/30" />}
                  </tr>

                  {/* Technical Specifications Rows */}
                  {allSpecNames.map((specKey) => {
                    const isDiff = highlightDiffs && isRowDifferent(specKey);
                    return (
                      <tr
                        key={specKey}
                        className={`transition-colors ${
                          isDiff ? "bg-amber-50/60 dark:bg-amber-950/40" : "bg-white dark:bg-slate-900 hover:bg-slate-50/40"
                        }`}
                      >
                        <td className="p-4 sm:p-5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between">
                          <span>{specKey}</span>
                          {isDiff && (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                              {t("compare.diff")}
                            </span>
                          )}
                        </td>
                        {comparedProducts.map((p) => (
                          <td
                            key={p.id}
                            className={`p-4 sm:p-5 text-xs leading-relaxed border-s border-slate-100 dark:border-slate-800/80 ${
                              isDiff ? "font-semibold text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {getProductSpec(p, specKey)}
                          </td>
                        ))}
                        {comparedProducts.length < 4 && (
                          <td className="border-s border-slate-100 dark:border-slate-800/80 bg-slate-50/30" />
                        )}
                      </tr>
                    );
                  })}

                  {/* VIP Inquiry row */}
                  <tr className="bg-white dark:bg-slate-900">
                    <td className="p-4 sm:p-5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/50">
                      {t("compare.directConsult")}
                    </td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 sm:p-5 text-xs border-s border-slate-100 dark:border-slate-800/80">
                        <button
                          type="button"
                          onClick={() => sendDirectWhatsApp(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{t("compare.askEngineer")}</span>
                        </button>
                      </td>
                    ))}
                    {comparedProducts.length < 4 && <td className="border-s border-slate-100 dark:border-slate-800/80 bg-slate-50/30" />}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Bottom Guarantee Banner */}
            <div className="mt-8 p-6 rounded-2xl bg-indigo-950 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-sm sm:text-base text-white">
                    {t("compare.assuredTitle")}
                  </h4>
                  <p className="text-xs text-slate-300">
                    {t("compare.assuredDesc")}
                  </p>
                </div>
              </div>
              <Link
                to="/recommendations"
                className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-white dark:bg-slate-900 text-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors shrink-0"
              >
                <span>{t("compare.tryFinder")}</span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
