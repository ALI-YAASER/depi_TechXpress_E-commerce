import { useState, useMemo, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Scale,
  X,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  Trophy,
  Send,
  Loader2,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { productService } from "../../services/productService";
import { aiService } from "../../services/aiService";
import type { ProductDetailDto } from "../../types/product";
import type { AiCompareResponse } from "../../types/ai";

export default function ComparePage() {
  const {
    products,
    compareList,
    toggleCompare,
    addToCart,
    setIsCartOpen,
    openCheckoutWithProduct,
    sendDirectWhatsApp,
  } = useShop();

  const { t, isRTL, language } = useLanguage();
  const isAr = language === "ar";
  const [highlightDiffs, setHighlightDiffs] = useState(false);
  const [comparedProducts, setComparedProducts] = useState<ProductDetailDto[]>([]);
  const [loadingSpecs, setLoadingSpecs] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AiCompareResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [userFocus, setUserFocus] = useState("");

  useEffect(() => {
    if (compareList.length === 0) {
      setComparedProducts([]);
      return;
    }
    setLoadingSpecs(true);
    productService
      .compareProducts(compareList)
      .then((res) => setComparedProducts(res))
      .catch(() => setComparedProducts([]))
      .finally(() => setLoadingSpecs(false));
  }, [compareList]);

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
          comparedProducts.map((p) => ({ ...p, soldCount: p.soldCount ?? 0 }))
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
      void runAiCompare();
    } else {
      setAiAnalysis(null);
    }
  }, [comparedProducts, runAiCompare]);

  const loadMatchup = (ids: number[]) => {
    compareList.forEach((id) => toggleCompare(id));
    ids.forEach((id) => toggleCompare(id));
  };

  const allSpecNames = useMemo(() => {
    const set = new Set<string>();
    comparedProducts.forEach((p) => {
      p.specifications?.forEach((spec) => set.add(spec.name));
    });
    return Array.from(set);
  }, [comparedProducts]);

  const getProductSpec = (product: ProductDetailDto, specKey: string): string => {
    const match = product.specifications?.find(
      (s) => s.name.toLowerCase() === specKey.toLowerCase()
    );
    return match ? match.value : "—";
  };

  const getValueWinner = (specKey: string) => {
    const values = comparedProducts.map((p) => getProductSpec(p, specKey));
    const distinct = new Set(values.filter((v) => v !== "—"));
    return { allEqual: distinct.size <= 1 };
  };

  return (
    <div className="pb-24 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="bg-slate-950 text-white py-10 sm:py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <nav className="flex items-center gap-2 text-xs text-slate-400 mb-3" aria-label={t("compare.breadcrumbAria")}>
              <Link to="/" className="hover:text-white transition-colors">{t("common.home")}</Link>
              <span>/</span>
              <span className="text-white font-semibold">{t("compare.breadcrumb")}</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight flex items-center gap-3">
              <Scale className="w-7 h-7 sm:w-8 sm:h-8 text-cyan-400" />
              <span>{t("compare.title")}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              {t("compare.subtitle")}
            </p>
          </div>

          {comparedProducts.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer bg-white/10 px-4 py-2 rounded-full border border-white/10">
              <input
                type="checkbox"
                checked={highlightDiffs}
                onChange={(e) => setHighlightDiffs(e.target.checked)}
                className="rounded text-cyan-400"
              />
              <span>{t("compare.highlightDiffs")}</span>
            </label>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {loadingSpecs ? (
          <div className="py-20 text-center">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500">{t("compare.loadingSpecs")}</p>
          </div>
        ) : comparedProducts.length === 0 ? (
          <div className="max-w-xl mx-auto py-16 text-center space-y-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
            <Scale className="w-12 h-12 text-indigo-600 mx-auto" />
            <div>
              <h2 className="text-xl font-black">{t("compare.emptyTitle")}</h2>
              <p className="text-xs text-slate-500 mt-2">{t("compare.emptyDesc")}</p>
            </div>
            {products.length >= 2 && (
              <button
                type="button"
                onClick={() => loadMatchup(products.slice(0, 2).map((p) => p.id))}
                className="px-6 h-11 rounded-full bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                Compare Featured Pair
              </button>
            )}
            <div>
              <Link to="/products" className="text-xs font-bold text-indigo-600 hover:underline">
                {t("compare.browseCatalog")} →
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* AI Comparison */}
            {comparedProducts.length >= 2 && (
              <div className="rounded-3xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/80 via-white to-cyan-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-5 h-5 text-indigo-600" />
                    <h2 className="text-sm sm:text-base font-black">
                      {isAr ? "تحليل المقارنة بالذكاء الاصطناعي" : "AI Smart Comparison Verdict"}
                    </h2>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAiCompare(userFocus);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={userFocus}
                      onChange={(e) => setUserFocus(e.target.value)}
                      placeholder={isAr ? "اسأل حسب استخدامك..." : "Ask by priority (gaming, battery...)"}
                      className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs w-56"
                    />
                    <button
                      type="submit"
                      disabled={isAnalyzing}
                      className="h-9 px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isAr ? "حلّل" : "Analyze"}</span>
                    </button>
                  </form>
                </div>

                {aiAnalysis && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7 bg-white/90 dark:bg-slate-800/80 rounded-2xl p-4 text-xs sm:text-sm space-y-2">
                        <p>{aiAnalysis.summary}</p>
                        {aiAnalysis.answerToUserFocus && (
                          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-xs">
                            <strong>{isAr ? "إجابة سؤالك: " : "Answer: "}</strong>
                            {aiAnalysis.answerToUserFocus}
                          </div>
                        )}
                      </div>
                      {aiAnalysis.winnerProductId && (
                        <div className="lg:col-span-5 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl p-4 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-100">
                            <Trophy className="w-4 h-4" /> Overall AI Pick
                          </div>
                          <div className="font-black text-base">
                            {comparedProducts.find((p) => p.id === aiAnalysis.winnerProductId)?.name}
                          </div>
                          <p className="text-xs text-emerald-50">{aiAnalysis.winnerReason}</p>
                        </div>
                      )}
                    </div>

                    {aiAnalysis.deviceVerdicts.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {aiAnalysis.deviceVerdicts.map((v) => {
                          const prod = comparedProducts.find((p) => p.id === v.productId);
                          if (!prod) return null;
                          return (
                            <div key={v.productId} className="p-3 rounded-2xl bg-white dark:bg-slate-800 text-xs space-y-2">
                              <div className="flex justify-between font-bold">
                                <span className="truncate">{prod.name}</span>
                                <span className="text-indigo-600">{v.score}/100</span>
                              </div>
                              <div className="text-[11px] font-semibold text-indigo-500">{v.bestFor}</div>
                              {v.pros.slice(0, 2).map((pro, i) => (
                                <div key={i} className="flex gap-1 text-emerald-600 text-[11px]">
                                  <ThumbsUp className="w-3 h-3 shrink-0 mt-0.5" /> {pro}
                                </div>
                              ))}
                              {v.cons.slice(0, 2).map((con, i) => (
                                <div key={i} className="flex gap-1 text-amber-600 text-[11px]">
                                  <ThumbsDown className="w-3 h-3 shrink-0 mt-0.5" /> {con}
                                </div>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Comparison Matrix */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
              <table className="w-full text-start border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <th className="p-5 w-48 text-xs font-bold text-slate-400 uppercase align-top">
                      {t("compare.hardwareOverview")}
                    </th>
                    {comparedProducts.map((p) => {
                      const img = p.images?.find((i) => i.isPrimary)?.imageUrl || p.images?.[0]?.imageUrl;
                      return (
                        <th key={p.id} className="p-5 align-top w-64 border-s border-slate-100 dark:border-slate-800">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-extrabold text-indigo-600 uppercase">{p.brandName}</span>
                            <button
                              type="button"
                              onClick={() => toggleCompare(p.id)}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <Link to={`/products/${p.id}`} className="block mb-3 group">
                            <div className="h-32 rounded-xl bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-2 mb-2">
                              {img && <img src={img} alt={p.name} className="max-h-full object-contain group-hover:scale-105 transition-transform" />}
                            </div>
                            <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-2 text-start">
                              {p.name}
                            </div>
                          </Link>
                          <div className="text-lg font-black text-slate-900 dark:text-white text-start mb-3">
                            {p.finalPrice.toLocaleString()} {t("common.egp")}
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                addToCart(p, 1);
                                setIsCartOpen(false);
                              }}
                              disabled={!p.inStock}
                              className="flex-1 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" /> Add
                            </button>
                            <button
                              type="button"
                              onClick={() => openCheckoutWithProduct(p)}
                              disabled={!p.inStock}
                              className="px-3 h-9 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                            >
                              Buy
                            </button>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <tr>
                    <td className="p-4 font-bold text-slate-500">{t("compare.availability")}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 border-s border-slate-100 dark:border-slate-800 font-semibold">
                        {p.inStock ? (
                          <span className="text-emerald-600 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {t("compare.inStockCount", { count: p.availableQuantity ?? p.stockQuantity })}
                          </span>
                        ) : (
                          <span className="text-rose-500">{t("compare.outOfStock")}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-bold text-slate-500">{t("compare.conditionWarranty")}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 border-s border-slate-100 dark:border-slate-800 font-semibold">
                        {t(`condition.${p.condition || "New"}`)} • {t("compare.months", { count: p.warrantyMonths ?? 12 })}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-bold text-slate-500">{t("compare.customerRating")}</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 border-s border-slate-100 dark:border-slate-800 font-bold">
                        {(p.averageRating ?? 0).toFixed(1)} / 5 ({t("compare.reviewsCount", { count: p.reviewCount ?? 0 })})
                      </td>
                    ))}
                  </tr>
                  {allSpecNames.map((specName) => {
                    const { allEqual } = getValueWinner(specName);
                    if (highlightDiffs && allEqual) return null;
                    return (
                      <tr key={specName} className={!allEqual ? "bg-indigo-50/20 dark:bg-indigo-950/10" : ""}>
                        <td className="p-4 font-bold text-slate-700 dark:text-slate-300">{specName}</td>
                        {comparedProducts.map((p) => (
                          <td key={p.id} className="p-4 border-s border-slate-100 dark:border-slate-800">
                            {getProductSpec(p, specName)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={() => sendDirectWhatsApp(comparedProducts[0])}
                className="inline-flex items-center gap-2 text-emerald-600 font-bold hover:underline cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" /> Need expert advice on these devices? Chat on WhatsApp
              </button>
              <Link to="/products" className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:underline">
                <ShieldCheck className="w-4 h-4" /> Browse More Electronics
                <ArrowRight className={`w-3.5 h-3.5 ${isRTL ? "rotate-180" : ""}`} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
