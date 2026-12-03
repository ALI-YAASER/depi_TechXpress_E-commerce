import { useState, useEffect, useCallback } from "react";
import { ClipboardList, Search, Eye, Truck, Printer, X } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { OrderSummaryDto, OrderDetailDto } from "../../types/order";
import type { StaffMemberDto } from "../../types/auth";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

const ALL_STATUSES = [
  "Pending", "AwaitingPayment", "Confirmed", "Processing", "Packed",
  "Shipped", "OutForDelivery", "Delivered",
  "CancellationRequested", "Cancelled",
  "ReturnRequested", "Returned", "RefundPending", "Refunded", "Failed",
];

const ALLOWED_NEXT: Record<string, string[]> = {
  Pending: ["AwaitingPayment", "Confirmed", "Processing", "Cancelled", "Failed"],
  AwaitingPayment: ["Confirmed", "Processing", "Cancelled", "Failed"],
  Confirmed: ["Processing", "Packed", "CancellationRequested", "Cancelled"],
  Processing: ["Packed", "Shipped", "CancellationRequested", "Cancelled"],
  Packed: ["Shipped", "CancellationRequested", "Cancelled"],
  CancellationRequested: ["Cancelled", "Confirmed", "Processing", "Packed"],
  Shipped: ["OutForDelivery", "Delivered"],
  OutForDelivery: ["Delivered"],
  Delivered: ["ReturnRequested"],
  ReturnRequested: ["Returned", "Delivered"],
  Returned: ["RefundPending", "Refunded"],
  RefundPending: ["Refunded"],
};

export default function AdminOrdersPage() {
  const { t } = useLanguage();
  const { hasPermission } = useShop();
  const canManage = hasPermission("orders.manage");
  const canAssign = hasPermission("orders.assign");

  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<OrderDetailDto | null>(null);
  const [staff, setStaff] = useState<StaffMemberDto[]>([]);
  const [newStatus, setNewStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [carrier, setCarrier] = useState("TechXpress Express");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getOrders({
        status: statusFilter || undefined,
        search: search || undefined,
        page,
        pageSize: 20,
      });
      setOrders(res.items);
      setTotalCount(res.totalCount);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminOrders.failedLoad"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page, t]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (canAssign) {
      adminService.getStaff().then(setStaff).catch(() => {});
    }
  }, [canAssign]);

  const openOrder = async (id: number) => {
    try {
      const d = await adminService.getOrder(id);
      setDetail(d);
      setInternalNotes(d.internalNotes || "");
      const opts = ALLOWED_NEXT[d.status] || [];
      setNewStatus(opts[0] || "");
      setStatusNote("");
    } catch {
      toast.error(t("adminOrders.failedDetails"));
    }
  };

  const handleTransition = async () => {
    if (!detail || !newStatus) return;
    try {
      const updated = await adminService.changeOrderStatus(detail.id, newStatus, statusNote || undefined);
      setDetail(updated);
      toast.success(t("adminOrders.movedTo", { status: t(`status.${updated.status}`) }));
      await loadOrders();
      const opts = ALLOWED_NEXT[updated.status] || [];
      setNewStatus(opts[0] || "");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminOrders.invalidTransition"));
    }
  };

  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    try {
      await adminService.createShipment({
        orderId: detail.id,
        carrier,
        trackingNumber: trackingNumber.trim() || undefined,
        markOrderShipped: detail.status === "Packed" || detail.status === "Processing",
      });
      toast.success(t("adminOrders.shipmentCreated"));
      setTrackingNumber("");
      await openOrder(detail.id);
      await loadOrders();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminOrders.failedShipment"));
    }
  };

  const handleSaveNotes = async () => {
    if (!detail) return;
    try {
      const updated = await adminService.updateOrderNotes(detail.id, internalNotes);
      setDetail(updated);
      toast.success(t("adminOrders.notesSaved"));
    } catch {
      toast.error(t("adminOrders.failedNotes"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-indigo-600" /> {t("adminOrders.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t("adminOrders.subheading")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="">{t("adminOrders.allStatusesOption")}</option>
            {ALL_STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder={t("adminOrders.orderSearchPlaceholder")}
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-60"
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-bold">{t("adminOrders.orderNo")}</th>
              <th className="px-4 py-3 font-bold">{t("adminOrders.customer")}</th>
              <th className="px-4 py-3 font-bold">{t("adminOrders.status")}</th>
              <th className="px-4 py-3 font-bold">{t("adminOrders.payment")}</th>
              <th className="px-4 py-3 font-bold">{t("adminOrders.totalCol")}</th>
              <th className="px-4 py-3 font-bold">{t("adminOrders.date")}</th>
              <th className="px-4 py-3 font-bold text-right">{t("adminOrders.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{t("adminOrders.loadingOrders")}</td></tr>
            ) : orders.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{t("adminOrders.noOrders")}</td></tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-bold">{o.orderNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold">{o.customerName || t("adminOrders.guest")}</div>
                    <div className="text-[11px] text-slate-400">{o.customerEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                      {t(`status.${o.status}`)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold">{t(`paymentStatus.${o.paymentStatus}`)} • {t(`paymentMethod.${o.paymentMethod}`)}</td>
                  <td className="px-4 py-3 font-black">{o.totalAmount.toLocaleString()} EGP</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openOrder(o.id)} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-bold cursor-pointer">
                      <Eye className="w-3.5 h-3.5" /> {t("adminOrders.manage")}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalCount > 20 && (
        <div className="flex justify-between items-center text-xs text-slate-500">
          <span>{t("adminOrders.totalOrdersCount", { count: totalCount })}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminOrders.prev")}</button>
            <button disabled={page * 20 >= totalCount} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminOrders.next")}</button>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-black">Order #{detail.orderNumber}</h3>
                <p className="text-slate-500">{detail.customerName || t("adminOrders.guest")} • {detail.customerEmail || detail.guestEmail}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="px-3 h-8 rounded-lg border font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Printer className="w-3.5 h-3.5" /> {t("adminOrders.packingSlip")}
                </button>
                <button type="button" onClick={() => setDetail(null)} className="p-1.5 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>

            {canManage && (ALLOWED_NEXT[detail.status]?.length ?? 0) > 0 && (
              <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2">
                <div className="font-bold">{t("adminOrders.advanceState", { status: t(`status.${detail.status}`) })}</div>
                <div className="flex flex-wrap gap-2">
                  <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950 font-bold">
                    {ALLOWED_NEXT[detail.status].map((st) => <option key={st} value={st}>{t(`status.${st}`)}</option>)}
                  </select>
                  <input placeholder={t("adminOrders.transitionPlaceholder")} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} className="flex-1 h-9 px-3 rounded-lg border bg-white dark:bg-slate-950" />
                  <button type="button" onClick={handleTransition} className="px-4 h-9 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer">
                    {t("adminOrders.updateState")}
                  </button>
                </div>
              </div>
            )}

            {canAssign && (
              <div className="flex items-center gap-2">
                <span className="font-bold">{t("adminOrders.assignStaff")}</span>
                <select
                  value={detail.assignedStaffUserId || ""}
                  onChange={async (e) => {
                    const updated = await adminService.assignOrder(detail.id, e.target.value || null);
                    setDetail(updated);
                    toast.success(t("adminOrders.assignmentSaved"));
                  }}
                  className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950"
                >
                  <option value="">{t("adminOrders.unassigned")}</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.roles[0]})</option>)}
                </select>
              </div>
            )}

            {canManage && (
              <form onSubmit={handleCreateShipment} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="font-bold flex items-center gap-1.5"><Truck className="w-4 h-4 text-indigo-600" /> {t("adminOrders.dispatchShipment")}</div>
                <div className="flex flex-wrap gap-2">
                  <input required placeholder={t("adminOrders.carrierPlaceholder")} value={carrier} onChange={(e) => setCarrier(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-900" />
                  <input placeholder={t("adminOrders.trackingPlaceholder")} value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="flex-1 h-9 px-3 rounded-lg border bg-white dark:bg-slate-900 font-mono" />
                  <button type="submit" className="px-4 h-9 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-bold cursor-pointer">{t("adminOrders.createShipment")}</button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              <div className="font-bold">{t("adminOrders.itemsPricing")}</div>
              {detail.items.map((it, idx) => (
                <div key={idx} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span>{it.name} ({it.sku}) × {it.quantity}</span>
                  <strong>{it.lineTotal.toLocaleString()} EGP</strong>
                </div>
              ))}
              <div className="flex justify-between font-black text-sm pt-2">
                <span>{t("adminOrders.totalWithMethod", { method: t(`paymentMethod.${detail.paymentMethod}`) })}</span>
                <span>{detail.totalAmount.toLocaleString()} EGP</span>
              </div>
            </div>

            {canManage && (
              <div className="space-y-2">
                <label className="font-bold block">{t("adminOrders.internalStaffNotes")}</label>
                <div className="flex gap-2">
                  <input value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} className="flex-1 h-9 px-3 rounded-lg border bg-white dark:bg-slate-950" />
                  <button type="button" onClick={handleSaveNotes} className="px-4 h-9 rounded-lg border font-bold cursor-pointer">{t("adminOrders.saveNote")}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
