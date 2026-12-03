import { useState, useEffect, useCallback } from "react";
import { FileSearch } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { AuditLogDto } from "../../types/auth";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

export default function AdminAuditLogsPage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("");
  const [actorEmail, setActorEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AuditLogDto | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getAuditLogs({
        entityType: entityType || undefined,
        actorEmail: actorEmail || undefined,
        page,
        pageSize: 25,
      });
      setLogs(res.items);
      setTotalCount(res.totalCount);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminAudit.failedLoad"));
    } finally {
      setLoading(false);
    }
  }, [entityType, actorEmail, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FileSearch className="w-6 h-6 text-indigo-600" /> {t("adminAudit.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t("adminAudit.subheading")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={entityType}
            onChange={(e) => {
              setPage(1);
              setEntityType(e.target.value);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="">{t("adminAudit.allEntities")}</option>
            <option value="Order">{t("adminAudit.entityOrder")}</option>
            <option value="Product">{t("adminAudit.entityProduct")}</option>
            <option value="Payment">{t("adminAudit.entityPayment")}</option>
            <option value="ReturnRequest">{t("adminAudit.entityReturn")}</option>
            <option value="ApplicationUser">{t("adminAudit.entityUser")}</option>
            <option value="SystemSetting">{t("adminAudit.entitySettings")}</option>
          </select>
          <input
            type="search"
            placeholder={t("adminAudit.actorPlaceholder")}
            value={actorEmail}
            onChange={(e) => {
              setPage(1);
              setActorEmail(e.target.value);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-bold">{t("adminAudit.timestamp")}</th>
              <th className="px-4 py-3 font-bold">{t("adminAudit.actor")}</th>
              <th className="px-4 py-3 font-bold">{t("adminAudit.action")}</th>
              <th className="px-4 py-3 font-bold">{t("adminAudit.target")}</th>
              <th className="px-4 py-3 font-bold">{t("adminAudit.reasonNote")}</th>
              <th className="px-4 py-3 font-bold text-right">{t("adminAudit.details")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{t("adminAudit.loading")}</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{t("adminAudit.none")}</td></tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold">{l.actorEmail || t("adminAudit.system")}</div>
                    <div className="text-[10px] text-slate-400">{l.actorRole} • {l.ipAddress}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[11px]">
                      {l.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono">{l.entityType} #{l.entityId}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">{l.reason || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(l)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                    >
                      {t("adminAudit.inspect")}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalCount > 25 && (
        <div className="flex justify-between items-center text-xs text-slate-500">
          <span>{t("adminAudit.totalEvents", { count: totalCount })}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminAudit.prev")}</button>
            <button disabled={page * 25 >= totalCount} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminAudit.next")}</button>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">{selected.action} — {selected.entityType} #{selected.entityId}</h3>
              <button onClick={() => setSelected(null)} className="text-sm font-bold px-2 py-1 cursor-pointer">✕</button>
            </div>
            {selected.beforeJson && (
              <div>
                <span className="text-[11px] font-bold uppercase text-rose-500">{t("adminAudit.before")}</span>
                <pre className="mt-1 p-3 rounded-xl bg-slate-950 text-slate-200 text-[11px] overflow-x-auto">{selected.beforeJson}</pre>
              </div>
            )}
            {selected.afterJson && (
              <div>
                <span className="text-[11px] font-bold uppercase text-emerald-500">{t("adminAudit.after")}</span>
                <pre className="mt-1 p-3 rounded-xl bg-slate-950 text-slate-200 text-[11px] overflow-x-auto">{selected.afterJson}</pre>
              </div>
            )}
            <div className="text-xs text-slate-500">{t("adminAudit.reasonLabel")} {selected.reason || t("adminAudit.na")}</div>
          </div>
        </div>
      )}
    </div>
  );
}
