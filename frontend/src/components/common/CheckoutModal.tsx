import { useState, useRef, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { X, CheckCircle2, Shield, Phone, MessageSquare, AlertCircle, LogIn } from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { EGYPT_GOVERNORATES } from "../../types/cart";
import { orderService } from "../../services/orderService";
import PaymentDetailsPanel, { type StripePaymentHandle } from "./PaymentDetailsPanel";

export default function CheckoutModal() {
  const location = useLocation();
  const {
    isCheckoutOpen,
    setIsCheckoutOpen,
    totalCartCount,
    cartSubtotal,
    isFreeShipping,
    shippingFee,
    cartTotal,
    selectedGov,
    setSelectedGov,
    clearCart,
    cart,
    syncCartToBackend,
    isAuthenticated
  } = useShop();

  const { t, language, isRTL } = useLanguage();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [paymentGroup, setPaymentGroup] = useState<"CashOnDelivery" | "Digital" | "Stripe">("CashOnDelivery");
  const [digitalMethod, setDigitalMethod] = useState<"InstaPay" | "SmartWallet">("InstaPay");
  const effectivePaymentMethod = paymentGroup === "Digital" ? digitalMethod : paymentGroup;
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [stripeHandle, setStripeHandle] = useState<StripePaymentHandle | null>(null);
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());
  const [completedOrder, setCompletedOrder] = useState<{
    orderRef: string;
    whatsappUrl: string;
  } | null>(null);

  if (!isCheckoutOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!isAuthenticated) {
      errors.payment = "Please sign in before placing an order.";
    }
    if (!customerName.trim()) {
      errors.name = t("checkoutModal.errName");
    }
    if (!customerPhone.trim() || !/^\+?[0-9\s\-]{7,20}$/.test(customerPhone.trim())) {
      errors.phone = t("checkoutModal.errPhone");
    }
    if (!customerAddress.trim()) {
      errors.address = t("checkoutModal.errAddress");
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    setFormErrors({});

    try {
      const synced = await syncCartToBackend();
      if (!synced) {
        setFormErrors({ payment: "Could not synchronize cart with server. Please try again." });
        return;
      }

      const address = await orderService.createAddress({
        recipientName: customerName.trim(),
        phoneNumber: customerPhone.trim(),
        city: selectedGov.name,
        street: customerAddress.trim(),
        isDefault: false
      });

      const created = await orderService.createOrder(
        {
          addressId: address.id,
          paymentMethod: effectivePaymentMethod,
          shippingZoneId: selectedGov.zoneId
        },
        idempotencyKeyRef.current
      );
      idempotencyKeyRef.current = crypto.randomUUID();

      const activeRef = created.orderNumber;
      const createdOrderId = created.id;

      if (effectivePaymentMethod === "Stripe") {
        const completedOrderData = {
          orderId: createdOrderId,
          orderNumber: activeRef,
          createdAt: created.createdAt,
          customerName: customerName.trim(),
          phone: customerPhone.trim(),
          governorate: selectedGov.name,
          city: selectedGov.name,
          street: customerAddress.trim(),
          items: cart,
          subtotal: created.subtotal,
          shippingFee: created.shippingCost,
          discountAmount: created.discountAmount,
          totalAmount: created.totalAmount,
          paymentMethod: "Stripe (Card)",
          status: created.status
        };
        localStorage.setItem("techxpress_last_order", JSON.stringify(completedOrderData));

        if (stripeHandle) {
          const intent = await orderService.createPaymentIntent(createdOrderId);
          const confirmedIntentId = await stripeHandle.confirmPayment(intent.clientSecret, customerName.trim());
          await orderService.verifyPaymentIntent(confirmedIntentId);

          const itemsList = cart.map((i) => `• ${i.name} (Qty: ${i.quantity})`).join("\n");
          const msg = `Hello TechXpress,\nI have paid for Order *#${activeRef}* via Stripe:\nCustomer: ${customerName}\nPhone: ${customerPhone}\nCity: ${selectedGov.name}\nAddress: ${customerAddress}\n\n*Items:*\n${itemsList}\n\n*Total Paid:* ${created.totalAmount.toLocaleString()} EGP`;
          const waUrl = `https://wa.me/201065712366?text=${encodeURIComponent(msg)}`;
          setCompletedOrder({ orderRef: activeRef, whatsappUrl: waUrl });
          clearCart();
          return;
        } else {
          const origin = window.location.origin;
          const stripeSession = await orderService.createStripeCheckoutSession(
            createdOrderId,
            `${origin}/order-confirmation/${activeRef}?session_id={CHECKOUT_SESSION_ID}`,
            `${origin}/checkout?payment=cancelled&order=${activeRef}`
          );
          window.location.href = stripeSession.url;
          return;
        }
      }

      const paymentLabel =
        effectivePaymentMethod === "CashOnDelivery"
          ? "Cash on Delivery (after inspection)"
          : effectivePaymentMethod === "InstaPay"
            ? "InstaPay Egypt"
            : "Smart Wallet";

      const itemsList = cart.map((i) => `• ${i.name} (Qty: ${i.quantity})`).join("\n");
      const msg = `Hello TechXpress,\nI have submitted Order *#${activeRef}*:\nCustomer: ${customerName}\nPhone: ${customerPhone}\nCity: ${selectedGov.name}\nAddress: ${customerAddress}\nPayment: ${paymentLabel}\n\n*Items:*\n${itemsList}\n\n*Total Amount:* ${created.totalAmount.toLocaleString()} EGP`;
      const waUrl = `https://wa.me/201065712366?text=${encodeURIComponent(msg)}`;

      setCompletedOrder({
        orderRef: activeRef,
        whatsappUrl: waUrl
      });
      clearCart();
    } catch (err: any) {
      setFormErrors({ payment: err?.response?.data?.message || err?.message || "Failed to submit order." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={() => setIsCheckoutOpen(false)}
      />

      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70">
          <div>
            <h3 className="font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white">
              {t("checkoutModal.title")}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t("checkoutModal.subtitle")}
            </p>
          </div>
          <button
            className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 transition-colors text-sm font-bold cursor-pointer"
            type="button"
            onClick={() => setIsCheckoutOpen(false)}
            aria-label={t("checkoutModal.close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedOrder ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center mx-auto text-3xl">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <h3 className="font-extrabold text-xl text-slate-900 dark:text-white">
              {t("checkoutModal.successTitle")}
            </h3>

            <div className="bg-indigo-50 dark:bg-indigo-950/60 border-2 border-dashed border-indigo-300 rounded-2xl p-4 my-4 text-indigo-950 dark:text-indigo-100">
              <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">{t("checkoutModal.trackingCode")}</span>
              <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 tracking-wider my-1">
                #{completedOrder.orderRef}
              </div>
              <small className="text-[11px] text-indigo-700 dark:text-indigo-300">
                {t("checkoutModal.keepCode")}
              </small>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
              {t("checkoutModal.fulfillmentDesc")}
            </p>

            <div className="space-y-2 pt-2">
              <a
                href={completedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white font-extrabold h-12 rounded-xl text-sm shadow-md transition-colors"
              >
                <MessageSquare className="w-4 h-4 fill-current" />
                <span>{t("checkoutModal.trackWhatsapp", { ref: completedOrder.orderRef })}</span>
              </a>

              <button
                type="button"
                className="w-full border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold h-10 rounded-xl text-xs transition-colors cursor-pointer"
                onClick={() => {
                  setCompletedOrder(null);
                  setIsCheckoutOpen(false);
                }}
              >
                {t("checkoutModal.returnStore")}
              </button>
            </div>
          </div>
        ) : (
          <form className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto" onSubmit={handleSubmit}>
            {!isAuthenticated && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                  Sign in is required to complete your order.
                </span>
                <Link
                  to="/login"
                  state={{ from: location }}
                  onClick={() => setIsCheckoutOpen(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t("common.signIn")}</span>
                </Link>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-100">{t("checkoutModal.fullName")}</label>
              <input
                type="text"
                placeholder={t("checkoutModal.fullNamePlaceholder")}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className={`w-full h-11 px-3.5 rounded-xl border text-sm outline-none transition-colors ${
                  formErrors.name ? "border-rose-500 focus:border-rose-500" : "border-slate-300 dark:border-slate-700 focus:border-indigo-600"
                }`}
              />
              {formErrors.name && (
                <span className="text-[11px] font-semibold text-rose-500">{formErrors.name}</span>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-100">{t("checkoutModal.phone")}</label>
              <div className="relative">
                <input
                  type="tel"
                  placeholder="01xxxxxxxxx"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className={`w-full h-11 px-3.5 ${isRTL ? "pl-10" : "pr-10"} rounded-xl border text-sm outline-none transition-colors ${
                    formErrors.phone ? "border-rose-500 focus:border-rose-500" : "border-slate-300 dark:border-slate-700 focus:border-indigo-600"
                  }`}
                />
                <Phone className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "left-3.5" : "right-3.5"} top-1/2 -translate-y-1/2 pointer-events-none`} />
              </div>
              {formErrors.phone && (
                <span className="text-[11px] font-semibold text-rose-500">{formErrors.phone}</span>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-100">{t("checkoutModal.gov")}</label>
              <select
                value={selectedGov.id}
                onChange={(e) => {
                  const g = EGYPT_GOVERNORATES.find((gov) => gov.id === e.target.value);
                  if (g) setSelectedGov(g);
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-600 cursor-pointer"
              >
                {EGYPT_GOVERNORATES.map((gov) => (
                  <option key={gov.id} value={gov.id}>
                    {language === "ar" ? gov.nameAr : gov.name} — {gov.shipping === 0 ? t("common.free") : `${gov.shipping} ${t("common.egp")}`} ({gov.days})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-100">{t("checkoutModal.address")}</label>
              <input
                type="text"
                placeholder={t("checkoutModal.addressPlaceholder")}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className={`w-full h-11 px-3.5 rounded-xl border text-sm outline-none transition-colors ${
                  formErrors.address ? "border-rose-500 focus:border-rose-500" : "border-slate-300 dark:border-slate-700 focus:border-indigo-600"
                }`}
              />
              {formErrors.address && (
                <span className="text-[11px] font-semibold text-rose-500">{formErrors.address}</span>
              )}
            </div>

            <div className="pt-2 space-y-2.5">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-100 block">{t("checkoutModal.paymentMethod")}</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold transition-all ${
                  paymentGroup === "CashOnDelivery"
                    ? "border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/50 text-slate-900 dark:text-white ring-1 ring-indigo-500"
                    : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}>
                  <input
                    type="radio"
                    name="paymentGroup"
                    value="CashOnDelivery"
                    checked={paymentGroup === "CashOnDelivery"}
                    onChange={() => setPaymentGroup("CashOnDelivery")}
                    className="accent-indigo-600 shrink-0"
                  />
                  <span>{t("checkoutModal.codOption")}</span>
                </label>

                <label className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold transition-all ${
                  paymentGroup === "Digital"
                    ? "border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/50 text-slate-900 dark:text-white ring-1 ring-indigo-500"
                    : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}>
                  <input
                    type="radio"
                    name="paymentGroup"
                    value="Digital"
                    checked={paymentGroup === "Digital"}
                    onChange={() => setPaymentGroup("Digital")}
                    className="accent-indigo-600 shrink-0"
                  />
                  <span>{t("checkoutModal.walletOrInstapayOption")}</span>
                </label>

                <label className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold transition-all ${
                  paymentGroup === "Stripe"
                    ? "border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/50 text-slate-900 dark:text-white ring-1 ring-indigo-500"
                    : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}>
                  <input
                    type="radio"
                    name="paymentGroup"
                    value="Stripe"
                    checked={paymentGroup === "Stripe"}
                    onChange={() => setPaymentGroup("Stripe")}
                    className="accent-indigo-600 shrink-0"
                  />
                  <span>{t("checkoutModal.stripeOption")}</span>
                </label>
              </div>

              {paymentGroup === "Digital" && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-indigo-200 dark:border-indigo-900/60 space-y-2">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                    {t("checkoutModal.chooseSubMethod")}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-xs font-bold transition-all ${
                      digitalMethod === "InstaPay"
                        ? "border-cyan-600 bg-cyan-50/70 dark:bg-cyan-950/40 text-slate-900 dark:text-white"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    }`}>
                      <input
                        type="radio"
                        name="digitalMethod"
                        value="InstaPay"
                        checked={digitalMethod === "InstaPay"}
                        onChange={() => setDigitalMethod("InstaPay")}
                        className="accent-cyan-600 shrink-0"
                      />
                      <span>{t("checkoutModal.instapayOnly")}</span>
                    </label>

                    <label className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-xs font-bold transition-all ${
                      digitalMethod === "SmartWallet"
                        ? "border-cyan-600 bg-cyan-50/70 dark:bg-cyan-950/40 text-slate-900 dark:text-white"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    }`}>
                      <input
                        type="radio"
                        name="digitalMethod"
                        value="SmartWallet"
                        checked={digitalMethod === "SmartWallet"}
                        onChange={() => setDigitalMethod("SmartWallet")}
                        className="accent-cyan-600 shrink-0"
                      />
                      <span>{t("checkoutModal.smartWalletOnly")}</span>
                    </label>
                  </div>
                </div>
              )}

              <PaymentDetailsPanel
                effectivePaymentMethod={effectivePaymentMethod}
                amount={cartSubtotal}
                onStripeHandle={setStripeHandle}
              />

              {formErrors.payment && (
                <span className="text-[11px] font-semibold text-rose-500 block">{formErrors.payment}</span>
              )}
            </div>

            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <div className="flex justify-between">
                <span>{t("checkoutModal.itemsSubtotal", { count: totalCartCount })}</span>
                <span className="font-bold text-slate-900 dark:text-white">{cartSubtotal.toLocaleString()} {t("common.egp")}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("checkoutModal.shipping", { gov: language === "ar" ? selectedGov.nameAr : selectedGov.name })}</span>
                <span className="font-bold text-emerald-600">
                  {isFreeShipping || shippingFee === 0 ? t("checkoutModal.freeShipping") : `${shippingFee.toLocaleString()} ${t("common.egp")}`}
                </span>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                <span>{t("checkoutModal.totalToPay")}</span>
                <span className="text-indigo-600 dark:text-indigo-400 text-base sm:text-lg">{cartTotal.toLocaleString()} {t("common.egp")}</span>
              </div>
            </div>

            <div className="bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-900 leading-relaxed flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{t("checkoutModal.zeroRisk")}</span>
            </div>

            <button
              type="submit"
              disabled={submitting || totalCartCount === 0 || !isAuthenticated}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold h-12 rounded-xl text-sm sm:text-base shadow-lg shadow-indigo-600/20 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              {submitting ? t("checkoutModal.reserving") : t("checkoutModal.confirmOrder", { amount: cartSubtotal.toLocaleString() })}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
