import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Copy, Check, MessageSquare, CreditCard, Lock, AlertCircle, Smartphone, Landmark, LogIn } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements
} from "@stripe/react-stripe-js";
import { useLanguage } from "../../context/LanguageContext";
import { useShop } from "../../context/ShopContext";
import { orderService } from "../../services/orderService";

export interface StripePaymentHandle {
  confirmPayment: (clientSecret: string, billingName: string) => Promise<string>;
}

interface PaymentDetailsPanelProps {
  effectivePaymentMethod: "CashOnDelivery" | "InstaPay" | "SmartWallet" | "Stripe";
  amount: number;
  onStripeHandle?: (handle: StripePaymentHandle | null) => void;
}

const INSTAPAY_HANDLE = "techxpress@instapay";
const TRANSFER_PHONE = "01065712366";
const WHATSAPP_NUMBER = "201065712366";

function formatStripeError(
  error: { code?: string; message?: string },
  isAr: boolean
): string {
  const rawMsg = (error.message || "").toLowerCase();
  const isDeclinedOrTestMode =
    error.code === "card_declined" ||
    rawMsg.includes("test mode") ||
    rawMsg.includes("non test card") ||
    rawMsg.includes("non-test card") ||
    rawMsg.includes("docs/testing");

  if (isDeclinedOrTestMode) {
    return isAr
      ? "تم رفض البطاقة: لا يوجد رصيد كافٍ أو بيانات البطاقة غير صحيحة."
      : "Your card was declined due to insufficient funds or incorrect card details.";
  }

  return error.message || (isAr ? "فشلت عملية الدفع." : "Payment failed.");
}

function StripeCardFields({
  onStripeHandle
}: {
  onStripeHandle?: (handle: StripePaymentHandle | null) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { language } = useLanguage();
  const isAr = language === "ar";
  const [cardError, setCardError] = useState("");

  useEffect(() => {
    if (!stripe || !elements) {
      onStripeHandle?.(null);
      return;
    }

    onStripeHandle?.({
      confirmPayment: async (clientSecret: string, billingName: string) => {
        setCardError("");
        const cardNumber = elements.getElement(CardNumberElement);
        if (!cardNumber) {
          throw new Error(isAr ? "يرجى إدخال بيانات البطاقة." : "Card input is not ready.");
        }

        const result = await stripe.confirmCardPayment(clientSecret, {
          payment_method: {
            card: cardNumber,
            billing_details: { name: billingName || "TechXpress Customer" }
          }
        });

        if (result.error) {
          const friendlyMsg = formatStripeError(result.error, isAr);
          setCardError(friendlyMsg);
          throw new Error(friendlyMsg);
        }

        if (!result.paymentIntent || result.paymentIntent.status !== "succeeded") {
          throw new Error(isAr ? "لم تكتمل عملية الدفع." : "Payment did not succeed.");
        }

        return result.paymentIntent.id;
      }
    });

    return () => {
      onStripeHandle?.(null);
    };
  }, [stripe, elements, onStripeHandle, isAr]);

  const elementOptions = useMemo(
    () => ({
      style: {
        base: {
          fontSize: "14px",
          color: "#0f172a",
          fontFamily: "system-ui, -apple-system, sans-serif",
          "::placeholder": { color: "#94a3b8" }
        },
        invalid: { color: "#e11d48" }
      }
    }),
    []
  );

  return (
    <div className="space-y-3" dir="ltr">
      <div>
        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
          {isAr ? "رقم البطاقة (Card Number)" : "Card Number"}
        </label>
        <div className="h-10 px-3 flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white">
          <CardNumberElement
            options={elementOptions}
            className="w-full"
            onChange={(e) => setCardError(e.error ? formatStripeError(e.error, isAr) : "")}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
            {isAr ? "تاريخ الانتهاء (MM/YY)" : "Expiry Date (MM/YY)"}
          </label>
          <div className="h-10 px-3 flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white">
            <CardExpiryElement
              options={elementOptions}
              className="w-full"
              onChange={(e) => setCardError(e.error ? formatStripeError(e.error, isAr) : "")}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
            {isAr ? "رمز الأمان (CVC)" : "Security Code (CVC)"}
          </label>
          <div className="h-10 px-3 flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white">
            <CardCvcElement
              options={elementOptions}
              className="w-full"
              onChange={(e) => setCardError(e.error ? formatStripeError(e.error, isAr) : "")}
            />
          </div>
        </div>
      </div>

      {cardError && (
        <div
          dir={isAr ? "rtl" : "ltr"}
          className="text-[11px] font-semibold text-rose-600 flex items-center gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{cardError}</span>
        </div>
      )}
    </div>
  );
}

export default function PaymentDetailsPanel({
  effectivePaymentMethod,
  amount,
  onStripeHandle
}: PaymentDetailsPanelProps) {
  const { language, t } = useLanguage();
  const isAr = language === "ar";
  const { isAuthenticated, setIsCheckoutOpen } = useShop();
  const navigate = useNavigate();
  const location = useLocation();

  const handleGoToLogin = () => {
    setIsCheckoutOpen(false);
    navigate("/login", { state: { from: location } });
  };

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [publishableKey, setPublishableKey] = useState<string>(
    import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || ""
  );
  const [configLoaded, setConfigLoaded] = useState(false);

  useEffect(() => {
    if (effectivePaymentMethod !== "Stripe") {
      onStripeHandle?.(null);
      return;
    }

    if (publishableKey) {
      setConfigLoaded(true);
      return;
    }

    let cancelled = false;
    orderService.getStripeConfig().then((cfg) => {
      if (!cancelled) {
        if (cfg.publishableKey) {
          setPublishableKey(cfg.publishableKey);
        }
        setConfigLoaded(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [effectivePaymentMethod, publishableKey, onStripeHandle]);

  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey]
  );

  const handleCopy = (value: string, key: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (effectivePaymentMethod === "CashOnDelivery") {
    return null;
  }

  if (effectivePaymentMethod === "InstaPay") {
    const waText = isAr
      ? `مرحباً TechXpress، قمت بتحويل مبلغ ${amount.toLocaleString()} ج.م عبر إنستا باي لحساب (${INSTAPAY_HANDLE}) ومرفق صورة إيصال التحويل.`
      : `Hello TechXpress, I transferred ${amount.toLocaleString()} EGP via InstaPay (${INSTAPAY_HANDLE}) and attached the transfer screenshot.`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

    return (
      <div className="p-4 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-900 dark:text-cyan-200">
          <Landmark className="w-4 h-4 text-cyan-600 shrink-0" />
          <span>{isAr ? "تفاصيل التحويل عبر إنستا باي (InstaPay)" : "InstaPay Transfer Details"}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200/80 dark:border-slate-800">
            <div>
              <div className="text-[10px] text-slate-500">{isAr ? "عنوان الدفع (IPA)" : "InstaPay Address"}</div>
              <div className="font-mono font-black text-slate-900 dark:text-white select-all">{INSTAPAY_HANDLE}</div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(INSTAPAY_HANDLE, "ipa")}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-100 text-slate-700 dark:text-slate-200 cursor-pointer"
              title={t("payment.copy")}
            >
              {copiedField === "ipa" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-cyan-200/80 dark:border-slate-800">
            <div>
              <div className="text-[10px] text-slate-500">{isAr ? "أو برقم الهاتف" : "Or Phone Number"}</div>
              <div className="font-mono font-black text-slate-900 dark:text-white select-all" dir="ltr">{TRANSFER_PHONE}</div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(TRANSFER_PHONE, "ipa-phone")}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-100 text-slate-700 dark:text-slate-200 cursor-pointer"
              title={t("payment.copy")}
            >
              {copiedField === "ipa-phone" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-cyan-900/80 dark:text-cyan-200/80 leading-relaxed">
          {isAr
            ? `حوّل مبلغ ${amount.toLocaleString()} ج.م، ثم اضغط على زر الواتساب لإرسال صورة التحويل لتأكيد الطلب فوراً.`
            : `Transfer ${amount.toLocaleString()} EGP, then click the WhatsApp button below to send your transfer screenshot.`}
        </p>

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-extrabold shadow-sm transition-colors"
        >
          <MessageSquare className="w-4 h-4 fill-current" />
          <span>{isAr ? "إرسال صورة التحويل عبر واتساب" : "Send Transfer Screenshot via WhatsApp"}</span>
        </a>
      </div>
    );
  }

  if (effectivePaymentMethod === "SmartWallet") {
    const waText = isAr
      ? `مرحباً TechXpress، قمت بتحويل مبلغ ${amount.toLocaleString()} ج.م عبر المحفظة الذكية على رقم (${TRANSFER_PHONE}) ومرفق صورة إيصال التحويل.`
      : `Hello TechXpress, I transferred ${amount.toLocaleString()} EGP via Smart Wallet to (${TRANSFER_PHONE}) and attached the transfer screenshot.`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

    return (
      <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-rose-900 dark:text-rose-200">
          <Smartphone className="w-4 h-4 text-rose-600 shrink-0" />
          <span>
            {isAr
              ? "تفاصيل التحويل عبر المحفظة الذكية (فودافون / أورانج / اتصالات كاش)"
              : "Smart Wallet Transfer Details (Vodafone / Orange / Etisalat Cash)"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-slate-800 text-xs">
          <div>
            <div className="text-[10px] text-slate-500">
              {isAr ? "رقم المحفظة للتحويل" : "Wallet Number"}
            </div>
            <div className="font-mono text-sm font-black text-slate-900 dark:text-white select-all" dir="ltr">
              {TRANSFER_PHONE}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(TRANSFER_PHONE, "wallet")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
          >
            {copiedField === "wallet" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isAr ? "تم النسخ" : "Copied"}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{isAr ? "نسخ الرقم" : "Copy"}</span>
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] text-rose-900/80 dark:text-rose-200/80 leading-relaxed">
          {isAr
            ? `حوّل مبلغ ${amount.toLocaleString()} ج.م على رقم المحفظة، ثم أرسل صورة التحويل على الواتساب لتفعيل الطلب.`
            : `Transfer ${amount.toLocaleString()} EGP to the wallet number, then send the transfer screenshot via WhatsApp.`}
        </p>

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-extrabold shadow-sm transition-colors"
        >
          <MessageSquare className="w-4 h-4 fill-current" />
          <span>{isAr ? "إرسال صورة التحويل عبر واتساب" : "Send Transfer Screenshot via WhatsApp"}</span>
        </a>
      </div>
    );
  }

  // Stripe embedded card fields
  return (
    <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-950 dark:text-indigo-200">
          <CreditCard className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>{isAr ? "بيانات البطاقة البنكية" : "Card Details"}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
          <Lock className="w-3 h-3" />
          SSL
        </span>
      </div>

      {!isAuthenticated && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isAr
                ? "يجب تسجيل الدخول أولاً للدفع عبر Stripe."
                : "Sign in is required to pay with Stripe."}
            </span>
          </div>
          <button
            type="button"
            onClick={handleGoToLogin}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{isAr ? "تسجيل الدخول" : "Sign In"}</span>
          </button>
        </div>
      )}

      {stripePromise ? (
        <Elements stripe={stripePromise}>
          <StripeCardFields onStripeHandle={onStripeHandle} />
        </Elements>
      ) : (
        <div className="space-y-3" dir="ltr">
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
              {isAr ? "رقم البطاقة (Card Number)" : "Card Number"}
            </label>
            <input
              type="text"
              disabled
              placeholder="4242 •••• •••• 4242"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                {isAr ? "تاريخ الانتهاء (MM/YY)" : "Expiry Date (MM/YY)"}
              </label>
              <input
                type="text"
                disabled
                placeholder="12 / 28"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                {isAr ? "رمز الأمان (CVC)" : "Security Code (CVC)"}
              </label>
              <input
                type="text"
                disabled
                placeholder="123"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-xs font-mono text-slate-500"
              />
            </div>
          </div>

          {configLoaded && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed" dir={isAr ? "rtl" : "ltr"}>
              {isAr
                ? "لتفعيل خانات البطاقة الحقيقية في وضع التجربة، أضف Stripe:PublishableKey (pk_test_...) و Stripe:SecretKey (sk_test_...) في إعدادات الـ Backend ثم أعد تشغيل السيرفر."
                : "To activate live test card fields, set Stripe:PublishableKey (pk_test_...) and Stripe:SecretKey (sk_test_...) in Backend configuration and restart the server."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
