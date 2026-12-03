import { useState, useEffect, type FormEvent } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, Package, Truck, Printer, Ban, Clock } from "lucide-react";
import { orderService } from "../../services/orderService";
import type { OrderDetailDto } from "../../types/order";
import { toast } from "sonner";

export default function GuestOrderTrackingPage() {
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
      toast.error(err?.response?.data?.message || "Order not found or invalid tracking token.");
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
    if (!order || !window.confirm("Request cancellation for this order?")) return;
    try {
      const updated = await orderService.cancelGuestOrder(order.orderNumber, token, "Guest cancelled order");
      setOrder(updated);
      toast.success(`Order status: ${updated.status}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Unable to cancel this order.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black">Track Your Order</h1>
          <p className="text-xs text-slate-500">Enter your Order Number and Guest Access Token to check live fulfillment updates.</p>
        </div>

        <form onSubmit={handleSearch} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            required
            placeholder="Order Number (e.g. TX-20261203-...)"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            className="sm:col-span-2 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono bg-white dark:bg-slate-950"
          />
          <input
            required
            placeholder="Guest Tracking Token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="sm:col-span-2 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-11 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Search className="w-4 h-4" /> {loading ? "Finding..." : "Track"}
          </button>
        </form>

        {order && (
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-black">Order #{order.orderNumber}</h2>
                <p className="text-xs text-slate-500">Status: <strong>{order.status}</strong> • Payment: <strong>{order.paymentStatus}</strong></p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="px-3 h-9 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Printer className="w-3.5 h-3.5" /> Print Invoice
                </button>
                {["Pending", "AwaitingPayment", "Confirmed", "Processing"].includes(order.status) && (
                  <button type="button" onClick={handleCancelGuest} className="px-3 h-9 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Ban className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>

            {order.shipments && order.shipments.length > 0 && (
              <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2 text-xs">
                <div className="font-bold flex items-center gap-2"><Truck className="w-4 h-4 text-indigo-600" /> Carrier & Tracking</div>
                {order.shipments.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div>{s.carrier} • Tracking: <strong className="font-mono">{s.trackingNumber}</strong> • {s.status}</div>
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
              <div className="font-bold uppercase text-slate-400 flex items-center gap-1.5"><Package className="w-4 h-4" /> Items</div>
              {order.items.map((it, idx) => (
                <div key={idx} className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <span>{it.name} × {it.quantity}</span>
                  <strong>{it.lineTotal.toLocaleString()} EGP</strong>
                </div>
              ))}
              <div className="flex justify-between pt-2 text-sm font-black">
                <span>Total</span>
                <span className="text-indigo-600">{order.totalAmount.toLocaleString()} EGP</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold uppercase text-slate-400 flex items-center gap-1.5"><Clock className="w-4 h-4" /> History</div>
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
          <Link to="/products" className="text-indigo-600 font-bold hover:underline">Continue Shopping →</Link>
        </div>
      </div>
    </div>
  );
}
