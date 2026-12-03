import { useState, useEffect, useCallback } from "react";
import { Users, Search, Eye, Power, X } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { CustomerSummaryDto } from "../../types/auth";
import type { OrderSummaryDto } from "../../types/order";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

export default function AdminCustomersPage() {
  const { t } = useLanguage();
  const { hasPermission } = useShop();
  const canManage = hasPermission("customers.manage");

  const [customers, setCustomers] = useState<CustomerSummaryDto[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<(CustomerSummaryDto & { recentOrders: OrderSummaryDto[] }) | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getCustomers({ search: search || undefined, page, pageSize: 20 });
      setCustomers(res.items);
      setTotalCount(res.totalCount);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminCust.failedLoad"));
    } finally {
      setLoading(false);
    }
  }, [search, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleStatus = async (c: CustomerSummaryDto) => {
    const next = !c.isActive;
    const reason = window.prompt(next ? t("adminCust.reactivatePrompt", { name: c.fullName }) : t("adminCust.suspendPrompt", { name: c.fullName }));
    if (reason === null) return;
    try {
      await adminService.updateCustomerStatus(c.id, next, reason || undefined);
      toast.success(next ? t("adminCust.activated") : t("adminCust.suspendedDone"));
      await load();
      if (detail?.id === c.id) {
        const refreshed = await adminService.getCustomerDetail(c.id);
        setDetail(refreshed);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminCust.actionFailed"));
    }
  };

  const openDetail = async (id: string) => {
    try {
      const d = await adminService.getCustomerDetail(id);
      setDetail(d);
    } catch {
      toast.error(t("adminCust.failedDetails"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" /> {t("adminCust.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t("adminCust.subheading")}</p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            placeholder={t("adminCust.searchPlaceholder")}
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="h-10 pl-9 pr-4 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-bold">{t("adminCust.customer")}</th>
              <th className="px-4 py-3 font-bold">{t("adminCust.orders")}</th>
              <th className="px-4 py-3 font-bold">{t("adminCust.lifetimeSpend")}</th>
              <th className="px-4 py-3 font-bold">{t("adminCust.status")}</th>
              <th className="px-4 py-3 font-bold">{t("adminCust.joined")}</th>
              <th className="px-4 py-3 font-bold text-right">{t("adminCust.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{t("adminCust.loading")}</td></tr>
            ) : customers.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{t("adminCust.none")}</td></tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">{c.fullName}</div>
                    <div className="text-[11px] text-slate-500">{c.email} {c.phoneNumber ? `• ${c.phoneNumber}` : ""}</div>
                  </td>
                  <td className="px-4 py-3 font-bold">{c.ordersCount}</td>
                  <td className="px-4 py-3 font-bold text-indigo-600 dark:text-indigo-400">{c.totalSpent.toLocaleString()} EGP</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {c.isActive ? t("adminCust.active") : t("adminCust.suspended")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openDetail(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> {t("adminCust.profile")}
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(c)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                          c.isActive ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <Power className="w-3 h-3" /> {c.isActive ? t("adminCust.suspend") : t("adminCust.activate")}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalCount > 20 && (
        <div className="flex justify-between items-center text-xs text-slate-500">
          <span>{t("adminCust.totalCustomers", { count: totalCount })}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminCust.prev")}</button>
            <button disabled={page * 20 >= totalCount} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminCust.next")}</button>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-black text-lg">{detail.fullName}</h3>
                <p className="text-xs text-slate-500">{detail.email} {detail.suspendedReason ? t("adminCust.suspendedReason", { reason: detail.suspendedReason }) : ""}</p>
              </div>
              <button onClick={() => setDetail(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950">
                <span className="text-slate-400 block">{t("adminCust.totalOrders")}</span>
                <strong className="text-base">{detail.ordersCount}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950">
                <span className="text-slate-400 block">{t("adminCust.totalSpent")}</span>
                <strong className="text-base text-indigo-600">{detail.totalSpent.toLocaleString()} EGP</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950">
                <span className="text-slate-400 block">{t("adminCust.status")}</span>
                <strong className={detail.isActive ? "text-emerald-600" : "text-rose-600"}>{detail.isActive ? t("adminCust.active") : t("adminCust.suspended")}</strong>
              </div>
            </div>
            <div>
              <h4 className="font-bold text-xs uppercase text-slate-400 mb-2">{t("adminCust.recentOrders")}</h4>
              <div className="space-y-2">
                {detail.recentOrders.map((o) => (
                  <div key={o.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <span className="font-bold">{o.orderNumber}</span>
                      <span className="text-slate-400 ml-2">{new Date(o.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold">{t(`status.${o.status}`)}</span>
                      <span className="font-bold">{o.totalAmount.toLocaleString()} EGP</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
