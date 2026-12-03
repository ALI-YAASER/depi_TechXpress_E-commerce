import { useState, useEffect, type FormEvent } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, Package, Truck, Printer, Ban, Clock } from "lucide-react";
import { orderService } from "../../services/orderService";
import type { OrderDetailDto } from "../../types/order";
import { toast } from "sonner";
import { useLanguage } from "../../context/LanguageContext";

export default function GuestOrderTrackingPage() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get("orderNumber") || "");
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [loading, setLoading] = useState(false);

  const performLookup = async (num: string, tok: string) => {
    if (!num.trim() || !tok.trim()) return;
    setLoading(true);
    try {
      const res = await orderService.trackGuestOrder(num.trim(), tok.trim());
      setOrder(res);
    } catch (err: any) {
      setOrder(null);
      toast.error(err?.response?.data?.message || t("guestTrack.notFound"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const num = searchParams.get("orderNumber");
    const tok = searchParams.get("token");
    if (num && tok) {
      void performLookup(num, tok);
    }
  }, [searchParams]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(orderNumber, token);
  };

  const handleCancelGuest = async () => {
    if (!order || !window.confirm(t("guestTrack.cancelConfirm"))) return;
    try {
      const updated = await orderService.cancelGuestOrder(order.orderNumber, token, t("guestTrack.cancelReason"));
      setOrder(updated);
      toast.success(t("guestTrack.orderStatus", { status: t(`status.${updated.status}`) }));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("guestTrack.cancelFailed"));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black">{t("guestTrack.title")}</h1>
          <p className="text-xs text-slate-500">{t("guestTrack.subtitle")}</p>
        </div>

        <form onSubmit={handleSearch} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            required
            placeholder={t("guestTrack.orderPlaceholder")}
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            className="sm:col-span-2 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono bg-white dark:bg-slate-950"
          />
          <input
            required
            placeholder={t("guestTrack.tokenPlaceholder")}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="sm:col-span-2 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-11 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" /> {loading ? t("guestTrack.finding") : t("guestTrack.track")}
          </button>
        </form>

        {order && (
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-black">{t("guestTrack.orderTitle", { number: order.orderNumber })}</h2>
                <p className="text-xs text-slate-500">{t("guestTrack.status")} <strong>{t(`status.${order.status}`)}</strong> • {t("guestTrack.payment")} <strong>{t(`paymentStatus.${order.paymentStatus}`)}</strong></p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="px-3 h-9 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Printer className="w-3.5 h-3.5" /> Print Invoice
                </button>
                {["Pending", "AwaitingPayment", "Confirmed", "Processing"].includes(order.status) && (
                  <button type="button" onClick={handleCancelGuest} className="px-3 h-9 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Ban className="w-3.5 h-3.5" /> {t("guestTrack.cancel")}
                  </button>
                )}
              </div>
            </div>

            {order.shipments && order.shipments.length > 0 && (
              <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2 text-xs">
                <div className="font-bold flex items-center gap-2"><Truck className="w-4 h-4 text-indigo-600" /> {t("guestTrack.carrierTracking")}</div>
                {order.shipments.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div>{s.carrier} • {t("guestTrack.tracking")} <strong className="font-mono">{s.trackingNumber}</strong> • {s.status}</div>
                    {s.events.map((ev) => (
                      <div key={ev.id} className="text-[11px] text-slate-500">
                        {new Date(ev.occurredAt).toLocaleString()} — {ev.description}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="font-bold uppercase text-slate-400 flex items-center gap-1.5"><Package className="w-4 h-4" /> {t("guestTrack.items")}</div>
              {order.items.map((it, idx) => (
                <div key={idx} className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <span>{it.name} × {it.quantity}</span>
                  <strong>{it.lineTotal.toLocaleString()} EGP</strong>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-sm font-black">
                <span>{t("guestTrack.total")}</span>
                <span className="text-indigo-600">{order.totalAmount.toLocaleString()} EGP</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold uppercase text-slate-400 flex items-center gap-1.5"><Clock className="w-4 h-4" /> {t("guestTrack.history")}</div>
              {order.history.map((h, i) => (
                <div key={i} className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span><strong>{h.newStatus}</strong> {h.note ? `— ${h.note}` : ""}</span>
                  <span className="text-slate-400">{new Date(h.changedAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-center text-xs">
          <Link to="/products" className="text-indigo-600 font-bold hover:underline">{t("guestTrack.continueShopping")}</Link>
        </div>
      </div>
    </div>
  );
}
