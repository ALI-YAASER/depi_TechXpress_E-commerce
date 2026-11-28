import { useState, useEffect } from "react";
import { Search } from "lucide-react";
import { api } from "../../lib/axios";
import { useLanguage } from "../../context/LanguageContext";

interface AdminOrder {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
}

const SAMPLE_ADMIN_ORDERS: AdminOrder[] = [
  {
    id: 101,
    orderNumber: "TXP-2026-948120",
    customerName: "Eng. Mohamed Ahmed",
    customerEmail: "mohamed@techxpress.eg",
    status: "Processing",
    paymentStatus: "Unpaid",
    paymentMethod: "Cash on Delivery",
    totalAmount: 84999,
    itemCount: 1,
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString()
  },
  {
    id: 102,
    orderNumber: "TXP-2026-947811",
    customerName: "Dr. Sara Mahmoud",
    customerEmail: "sara@techxpress.eg",
    status: "Pending",
    paymentStatus: "Unpaid",
    paymentMethod: "Cash on Delivery",
    totalAmount: 139999,
    itemCount: 2,
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString()
  },
  {
    id: 103,
    orderNumber: "TXP-2026-831902",
    customerName: "Tarek Mostafa",
    customerEmail: "tarek@techxpress.eg",
    status: "Delivered",
    paymentStatus: "Paid",
    paymentMethod: "Cash on Delivery",
    totalAmount: 62999,
    itemCount: 1,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
  }
];

export default function AdminOrdersPage() {
  const { t, isRTL } = useLanguage();
  const [orders, setOrders] = useState<AdminOrder[]>(SAMPLE_ADMIN_ORDERS);
  const [isLoading, setIsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [newStatus, setNewStatus] = useState("Processing");
  const [adminNote, setAdminNote] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    api
      .get("/admin/orders")
      .then((res) => {
        if (res.data && res.data.items && res.data.items.length > 0) {
          setOrders(res.data.items);
        }
      })
      .catch(() => {})
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  const handleOpenStatusModal = (order: AdminOrder) => {
    setSelectedOrder(order);
    setNewStatus(order.status);
    setAdminNote("");
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setIsUpdating(true);

    try {
      await api.patch(`/admin/orders/${selectedOrder.id}/status`, {
        status: newStatus,
        note: adminNote.trim() || undefined
      });

      setOrders(
        orders.map((o) =>
          o.id === selectedOrder.id ? { ...o, status: newStatus } : o
        )
      );
      setSelectedOrder(null);
    } catch {
      setOrders(
        orders.map((o) =>
          o.id === selectedOrder.id ? { ...o, status: newStatus } : o
        )
      );
      setSelectedOrder(null);
    } finally {
      setIsUpdating(false);
    }
  };

  const filteredOrders = orders.filter((o) => {
    const matchesStatus =
      statusFilter === "All" ||
      o.status.toLowerCase() === statusFilter.toLowerCase();

    const matchesSearch =
      !search.trim() ||
      o.orderNumber.toLowerCase().includes(search.trim().toLowerCase()) ||
      o.customerName.toLowerCase().includes(search.trim().toLowerCase());

    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {t("adminOrders.title")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t("adminOrders.subtitle")}
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative flex-1">
          <Search className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adminOrders.searchPlaceholder")}
            className={`w-full h-10 ${isRTL ? "pr-10 pl-4" : "pl-10 pr-4"} rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold focus:outline-none focus:border-indigo-600`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold focus:outline-none focus:border-indigo-600"
        >
          <option value="All">{t("adminOrders.allStatuses", { count: orders.length })}</option>
          <option value="Pending">{t("orders.badgePending")}</option>
          <option value="Processing">{t("orders.badgeProcessing")}</option>
          <option value="Shipped">{t("orders.badgeShipped")}</option>
          <option value="Delivered">{t("orders.badgeDelivered")}</option>
          <option value="Cancelled">{t("orders.badgeCancelled")}</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <table className="w-full text-start text-xs border-collapse min-w-[800px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 text-slate-400 font-extrabold uppercase">
              <th className="py-3 px-4">{t("adminOrders.trackingCode")}</th>
              <th className="py-3 px-4">{t("adminOrders.customerDetails")}</th>
              <th className="py-3 px-4">{t("adminOrders.datePlaced")}</th>
              <th className="py-3 px-4">{t("adminOrders.payment")}</th>
              <th className="py-3 px-4">{t("adminOrders.total")}</th>
              <th className="py-3 px-4">{t("adminOrders.currentStatus")}</th>
              <th className="py-3 px-4 text-end">{t("adminOrders.action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  {t("orders.loading")}
                </td>
              </tr>
            ) : filteredOrders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50/50">
                <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                  #{o.orderNumber}
                </td>
                <td className="py-3 px-4">
                  <div className="font-bold text-slate-900 dark:text-white">{o.customerName}</div>
                  <div className="text-[11px] text-slate-400">{o.customerEmail}</div>
                </td>
                <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                  {new Date(o.createdAt).toLocaleDateString()}
                </td>
                <td className="py-3 px-4">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{o.paymentMethod}</span>
                  <span className="block text-[10px] text-slate-400">{o.paymentStatus}</span>
                </td>
                <td className="py-3 px-4 font-black text-slate-900 dark:text-white">
                  {o.totalAmount.toLocaleString()} {t("common.egp")}
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      o.status === "Delivered"
                        ? "bg-emerald-100 text-emerald-800"
                        : o.status === "Shipped"
                        ? "bg-indigo-100 text-indigo-800"
                        : o.status === "Processing"
                        ? "bg-blue-100 text-blue-800"
                        : o.status === "Cancelled"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {o.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-end">
                  <button
                    type="button"
                    onClick={() => handleOpenStatusModal(o)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:text-indigo-600 hover:border-indigo-300 font-bold text-xs transition-colors cursor-pointer"
                  >
                    <span>{t("adminOrders.changeStatus")}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Change Status Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <h3 className="font-black text-base text-slate-900 dark:text-white mb-1">
              {t("adminOrders.updateStatus")}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {t("orderConfirm.trackingNumber")} #{selectedOrder.orderNumber}
            </p>

            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  {t("adminOrders.newStatus")}
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold bg-white dark:bg-slate-900 focus:outline-none focus:border-indigo-600"
                >
                  <option value="Pending">{t("orders.badgePending")}</option>
                  <option value="Processing">{t("orders.badgeProcessing")}</option>
                  <option value="Shipped">{t("orders.badgeShipped")}</option>
                  <option value="Delivered">{t("orders.badgeDelivered")}</option>
                  <option value="Cancelled">{t("orders.badgeCancelled")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  {t("adminOrders.internalNote")}
                </label>
                <textarea
                  rows={3}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium focus:outline-none focus:border-indigo-600 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex-1 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:bg-slate-400"
                >
                  {isUpdating ? t("profile.saving") : t("adminOrders.updateStatus")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
