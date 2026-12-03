import { useState, useEffect, useCallback } from "react";
import { RotateCcw } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { ReturnRequestDto } from "../../services/enterpriseService";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

export default function AdminReturnsPage() {
  const { t } = useLanguage();
  const [returns, setReturns] = useState<ReturnRequestDto[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getReturns({ status: statusFilter || undefined, pageSize: 40 });
      setReturns(res.items);
    } catch {
      toast.error(t("adminRet.failedLoad"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const advance = async (r: ReturnRequestDto, nextStatus: string, restock?: boolean) => {
    const note = window.prompt(
      t("adminRet.notePrompt", { rma: r.rmaNumber, status: t(`rmaStatus.${nextStatus}`) })
    ) ?? undefined;
    try {
      await adminService.updateReturnStatus(r.id, {
        status: nextStatus,
        restockItems: restock,
        adminNotes: note || undefined,
      });
      toast.success(t("adminRet.updated", { rma: r.rmaNumber, status: t(`rmaStatus.${nextStatus}`) }));
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminRet.failedUpdate"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <RotateCcw className="w-6 h-6 text-indigo-600" /> {t("adminRet.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t("adminRet.subheading")}</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="">{t("adminRet.allStatuses")}</option>
          <option value="Requested">{t("rmaStatus.Requested")}</option>
          <option value="Approved">{t("rmaStatus.Approved")}</option>
          <option value="ItemReceived">{t("rmaStatus.ItemReceived")}</option>
          <option value="Inspected">{t("rmaStatus.Inspected")}</option>
          <option value="Completed">{t("rmaStatus.Completed")}</option>
          <option value="Rejected">{t("rmaStatus.Rejected")}</option>
        </select>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">{t("adminRet.loading")}</div>
        ) : returns.length === 0 ? (
          <div className="p-10 text-center rounded-2xl bg-white dark:bg-slate-900 border text-xs text-slate-400">
            {t("adminRet.none")}
          </div>
        ) : (
          returns.map((r) => (
            <div key={r.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-black text-indigo-600">{r.rmaNumber}</span>
                  <span className="mx-2 text-slate-400">•</span>
                  <span className="font-bold">{t(`rmaType.${r.type}`)}</span>
                  <span className="mx-2 text-slate-400">•</span>
                  <span>{t("adminRet.order", { number: r.orderNumber })}</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold">
                  {t(`rmaStatus.${r.status}`)}
                </span>
              </div>

              <div className="text-slate-600 dark:text-slate-300">
                <strong>{t("adminRet.reason")}</strong> {r.reason} {r.adminNotes ? t("adminRet.adminNote", { note: r.adminNotes }) : ""}
              </div>

              <div className="flex flex-wrap gap-2">
                {r.items.map((it) => (
                  <span key={it.id} className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border text-[11px]">
                    {it.productName} ({it.sku}) × {it.quantity}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {r.status === "Requested" && (
                  <>
                    <button onClick={() => advance(r, "Approved")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">{t("adminRet.approveRma")}</button>
                    <button onClick={() => advance(r, "Rejected")} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 font-bold cursor-pointer">{t("adminRet.reject")}</button>
                  </>
                )}
                {r.status === "Approved" && (
                  <>
                    <button onClick={() => advance(r, "ItemReceived", true)} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer">
                      {t("adminRet.markReceivedRestock")}
                    </button>
                    <button onClick={() => advance(r, "ItemReceived", false)} className="px-3 py-1.5 rounded-lg border font-bold cursor-pointer">
                      {t("adminRet.markReceivedNoRestock")}
                    </button>
                  </>
                )}
                {(r.status === "ItemReceived" || r.status === "Inspected") && (
                  <button onClick={() => advance(r, "Completed")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                    {t("adminRet.completeRefund")}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
