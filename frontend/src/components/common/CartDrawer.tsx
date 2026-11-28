import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { X, ShoppingBag, Trash2, ArrowRight, Truck } from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";

export default function CartDrawer() {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    totalCartCount,
    cartSubtotal,
    isFreeShipping,
    updateCartQty,
    removeFromCart,
    setIsCheckoutOpen
  } = useShop();

  const { t, isRTL } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isCartOpen) {
      setMounted(true);
      const timer = setTimeout(() => {
        setVisible(true);
      }, 25);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
      const timer = setTimeout(() => {
        setMounted(false);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isCartOpen]);

  if (!mounted) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-500 ease-out ${
          visible ? "opacity-100" : "opacity-0"
        }`}
        onClick={() => setIsCartOpen(false)}
      />

      {/* Drawer Panel */}
      <aside
        className={`fixed inset-y-0 ${isRTL ? "right-0" : "left-0"} z-50 w-full max-w-md bg-white dark:bg-slate-900 shadow-2xl flex flex-col transition-transform duration-500 ease-out transform ${
          visible ? "translate-x-0" : isRTL ? "translate-x-full" : "-translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70">
          <div className="flex items-center gap-2.5 font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
            <ShoppingBag className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>{t("cartDrawer.title", { count: totalCartCount })}</span>
          </div>
          <button
            className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 transition-colors text-sm font-bold cursor-pointer"
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label={t("cartDrawer.close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-950/50 border-b border-indigo-100 dark:border-indigo-900/50">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center justify-between">
            {isFreeShipping ? (
              <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("cartDrawer.freeShippingReached")}</span>
              </span>
            ) : (
              <span>
                {t("cartDrawer.addMoreForFree", { amount: (5000 - cartSubtotal).toLocaleString() })}
              </span>
            )}
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (cartSubtotal / 5000) * 100)}%` }}
            />
          </div>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12 px-4">
              <div className="w-16 h-16 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-3xl mb-3">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-1">{t("cartDrawer.emptyTitle")}</h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xs mb-5 leading-relaxed">
                {t("cartDrawer.emptyDesc")}
              </p>
              <Link
                to="/products"
                onClick={() => setIsCartOpen(false)}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-md transition-colors"
              >
                <span>{t("cartDrawer.browseProducts")}</span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.selectedColor || ''}`}
                className="flex items-center gap-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-200 transition-colors shadow-sm"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-950 p-1 border border-slate-100 dark:border-slate-800/80 shrink-0 flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      className="w-full h-full object-contain"
                      src={item.imageUrl}
                      alt={item.name}
                    />
                  ) : (
                    <div className="text-xs text-slate-400 font-bold">Tech</div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate mb-1" title={item.name}>
                    {item.name}
                  </h4>
                  <div className="text-xs font-black text-indigo-600 dark:text-indigo-400 mb-2">
                    {item.price.toLocaleString()} {t("common.egp")}
                  </div>

                  {/* Controls */}
                  <div className="flex items-center justify-between">
                    {/* Stepper */}
                    <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-950">
                      <button
                        type="button"
                        className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold text-sm cursor-pointer"
                        onClick={() => updateCartQty(item.productId, -1)}
                        aria-label={t("cartDrawer.decreaseQty")}
                      >
                        -
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-slate-900 dark:text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold text-sm cursor-pointer"
                        onClick={() => updateCartQty(item.productId, 1)}
                        aria-label={t("cartDrawer.increaseQty")}
                      >
                        +
                      </button>
                    </div>

                    {/* Delete */}
                    <button
                      type="button"
                      className="text-xs font-semibold text-rose-500 hover:text-rose-700 flex items-center gap-1 cursor-pointer p-1"
                      onClick={() => removeFromCart(item.productId)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t("cartDrawer.remove")}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
            <div className="flex items-center justify-between text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
              <span>{t("cartDrawer.subtotal")}</span>
              <span className="font-black text-lg text-indigo-600 dark:text-indigo-400">
                {cartSubtotal.toLocaleString()} {t("common.egp")}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/cart"
                onClick={() => setIsCartOpen(false)}
                className="flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm h-11 rounded-xl transition-colors"
              >
                {t("cartDrawer.viewFullCart")}
              </Link>
              <button
                type="button"
                className="flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs sm:text-sm h-11 rounded-xl shadow-md transition-transform active:scale-95 cursor-pointer"
                onClick={() => {
                  setIsCartOpen(false);
                  setIsCheckoutOpen(true);
                }}
              >
                {t("cartDrawer.fastCheckout")}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
