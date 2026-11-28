import { useState, useEffect, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  MessageSquare,
  ShoppingBag,
  AlertCircle
} from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { EGYPT_GOVERNORATES } from "../../types/cart";
import { orderService } from "../../services/orderService";
import PaymentDetailsPanel, { type StripePaymentHandle } from "../../components/common/PaymentDetailsPanel";
import type { AddressDto } from "../../types/order";

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    cart,
    cartSubtotal,
    isFreeShipping,
    selectedGov,
    setSelectedGov,
    shippingFee,
    cartTotal,
    clearCart,
    syncCartToBackend,
    isAuthenticated,
    user
  } = useShop();

  const { t, language, isRTL } = useLanguage();

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phoneNumber || "");
  const [email, setEmail] = useState(user?.email || "");

  const [governorate, setGovernorate] = useState(selectedGov.name);
  const [city, setCity] = useState("");
  const [street, setStreet] = useState("");
  const [building, setBuilding] = useState("");
  const [notes, setNotes] = useState("");

  const [savedAddresses, setSavedAddresses] = useState<AddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [useCustomAddress, setUseCustomAddress] = useState(false);

  const [paymentGroup, setPaymentGroup] = useState<"CashOnDelivery" | "Digital" | "Stripe">("CashOnDelivery");
  const [digitalMethod, setDigitalMethod] = useState<"InstaPay" | "SmartWallet">("InstaPay");
  const paymentMethod = paymentGroup === "Digital" ? digitalMethod : paymentGroup;

  const [promoCode, setPromoCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stripeHandle, setStripeHandle] = useState<StripePaymentHandle | null>(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (searchParams.get("payment") === "cancelled") {
      setFormError(t("checkoutPage.stripeCancelled"));
    }
  }, [searchParams, t]);

  useEffect(() => {
    if (isAuthenticated) {
      orderService.getAddresses().then((res) => {
        if (res && res.length > 0) {
          setSavedAddresses(res);
          const defaultAddr = res.find((a) => a.isDefault) || res[0];
          setSelectedAddressId(defaultAddr.id);
          setUseCustomAddress(false);
        } else {
          setUseCustomAddress(true);
        }
      });
    } else {
      setUseCustomAddress(true);
    }
  }, [isAuthenticated]);

  const handleGovChange = (govName: string) => {
    setGovernorate(govName);
    const found = EGYPT_GOVERNORATES.find((g) => g.name === govName);
    if (found) {
      setSelectedGov(found);
    }
  };

  const applyPromo = () => {
    setPromoError("");
    const code = promoCode.trim().toUpperCase();
    if (code === "TECH10" || code === "WELCOME10") {
      setDiscountAmount(Math.round(cartSubtotal * 0.1));
      setPromoApplied(true);
    } else if (code === "EGYPTFREE") {
      setDiscountAmount(shippingFee);
      setPromoApplied(true);
    } else {
      setPromoError(t("cartPage.promoError"));
    }
  };

  const finalOrderTotal = Math.max(0, cartTotal - discountAmount);

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (cart.length === 0) {
      setFormError(t("cartPage.emptyTitle"));
      return;
    }

    if (!fullName.trim()) {
      setFormError(t("checkoutModal.errName"));
      return;
    }

    const phoneClean = phone.trim();
    const phoneRegex = /^\+?[0-9\s\-]{7,20}$/;
    if (!phoneRegex.test(phoneClean)) {
      setFormError(t("checkoutModal.errPhone"));
      return;
    }

    if (paymentMethod === "Stripe" && !isAuthenticated) {
      setFormError(t("checkoutPage.stripeLoginRequired"));
      return;
    }

    if (useCustomAddress || !selectedAddressId) {
      if (!street.trim() || !city.trim()) {
        setFormError(t("checkoutModal.errAddress"));
        return;
      }
    }

    setIsSubmitting(true);

    try {
      let resolvedAddressId = selectedAddressId;

      if (isAuthenticated && useCustomAddress) {
        try {
          const newAddr = await orderService.createAddress({
            recipientName: fullName,
            phoneNumber: phoneClean,
            city: `${governorate} - ${city}`,
            street: street,
            buildingNumber: building || undefined,
            additionalDetails: notes || undefined,
            isDefault: savedAddresses.length === 0
          });
          resolvedAddressId = newAddr.id;
        } catch {
          resolvedAddressId = 1;
        }
      }

      let orderReference = `TXP-2026-${Math.floor(100000 + Math.random() * 900000)}`;

      let createdOrderId: number | null = null;

      if (isAuthenticated && resolvedAddressId) {
        if (paymentMethod === "Stripe") {
          await syncCartToBackend();
          const createdOrder = await orderService.createOrder({
            addressId: resolvedAddressId,
            paymentMethod: "Stripe"
          });
          orderReference = createdOrder.orderNumber;
          createdOrderId = createdOrder.id;
        } else {
          try {
            await syncCartToBackend();
            const createdOrder = await orderService.createOrder({
              addressId: resolvedAddressId,
              paymentMethod
            });
            if (createdOrder && createdOrder.orderNumber) {
              orderReference = createdOrder.orderNumber;
              createdOrderId = createdOrder.id;
            }
          } catch (orderErr) {
            console.warn("Backend order creation error, using reference fallback:", orderErr);
          }
        }
      }

      const paymentMethodLabel =
        paymentMethod === "CashOnDelivery"
          ? "Cash on Delivery"
          : paymentMethod === "InstaPay"
            ? "InstaPay Egypt"
            : paymentMethod === "SmartWallet"
              ? "Smart Wallet"
              : "Stripe (Card)";

      const completedOrderData = {
        orderId: createdOrderId,
        orderNumber: orderReference,
        createdAt: new Date().toISOString(),
        customerName: fullName,
        phone: phoneClean,
        email: email || "customer@techxpress.eg",
        governorate,
        city: city || "Cairo Central",
        street: street || "Main Avenue",
        building: building || "",
        items: cart,
        subtotal: cartSubtotal,
        shippingFee: isFreeShipping ? 0 : shippingFee,
        discountAmount,
        totalAmount: finalOrderTotal,
        paymentMethod: paymentMethodLabel,
        status: paymentMethod === "Stripe" ? "Pending Payment" : "Pending Inspection"
      };

      localStorage.setItem("techxpress_last_order", JSON.stringify(completedOrderData));

      if (paymentMethod === "Stripe" && createdOrderId) {
        if (stripeHandle) {
          const intent = await orderService.createPaymentIntent(createdOrderId);
          const confirmedIntentId = await stripeHandle.confirmPayment(intent.clientSecret, fullName.trim());
          await orderService.verifyPaymentIntent(confirmedIntentId);

          localStorage.setItem(
            "techxpress_last_order",
            JSON.stringify({
              ...completedOrderData,
              paymentMethod: t("orderConfirm.paidStatus"),
              status: "Processing"
            })
          );
          clearCart();
          navigate(`/order-confirmation/${orderReference}`);
          return;
        } else {
          const origin = window.location.origin;
          const stripeSession = await orderService.createStripeCheckoutSession(
            createdOrderId,
            `${origin}/order-confirmation/${orderReference}?session_id={CHECKOUT_SESSION_ID}`,
            `${origin}/checkout?payment=cancelled&order=${orderReference}`
          );
          window.location.href = stripeSession.url;
          return;
        }
      }

      clearCart();
      navigate(`/order-confirmation/${orderReference}`);
    } catch (err: any) {
      setFormError(err?.message || "Failed to submit order.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-16">
        <div className="max-w-xl mx-auto px-4 text-center">
          <div className="w-20 h-20 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-6 shadow-inner">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white mb-2">{t("cartPage.emptyTitle")}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-8">
            {t("checkoutPage.emptyDesc")}
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-6 h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition-all"
          >
            <span>{t("cartPage.exploreCatalog")}</span>
            <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link to="/" className="hover:text-indigo-600 transition-colors">{t("common.home")}</Link>
          <span>/</span>
          <Link to="/cart" className="hover:text-indigo-600 transition-colors">{t("common.cart")}</Link>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-semibold">{t("checkoutPage.secureCheckout")}</span>
        </nav>

        {/* Page Title */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>{t("checkoutPage.sslBadge")}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            {t("checkoutPage.title")}
          </h1>
        </div>

        {formError && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Form Fields */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Contact Information */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black text-xs">
                    1
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {t("checkoutPage.contactInfo")}
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">{t("checkoutPage.stepOf", { step: 1 })}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    {t("checkoutPage.fullName")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t("checkoutModal.fullNamePlaceholder")}
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    {t("checkoutPage.phone")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {t("checkoutPage.phoneNote")}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    {t("checkoutPage.email")} <span className="text-slate-400 font-normal">{t("checkoutPage.emailNote")}</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="engineer@example.com"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Shipping Destination */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black text-xs">
                    2
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {t("checkoutPage.shippingDest")}
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">{t("checkoutPage.stepOf", { step: 2 })}</span>
              </div>

              {isAuthenticated && savedAddresses.length > 0 && (
                <div className="mb-6 pb-6 border-b border-slate-200 dark:border-slate-800">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                    {t("checkoutPage.savedAddresses")}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                    {savedAddresses.map((addr) => {
                      const isSel = !useCustomAddress && selectedAddressId === addr.id;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => {
                            setSelectedAddressId(addr.id);
                            setUseCustomAddress(false);
                          }}
                          className={`p-3.5 rounded-2xl border text-start cursor-pointer transition-all ${
                            isSel
                              ? "border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/50 ring-2 ring-indigo-600/20"
                              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs text-slate-900 dark:text-white">{addr.recipientName}</span>
                            {addr.isDefault && (
                              <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-100 px-1.5 py-0.5 rounded">
                                {t("checkoutPage.default")}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {addr.city}, {addr.street}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-1">{addr.phoneNumber}</div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setUseCustomAddress(!useCustomAddress)}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 cursor-pointer"
                  >
                    {useCustomAddress ? t("checkoutPage.chooseSaved") : t("checkoutPage.enterDifferent")}
                  </button>
                </div>
              )}

              {(useCustomAddress || savedAddresses.length === 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      {t("checkoutPage.governorate")} <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={governorate}
                      onChange={(e) => handleGovChange(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-semibold"
                    >
                      {EGYPT_GOVERNORATES.map((g) => (
                        <option key={g.name} value={g.name}>
                          {language === "ar" ? g.nameAr : g.name} — {isFreeShipping ? t("common.free") : `${g.shipping} ${t("common.egp")}`} ({g.days})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      {t("checkoutPage.cityDistrict")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required={useCustomAddress}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      {t("checkoutPage.streetAddress")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required={useCustomAddress}
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder={t("checkoutModal.addressPlaceholder")}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      {t("checkoutPage.building")}
                    </label>
                    <input
                      type="text"
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      {t("checkoutPage.notes")}
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Payment Method */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black text-xs">
                    3
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {t("checkoutModal.paymentMethod")}
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">{t("checkoutPage.stepOf", { step: 3 })}</span>
              </div>

              <div className="space-y-3">
                <label
                  className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentGroup === "CashOnDelivery"
                      ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 ring-2 ring-indigo-600/20"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentGroup"
                    checked={paymentGroup === "CashOnDelivery"}
                    onChange={() => setPaymentGroup("CashOnDelivery")}
                    className="mt-1 text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {t("checkoutPage.codTitle")}
                      </span>
                      <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                        {t("checkoutPage.mostPopular")}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {t("checkoutPage.codDesc")}
                    </p>
                  </div>
                </label>

                <div
                  className={`rounded-2xl border transition-all ${
                    paymentGroup === "Digital"
                      ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 ring-2 ring-indigo-600/20"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <label className="flex items-start gap-4 p-4 cursor-pointer">
                    <input
                      type="radio"
                      name="paymentGroup"
                      checked={paymentGroup === "Digital"}
                      onChange={() => setPaymentGroup("Digital")}
                      className="mt-1 text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {t("checkoutPage.walletOrInstapayTitle")}
                        </span>
                        <span className="text-[10px] font-black uppercase text-cyan-700 bg-cyan-100 px-2 py-0.5 rounded">
                          {t("checkoutPage.fastClearance")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {t("checkoutPage.walletOrInstapayDesc")}
                      </p>
                    </div>
                  </label>

                  {paymentGroup === "Digital" && (
                    <div className="px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-indigo-200/60 dark:border-indigo-900/50 mt-1">
                      <label
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                          digitalMethod === "InstaPay"
                            ? "border-cyan-600 bg-white dark:bg-slate-900 ring-1 ring-cyan-500"
                            : "border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="digitalMethod"
                          checked={digitalMethod === "InstaPay"}
                          onChange={() => setDigitalMethod("InstaPay")}
                          className="mt-1 accent-cyan-600"
                        />
                        <div>
                          <div className="font-bold text-xs text-slate-900 dark:text-white">
                            {t("checkoutPage.instapayTitle")}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {t("checkoutPage.instapayDesc")}
                          </p>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                          digitalMethod === "SmartWallet"
                            ? "border-cyan-600 bg-white dark:bg-slate-900 ring-1 ring-cyan-500"
                            : "border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="digitalMethod"
                          checked={digitalMethod === "SmartWallet"}
                          onChange={() => setDigitalMethod("SmartWallet")}
                          className="mt-1 accent-cyan-600"
                        />
                        <div>
                          <div className="font-bold text-xs text-slate-900 dark:text-white">
                            {t("checkoutPage.smartWalletTitle")}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {t("checkoutPage.smartWalletDesc")}
                          </p>
                        </div>
                      </label>
                    </div>
                  )}
                </div>

                <label
                  className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentGroup === "Stripe"
                      ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 ring-2 ring-indigo-600/20"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentGroup"
                    checked={paymentGroup === "Stripe"}
                    onChange={() => setPaymentGroup("Stripe")}
                    className="mt-1 text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {t("checkoutPage.stripeTitle")}
                      </span>
                      <span className="text-[10px] font-black uppercase text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">
                        {t("checkoutPage.stripeBadge")}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {t("checkoutPage.stripeDesc")}
                    </p>
                  </div>
                </label>
              </div>

              <div className="mt-4">
                <PaymentDetailsPanel
                  effectivePaymentMethod={paymentMethod}
                  amount={finalOrderTotal}
                  onStripeHandle={setStripeHandle}
                />
              </div>

              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t("quickView.warranty")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>{t("checkoutPage.freeReplacement")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm sticky top-24">
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
                {t("checkoutPage.summaryDevices", {
                  count: cart.length,
                  label: cart.length === 1 ? t("checkoutPage.device") : t("checkoutPage.devices")
                })}
              </h3>

              <div className="space-y-3 mb-6 max-h-72 overflow-y-auto pe-1">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 py-2 border-b border-slate-100 dark:border-slate-800/80 last:border-0">
                    <img
                      src={item.imageUrl || "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=200"}
                      alt={item.name}
                      className="w-12 h-12 object-contain rounded-lg bg-slate-50 dark:bg-slate-950 p-1 border border-slate-100 dark:border-slate-800/80 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t("checkoutPage.qty")} {item.quantity} × {item.price.toLocaleString()} {t("common.egp")}
                      </div>
                    </div>
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      {(item.price * item.quantity).toLocaleString()} {t("common.egp")}
                    </div>
                  </div>
                ))}
              </div>

              {/* Promo Code Input */}
              <div className="mb-6 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder={t("checkoutPage.promoPlaceholder")}
                    disabled={promoApplied}
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 uppercase text-xs font-bold focus:outline-none focus:border-indigo-600"
                  />
                  <button
                    type="button"
                    onClick={applyPromo}
                    disabled={promoApplied}
                    className="px-4 h-10 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-colors cursor-pointer disabled:bg-slate-300"
                  >
                    {promoApplied ? t("cartPage.applied") : t("cartPage.apply")}
                  </button>
                </div>
                {promoApplied && (
                  <div className="text-[11px] font-bold text-emerald-600 mt-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t("checkoutPage.couponApplied")}</span>
                  </div>
                )}
                {promoError && (
                  <div className="text-[11px] font-semibold text-rose-500 mt-1.5">
                    {promoError}
                  </div>
                )}
              </div>

              {/* Price Calculations */}
              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 pt-4 border-t border-slate-100 dark:border-slate-800/80 mb-6">
                <div className="flex justify-between">
                  <span>{t("checkoutPage.subtotal")}</span>
                  <span className="font-bold text-slate-900 dark:text-white">{cartSubtotal.toLocaleString()} {t("common.egp")}</span>
                </div>

                <div className="flex justify-between">
                  <span>{t("checkoutModal.shipping", { gov: governorate })}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {isFreeShipping ? (
                      <span className="text-emerald-600 font-extrabold">{t("checkoutPage.freeExpress")}</span>
                    ) : (
                      `${shippingFee} ${t("common.egp")}`
                    )}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>{t("checkoutPage.discount")}</span>
                    <span>- {discountAmount.toLocaleString()} {t("common.egp")}</span>
                  </div>
                )}

                <div className="flex justify-between text-base font-black text-slate-900 dark:text-white pt-3 border-t border-slate-200 dark:border-slate-800">
                  <span>{t("checkoutPage.grandTotal")}</span>
                  <span className="text-indigo-600 dark:text-indigo-400">{finalOrderTotal.toLocaleString()} {t("common.egp")}</span>
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-lg shadow-indigo-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95 disabled:bg-slate-400"
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    {t("checkoutPage.securingOrder")}
                  </span>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>{t("checkoutModal.confirmOrder", { amount: finalOrderTotal.toLocaleString() })}</span>
                  </>
                )}
              </button>

              {/* WhatsApp Alternative */}
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-center">
                <a
                  href={`https://wa.me/201000000000?text=Hello%20TechXpress,%20I%20would%20like%20to%20order%20these%20devices:%20${encodeURIComponent(
                    cart.map((i) => `${i.quantity}x ${i.name}`).join(", ")
                  )}.%20Total:%20${finalOrderTotal}%20EGP.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t("checkoutPage.preferWhatsapp")}</span>
                </a>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
