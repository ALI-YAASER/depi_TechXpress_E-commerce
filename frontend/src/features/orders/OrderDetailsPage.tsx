import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Package,
  Truck,
  ShieldCheck,
  Clock,
  ArrowLeft,
  MessageSquare,
  Ban,
  Printer,
  RotateCcw,
  RefreshCw,
  Upload,
} from "lucide-react";
import { orderService } from "../../services/orderService";
import { enterpriseService } from "../../services/enterpriseService";
import { useShop } from "../../context/ShopContext";
import type { OrderDetailDto } from "../../types/order";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

const PIPELINE = ["Pending", "Confirmed", "Processing", "Packed", "Shipped", "OutForDelivery", "Delivered"];

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { refreshUser } = useShop();
  const { t, isRTL } = useLanguage();

  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);

  const [proofRef, setProofRef] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [submittingProof, setSubmittingProof] = useState(false);

  const [rmaOpen, setRmaOpen] = useState(false);
  const [rmaType, setRmaType] = useState<"Return" | "Replacement" | "Exchange" | "WarrantyClaim">("Return");
  const [rmaReason, setRmaReason] = useState("");
  const [rmaItemId, setRmaItemId] = useState<number>(0);
  const [rmaQty, setRmaQty] = useState<number>(1);
  const [submittingRma, setSubmittingRma] = useState(false);

  const loadOrder = useCallback(async () => {
    const orderIdNum = Number(id);
    if (isNaN(orderIdNum) || orderIdNum <= 0) {
      setOrder(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await orderService.getOrderById(orderIdNum);
      setOrder(res);
      if (res?.items?.length) {
        setRmaItemId(res.items[0].orderItemId || 0);
      }
    } catch {
      setOrder(null);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const handleCancelOrder = async () => {
    if (!order) return;
    const reason = window.prompt(t("orderDetails.cancelPrompt")) ?? undefined;
    setIsCancelling(true);
    try {
      const updated = await orderService.cancelOrder(order.id, reason || t("orderDetails.cancelDefaultReason"));
      setOrder(updated);
      toast.success(t("orderDetails.cancelUpdated", { status: t(`status.${updated.status}`) }));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("orderDetails.cancelFailed"));
    } finally {
      setIsCancelling(false);
    }
  };

  const handleCancelReturn = async () => {
    if (!order) return;
    setIsCancelling(true);
    try {
      await enterpriseService.cancelReturnByOrder(order.id);
      toast.success(t("orderDetails.cancelReturnSuccess"));
      await loadOrder();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("orderDetails.cancelReturnFailed"));
    } finally {
      setIsCancelling(false);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !proofRef.trim()) return;
    setSubmittingProof(true);
    try {
      const updated = await orderService.submitPaymentProof(order.id, proofRef.trim(), proofNote.trim() || undefined);
      setOrder(updated);
      setProofRef("");
      setProofNote("");
      toast.success(t("orderDetails.proofSubmitted"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("orderDetails.proofFailed"));
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleReorder = async () => {
    if (!order) return;
    try {
      const res = await orderService.reorder(order.id);
      await refreshUser();
      toast.success(t("orderDetails.reorderSuccess", { count: res.addedCount }));
      navigate("/cart");
    } catch {
      toast.error(t("orderDetails.reorderFailed"));
    }
  };

  const handleOpenRma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !rmaItemId || !rmaReason.trim()) return;
    setSubmittingRma(true);
    try {
      const rma = await enterpriseService.createReturnRequest({
        orderId: order.id,
        type: rmaType,
        reason: rmaReason.trim(),
        items: [{ orderItemId: rmaItemId, quantity: rmaQty }],
      });
      toast.success(t("orderDetails.rmaCreated", { rma: rma.rmaNumber }));
      setRmaOpen(false);
      await loadOrder();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("orderDetails.rmaFailed"));
    } finally {
      setSubmittingRma(false);
    }
  };

  if (isLoading) {
    return <div className="min-h-screen py-16 text-center text-xs text-slate-400">{t("orderDetails.loading")}</div>;
  }

  if (!order) {
    return (
      <div className="min-h-screen py-16 px-4 text-center">
        <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-xl font-black mb-2">{t("orderDetails.notFoundTitle")}</h2>
        <Link to="/orders" className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-indigo-600 text-white text-xs font-bold">
          <ArrowLeft className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} /> {t("orderDetails.backOrders")}
        </Link>
      </div>
    );
  }

  const canCancel = ["Pending", "AwaitingPayment", "Confirmed", "Processing", "Packed"].includes(order.status);
  const canCancelReturn = order.status === "ReturnRequested";
  const canReturn = order.status === "Delivered";
  const needsPaymentProof =
    (order.paymentMethod === "InstaPay" || order.paymentMethod === "SmartWallet") &&
    order.paymentStatus === "Pending" &&
    order.status !== "Cancelled";

  const currentStageIndex = PIPELINE.indexOf(order.status === "AwaitingPayment" ? "Pending" : order.status);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <nav className="flex items-center gap-2 text-xs text-slate-500 print:hidden">
          <Link to="/" className="hover:text-indigo-600">{t("common.home")}</Link>
          <span>/</span>
          <Link to="/orders" className="hover:text-indigo-600">{t("admin.orders")}</Link>
          <span>/</span>
          <span className="font-semibold text-slate-900 dark:text-white">#{order.orderNumber}</span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-3 flex-wrap mb-1">
              <h1 className="text-2xl sm:text-3xl font-black">{t("orderDetails.orderTitle", { num: order.orderNumber })}</h1>
              <span className="px-3 py-1 rounded-full text-xs font-black bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                {t(`status.${order.status}`)}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800">
                {t("orderDetails.payment")} {t(`paymentStatus.${order.paymentStatus}`)}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {t("orderDetails.placedOn", {
                date: new Date(order.createdAt).toLocaleString(),
                method: order.paymentMethod ? t(`paymentMethod.${order.paymentMethod}`) : t("paymentMethod.CashOnDelivery"),
              })}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> {t("orderDetails.invoice")}
            </button>
            <button
              type="button"
              onClick={handleReorder}
              className="px-3.5 h-10 rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t("orderDetails.reorder")}
            </button>
            {canReturn && (
              <button
                type="button"
                onClick={() => setRmaOpen(true)}
                className="px-3.5 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {t("orderDetails.returnWarranty")}
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                disabled={isCancelling}
                onClick={handleCancelOrder}
                className="px-3.5 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" /> {order.paymentStatus === "Paid" ? t("orderDetails.requestCancellation") : t("orderDetails.cancelOrder")}
              </button>
            )}
            {canCancelReturn && (
              <button
                type="button"
                onClick={handleCancelReturn}
                disabled={isCancelling}
                className="px-3.5 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" /> {t("orderDetails.cancelReturn")}
              </button>
            )}
            <a
              href={`https://wa.me/201065712366?text=${encodeURIComponent(t("orderDetails.waInquiry", { number: order.orderNumber }))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 h-10 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" /> Support
            </a>
          </div>
        </div>

        {/* Manual Payment Proof Form for InstaPay / Smart Wallet */}
        {needsPaymentProof && (
          <form onSubmit={handleSubmitProof} className="p-5 rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900 space-y-3 print:hidden">
            <div className="font-bold text-xs flex items-center gap-2 text-cyan-900 dark:text-cyan-200">
              <Upload className="w-4 h-4" /> {t("orderDetails.submitProofTitle", { method: t(`paymentMethod.${order.paymentMethod}`) })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                placeholder={t("orderDetails.proofRefPlaceholder")}
                value={proofRef}
                onChange={(e) => setProofRef(e.target.value)}
                className="h-9 px-3 rounded-xl border bg-white dark:bg-slate-900 text-xs"
              />
              <input
                placeholder={t("orderDetails.proofNotePlaceholder")}
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                className="h-9 px-3 rounded-xl border bg-white dark:bg-slate-900 text-xs"
              />
              <button type="submit" disabled={submittingProof} className="h-9 rounded-xl bg-cyan-700 text-white text-xs font-bold cursor-pointer">
                {submittingProof ? t("orderDetails.submitting") : t("orderDetails.submitProof")}
              </button>
            </div>
          </form>
        )}

        {/* Fulfillment Stepper */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-xs font-extrabold uppercase text-slate-400 mb-5 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" /> {t("orderDetails.progress")}
          </h2>
          {currentStageIndex === -1 ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs font-bold">
              {t("orderDetails.currentStage", { status: t(`status.${order.status}`) })} {order.cancellationReason ? `— ${order.cancellationReason}` : ""}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-3">
              {PIPELINE.map((stage, idx) => {
                const done = idx <= currentStageIndex;
                return (
                  <div key={stage} className={`text-center ${done ? "" : "opacity-35"}`}>
                    <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center text-xs font-bold mb-1 ${done ? "bg-indigo-600 text-white" : "bg-slate-200 dark:bg-slate-800"}`}>
                      {done ? "✓" : idx + 1}
                    </div>
                    <div className="text-[11px] font-bold">{stage}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Items */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-extrabold uppercase text-slate-400 mb-4 flex items-center gap-2">
                <Package className="w-4 h-4 text-indigo-600" /> Items ({order.items.length})
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {order.items.map((item, i) => (
                  <div key={i} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{item.name}</div>
                      <div className="text-slate-500">
                        SKU: {item.sku || "N/A"} {item.variantSnapshot ? `• ${item.variantSnapshot}` : ""} • Qty {item.quantity} •{" "}
                        {item.warrantyMonths ? t("orderDetails.itemWarranty", { count: item.warrantyMonths }) : t("orderDetails.standard")}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="font-black text-sm">{item.lineTotal.toLocaleString()} EGP</div>
                      <div className="text-[10px] text-slate-400">{item.unitPrice.toLocaleString()} EGP / ea</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Shipments */}
            {order.shipments && order.shipments.length > 0 && (
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h3 className="text-xs font-extrabold uppercase text-slate-400 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-indigo-600" /> Shipments & Tracking
                </h3>
                {order.shipments.map((s) => (
                  <div key={s.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 space-y-2">
                    <div className="flex justify-between font-bold">
                      <span>{s.carrier} — {s.status}</span>
                      <span className="font-mono text-indigo-600">{s.trackingNumber}</span>
                    </div>
                    {s.events.map((ev) => (
                      <div key={ev.id} className="text-[11px] text-slate-500 flex justify-between">
                        <span>{ev.status}: {ev.description} {ev.location ? `(${ev.location})` : ""}</span>
                        <span>{new Date(ev.occurredAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Status History */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-extrabold uppercase text-slate-400 mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" /> {t("orderDetails.historyTimeline")}
              </h3>
              <div className="space-y-3 text-xs">
                {order.history.map((h, i) => (
                  <div key={i} className="flex justify-between items-start border-l-2 border-indigo-200 pl-3">
                    <div>
                      <span className="font-bold">{t(`status.${h.newStatus}`)}</span> {h.actorName ? <span className="text-slate-400">{t("orderDetails.by")} {h.actorName}</span> : null}
                      {h.note && <div className="text-slate-500">{h.note}</div>}
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(h.changedAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
              <h3 className="font-extrabold uppercase text-slate-400 mb-2 flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-600" /> {t("orderDetails.deliveryDest")}
              </h3>
              {order.address ? (
                <>
                  <div className="font-bold text-sm">{order.address.recipientName}</div>
                  <div>{order.address.city}</div>
                  <div>{order.address.street} {order.address.buildingNumber || ""}</div>
                  {order.address.additionalDetails && <div className="italic text-slate-400">{order.address.additionalDetails}</div>}
                  <div className="text-slate-500 pt-1">{t("orderDetails.phone", { phone: order.address.phoneNumber })}</div>
                </>
              ) : (
                <p className="text-slate-400">{t("orderDetails.archivedAddress")}</p>
              )}
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5">
              <h3 className="font-extrabold uppercase text-slate-400">{t("orderDetails.financialStatement")}</h3>
              <div className="flex justify-between"><span>{t("orderDetails.subtotal")}</span><strong>{order.subtotal.toLocaleString()} EGP</strong></div>
              <div className="flex justify-between"><span>{t("orderDetails.shipping")}</span><strong>{order.shippingCost === 0 ? t("common.free") : `${order.shippingCost.toLocaleString()} EGP`}</strong></div>
              {(order.taxAmount ?? 0) > 0 && <div className="flex justify-between"><span>{t("orderDetails.vat")}</span><strong>{order.taxAmount?.toLocaleString()} EGP</strong></div>}
              {order.discountAmount > 0 && <div className="flex justify-between text-emerald-600 font-bold"><span>{t("orderDetails.discountWithCode", { code: order.couponCode ?? "" })}</span><span>-{order.discountAmount.toLocaleString()} EGP</span></div>}
              <div className="flex justify-between text-base font-black pt-3 border-t border-slate-200 dark:border-slate-800">
                <span>{t("orderDetails.total")}</span>
                <span className="text-indigo-600">{order.totalAmount.toLocaleString()} EGP</span>
              </div>

              {order.refunds && order.refunds.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1 text-emerald-700">
                  <div className="font-bold">{t("orderDetails.refundsIssued")}</div>
                  {order.refunds.map((rf) => (
                    <div key={rf.id} className="flex justify-between">
                      <span>{rf.reason}</span>
                      <strong>{rf.amount.toLocaleString()} EGP ({rf.status})</strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("orderDetails.taxWarrantyNote")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RMA / Return Modal */}
      {rmaOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form onSubmit={handleOpenRma} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800 text-xs">
            <h3 className="font-black text-base">{t("orderDetails.rmaTitle")}</h3>
            <div>
              <label className="font-bold block mb-1">{t("orderDetails.rmaType")}</label>
              <select value={rmaType} onChange={(e) => setRmaType(e.target.value as any)} className="w-full h-9 px-3 rounded-xl border bg-white dark:bg-slate-950">
                <option value="Return">{t("rmaType.Return")}</option>
                <option value="Replacement">{t("rmaType.Replacement")}</option>
                <option value="Exchange">{t("rmaType.Exchange")}</option>
                <option value="WarrantyClaim">{t("rmaType.WarrantyClaim")}</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">{t("orderDetails.item")}</label>
              <select value={rmaItemId} onChange={(e) => setRmaItemId(Number(e.target.value))} className="w-full h-9 px-3 rounded-xl border bg-white dark:bg-slate-950">
                {order.items.map((it) => (
                  <option key={it.orderItemId} value={it.orderItemId}>{it.name} {t("orderDetails.purchased", { qty: it.quantity })}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">{t("orderDetails.quantity")}</label>
              <input type="number" min={1} max={10} value={rmaQty} onChange={(e) => setRmaQty(Number(e.target.value))} className="w-full h-9 px-3 rounded-xl border bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="font-bold block mb-1">{t("orderDetails.reasonRequired")}</label>
              <textarea required rows={3} value={rmaReason} onChange={(e) => setRmaReason(e.target.value)} placeholder={t("orderDetails.reasonPlaceholder")} className="w-full p-3 rounded-xl border bg-white dark:bg-slate-950" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRmaOpen(false)} className="px-4 h-9 rounded-xl border font-bold cursor-pointer">{t("common.cancel")}</button>
              <button type="submit" disabled={submittingRma} className="px-4 h-9 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
                {submittingRma ? t("common.submitting") : t("orderDetails.submitRequest")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
