import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { X, ChevronLeft, ChevronRight, ShoppingBag, Check, Eye, Truck, Scale } from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";

export default function QuickViewModal() {
  const {
    quickProduct,
    setQuickProduct,
    addToCart,
    openCheckoutWithProduct,
    toggleCompare,
    isComparing
  } = useShop();

  const { t } = useLanguage();
  const [activeImgIndex, setActiveImgIndex] = useState(0);

  useEffect(() => {
    setActiveImgIndex(0);
  }, [quickProduct]);

  if (!quickProduct) return null;

  const images = quickProduct.images && quickProduct.images.length > 0
    ? quickProduct.images.map(i => i.imageUrl)
    : ["https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80"];

  const discount = quickProduct.discountPrice && quickProduct.price > quickProduct.discountPrice
    ? Math.round(((quickProduct.price - quickProduct.discountPrice) / quickProduct.price) * 100)
    : 0;

  const handleNext = () => {
    if (images.length <= 1) return;
    setActiveImgIndex((prev) => (prev + 1) % images.length);
  };

  const handlePrev = () => {
    if (images.length <= 1) return;
    setActiveImgIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={() => setQuickProduct(null)}
      />

      {/* Modal Dialog */}
      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70">
          <div className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
            {t("quickView.title")}
          </div>
          <button
            className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 transition-colors text-sm font-bold cursor-pointer"
            type="button"
            onClick={() => setQuickProduct(null)}
            aria-label={t("quickView.close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Grid */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[75vh] overflow-y-auto">
          {/* Media Column */}
          <div className="flex flex-col gap-3">
            <div className="relative aspect-square w-full rounded-2xl bg-slate-50 dark:bg-slate-950 p-4 flex items-center justify-center border border-slate-200 dark:border-slate-800 overflow-hidden select-none group">
              <img
                key={activeImgIndex}
                src={images[activeImgIndex]}
                alt={quickProduct.name}
                className="w-full h-full object-contain transition-all duration-300"
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-800/90 hover:bg-white text-slate-900 dark:text-white shadow-md border border-slate-200 dark:border-slate-800 flex items-center justify-center transition-all cursor-pointer"
                    aria-label={t("common.previousImage")}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-800/90 hover:bg-white text-slate-900 dark:text-white shadow-md border border-slate-200 dark:border-slate-800 flex items-center justify-center transition-all cursor-pointer"
                    aria-label={t("common.nextImage")}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-bold backdrop-blur-sm">
                    {activeImgIndex + 1} / {images.length}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImgIndex(i)}
                    className={`relative w-14 h-14 rounded-xl border-2 p-1 bg-white dark:bg-slate-900 shrink-0 transition-all cursor-pointer overflow-hidden ${
                      activeImgIndex === i
                        ? "border-indigo-600 ring-2 ring-indigo-200 shadow-sm"
                        : "border-slate-200 dark:border-slate-800 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details Column */}
          <div className="flex flex-col">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800">
                {quickProduct.categoryName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                {quickProduct.brandName}
              </span>
              {discount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                  {t("wishlistDrawer.off", { pct: discount })}
                </span>
              )}
            </div>

            <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white mb-1 leading-snug">
              {quickProduct.name}
            </h3>

            <div className="text-xs text-slate-400 mb-3">
              SKU: <span className="font-mono">{quickProduct.sku}</span>
            </div>

            {/* Price Box */}
            <div className="flex items-baseline gap-2 mb-4 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                {quickProduct.finalPrice.toLocaleString()} {t("common.egp")}
              </span>
              {Boolean(quickProduct.discountPrice && quickProduct.price > quickProduct.discountPrice) && (
                <s className="text-xs text-slate-400 line-through">
                  {quickProduct.price.toLocaleString()} {t("common.egp")}
                </s>
              )}
            </div>

            {/* Highlights */}
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 mb-4 bg-indigo-50/50 dark:bg-indigo-950/40 p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/50">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("quickView.warranty")}</span>
              </div>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("quickView.inspect")}</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("quickView.delivery")}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2 mt-auto">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold h-11 rounded-xl text-xs sm:text-sm shadow-md transition-colors cursor-pointer"
                  onClick={() => addToCart(quickProduct, 1)}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t("wishlistDrawer.addToCart")}</span>
                </button>

                <button
                  type="button"
                  className="flex items-center justify-center bg-slate-900 hover:bg-black text-white font-bold h-11 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
                  onClick={() => {
                    setQuickProduct(null);
                    openCheckoutWithProduct(quickProduct);
                  }}
                >
                  <span>{t("quickView.buyNow")}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => toggleCompare(quickProduct.id)}
                  className={`flex items-center justify-center gap-1.5 h-9 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    isComparing(quickProduct.id)
                      ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 text-indigo-700 dark:text-indigo-300"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>{isComparing(quickProduct.id) ? t("quickView.inComparison") : t("quickView.compareSpecs")}</span>
                </button>

                <Link
                  to={`/products/${quickProduct.id}`}
                  onClick={() => setQuickProduct(null)}
                  className="flex items-center justify-center h-9 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                >
                  {t("quickView.fullSpecs")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
