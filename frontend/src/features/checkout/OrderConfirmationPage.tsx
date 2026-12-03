import { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Truck, ShieldCheck, MessageSquare, Clock, ShoppingBag, Copy, KeyRound } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useShop } from "../../context/ShopContext";
import { orderService } from "../../services/orderService";
import { toast } from "sonner";

export default function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { t } = useLanguage();
  const { clearCart } = useShop();
  const [orderData, setOrderData] = useState<any>(null);
  const [isVerifyingStripe, setIsVerifyingStripe] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("techxpress_last_order");
      if (stored) setOrderData(JSON.parse(stored));
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (!sessionId) return;

    let cancelled = false;
    setIsVerifyingStripe(true);
    orderService
      .verifyStripeSession(sessionId)
      .then((res) => {
        if (cancelled) return;
        if (res.paymentStatus === "Paid") {
          clearCart();
          setOrderData((prev: any) => {
            const next = {
              ...(prev || {}),
              orderNumber: res.orderNumber || prev?.orderNumber,
              paymentMethod: t("orderConfirm.paidStatus"),
              status: res.orderStatus,
            };
            localStorage.setItem("techxpress_last_order", JSON.stringify(next));
            return next;
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsVerifyingStripe(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, clearCart, t]);

  const orderNumber = id || orderData?.orderNumber || t("orderConfirm.pendingRef");
  const customerName = orderData?.customerName || t("orderConfirm.valuedCustomer");
  const items = orderData?.items || [];
  const totalAmount = orderData?.totalAmount || 0;
  const paymentMethod = orderData?.paymentMethod || "CashOnDelivery";
  const governorate = orderData?.governorate || "Egypt";
  const guestToken = orderData?.guestAccessToken as string | undefined;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <span className="text-xs font-black uppercase tracking-wider text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-200">
            {isVerifyingStripe ? t("orderConfirm.verifyingPayment") : t("orderConfirm.badge")}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black mt-3">
            {t("orderConfirm.thankYou", { name: customerName })}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto mt-2">
            {t("orderConfirm.desc")}
          </p>

          <div className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm">
            <span className="text-slate-400">{t("orderConfirm.trackingNumber")}</span>
            <span className="font-mono font-black text-indigo-600 select-all">#{orderNumber}</span>
          </div>
        </div>

        {guestToken && (
          <div className="p-5 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2 text-xs">
            <div className="font-black text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <KeyRound className="w-4 h-4" /> {t("orderConfirm.guestTokenTitle")}
            </div>
            <p className="text-amber-800 dark:text-amber-300">
              {t("orderConfirm.guestTokenDesc", { orderNumber })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border font-mono font-bold select-all">{guestToken}</code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(guestToken);
                  toast.success(t("orderConfirm.tokenCopied"));
                }}
                className="px-3 h-8 rounded-lg bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> {t("payment.copy")}
              </button>
              <Link
                to={`/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(guestToken)}`}
                className="px-3 h-8 rounded-lg bg-indigo-600 text-white font-bold inline-flex items-center"
              >
                {t("orderConfirm.openTracker")}
              </Link>
            </div>
          </div>
        )}

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-xs font-extrabold uppercase text-slate-400 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" /> {t("orderConfirm.pipelineTitle")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div><strong>1. {t("orderConfirm.step1Title")}</strong><div className="text-slate-500">{t("orderConfirm.step1Desc")}</div></div>
            <div><strong>2. {t("orderConfirm.step2Title")}</strong><div className="text-slate-500">{t("orderConfirm.step2Desc")}</div></div>
            <div className="opacity-60"><strong>3. {t("orderConfirm.step3Title")}</strong><div className="text-slate-500">{t("orderConfirm.step3Desc", { gov: governorate })}</div></div>
            <div className="opacity-60"><strong>4. {t("orderConfirm.step4Title")}</strong><div className="text-slate-500">{t("orderConfirm.step4Desc")}</div></div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="font-bold uppercase text-slate-400 flex items-center gap-1.5"><Truck className="w-4 h-4 text-indigo-600" /> {t("orderConfirm.deliveryDetails")}</div>
            <div className="flex justify-between"><span>{t("orderConfirm.recipient")}</span><strong>{customerName}</strong></div>
            {orderData?.phone && <div className="flex justify-between"><span>{t("orderConfirm.phoneLabel")}</span><strong>{orderData.phone}</strong></div>}
            <div className="flex justify-between"><span>{t("orderConfirm.destination")}</span><strong>{governorate} {orderData?.street ? `— ${orderData.street}` : ""}</strong></div>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="font-bold uppercase text-slate-400 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> {t("orderConfirm.paymentWarranties")}</div>
            <div className="flex justify-between"><span>{t("orderConfirm.method")}</span><strong>{paymentMethod === "CashOnDelivery" ? t("paymentMethod.CashOnDelivery") : paymentMethod === "InstaPay" ? t("paymentMethod.InstaPay") : paymentMethod === "SmartWallet" ? t("paymentMethod.SmartWallet") : paymentMethod}</strong></div>
            <div className="flex justify-between"><span>{t("orderConfirm.total")}</span><strong className="text-indigo-600 text-base">{totalAmount.toLocaleString()} EGP</strong></div>
          </div>
        </div>

        {items.length > 0 && (
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <h3 className="font-bold uppercase text-slate-400">{t("orderConfirm.itemsCount", { count: items.length })}</h3>
            {items.map((item: any, idx: number) => (
              <div key={idx} className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <span>{item.name} × {item.quantity}</span>
                <strong>{((item.price || 0) * (item.quantity || 1)).toLocaleString()} EGP</strong>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-3">
            <Link to="/products" className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-indigo-600 text-white text-xs font-bold">
              <ShoppingBag className="w-4 h-4" /> {t("cartPage.continueShopping")}
            </Link>
            {orderData?.orderId ? (
              <Link to={`/orders/${orderData.orderId}`} className="inline-flex items-center px-5 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold">
                {t("orderConfirm.viewOrderDetails")}
              </Link>
            ) : (
              <Link to="/orders" className="inline-flex items-center px-5 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold">
                {t("orderConfirm.viewAllOrders")}
              </Link>
            )}
          </div>
          <a
            href={`https://wa.me/201065712366?text=${encodeURIComponent(t("orderConfirm.waInquiry", { orderNumber }))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-emerald-600 text-white text-xs font-bold"
          >
            <MessageSquare className="w-4 h-4" /> {t("orderConfirm.trackWhatsappLive")}
          </a>
        </div>
      </div>
    </div>
  );
}
