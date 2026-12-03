import { useState, useEffect, useCallback } from "react";
import { Warehouse, History, Search, SlidersHorizontal } from "lucide-react";
import { adminService, type InventoryItemDto, type InventoryMovementDto } from "../../services/adminService";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

export default function AdminInventoryPage() {
  const { t } = useLanguage();
  const { hasPermission } = useShop();
  const canManage = hasPermission("inventory.manage");

  const [tab, setTab] = useState<"stock" | "movements">("stock");
  const [items, setItems] = useState<InventoryItemDto[]>([]);
  const [movements, setMovements] = useState<InventoryMovementDto[]>([]);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "stock") {
        const res = await adminService.getInventory({
          search: search || undefined,
          lowStockOnly: lowStockOnly || undefined,
          pageSize: 50,
        });
        setItems(res.items);
      } else {
        const res = await adminService.getInventoryMovements({ pageSize: 50 });
        setMovements(res.items);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminInv.failedLoad"));
    } finally {
      setLoading(false);
    }
  }, [tab, search, lowStockOnly, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const adjustStock = async (item: InventoryItemDto, delta?: number) => {
    const reason = window.prompt(
      delta !== undefined
        ? t("adminInv.reasonForDelta", { delta: delta > 0 ? `+${delta}` : delta, sku: item.sku })
        : t("adminInv.enterExactQty", { sku: item.sku, reserved: item.reservedQuantity ?? 0 })
    );
    if (reason === null) return;

    try {
      if (delta !== undefined) {
        await adminService.updateStock(item.productId, { delta, reason: reason || t("adminInv.adminAdjustment") });
      } else {
        const val = Number(window.prompt(t("adminInv.newExactQty", { current: item.stockQuantity }), String(item.stockQuantity)));
        if (isNaN(val) || val < 0) return;
        await adminService.updateStock(item.productId, { stockQuantity: val, reason: reason || t("adminInv.countReconciliation") });
      }
      toast.success(t("adminInv.updatedRecorded"));
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminInv.updateRejected"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Warehouse className="w-6 h-6 text-indigo-600" /> {t("adminInv.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t("adminInv.subheading")}</p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("stock")}
            className={`inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "stock" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> {t("adminInv.stockLevels")}
          </button>
          <button
            type="button"
            onClick={() => setTab("movements")}
            className={`inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "movements" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <History className="w-3.5 h-3.5" /> {t("adminInv.movementLedger")}
          </button>
        </div>
      </div>

      {tab === "stock" ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                placeholder={t("adminInv.filterPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-64"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
              {t("adminInv.lowStockAlertsOnly")}
            </label>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">{t("adminInv.product")}</th>
                  <th className="px-4 py-3 font-bold">{t("adminInv.onHand")}</th>
                  <th className="px-4 py-3 font-bold">{t("adminInv.reserved")}</th>
                  <th className="px-4 py-3 font-bold">{t("adminInv.available")}</th>
                  <th className="px-4 py-3 font-bold">{t("adminInv.alertStatus")}</th>
                  <th className="px-4 py-3 font-bold text-right">{t("adminInv.adjust")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{t("adminInv.loadingStock")}</td></tr>
                ) : items.map((item) => (
                  <tr key={item.productId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-bold">{item.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{item.sku} • {item.brandName}</div>
                    </td>
                    <td className="px-4 py-3 font-bold">{item.stockQuantity}</td>
                    <td className="px-4 py-3 font-bold text-amber-600">{item.reservedQuantity ?? 0}</td>
                    <td className="px-4 py-3 font-black text-indigo-600">{item.availableQuantity ?? item.stockQuantity}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.isLowStock ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                        {item.isLowStock ? t("adminInv.lowStock") : t("adminInv.healthy")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {canManage && (
                        <>
                          <button onClick={() => adjustStock(item, 5)} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-bold cursor-pointer">+5</button>
                          <button onClick={() => adjustStock(item, -1)} className="px-2 py-1 rounded bg-rose-50 text-rose-600 font-bold cursor-pointer">-1</button>
                          <button onClick={() => adjustStock(item)} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">{t("adminInv.set")}</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-bold">{t("adminInv.date")}</th>
                <th className="px-4 py-3 font-bold">{t("adminInv.product")}</th>
                <th className="px-4 py-3 font-bold">{t("adminInv.type")}</th>
                <th className="px-4 py-3 font-bold">{t("adminInv.deltaOnHand")}</th>
                <th className="px-4 py-3 font-bold">{t("adminInv.deltaReserved")}</th>
                <th className="px-4 py-3 font-bold">{t("adminInv.balance")}</th>
                <th className="px-4 py-3 font-bold">{t("adminInv.referenceReason")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{new Date(m.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 font-bold">{m.productName} {m.variantName ? `(${m.variantName})` : ""}</td>
                  <td className="px-4 py-3 font-bold">{m.movementType}</td>
                  <td className={`px-4 py-3 font-bold ${m.deltaOnHand > 0 ? "text-emerald-600" : m.deltaOnHand < 0 ? "text-rose-600" : "text-slate-400"}`}>{m.deltaOnHand > 0 ? `+${m.deltaOnHand}` : m.deltaOnHand}</td>
                  <td className={`px-4 py-3 font-bold ${m.deltaReserved > 0 ? "text-amber-600" : m.deltaReserved < 0 ? "text-indigo-600" : "text-slate-400"}`}>{m.deltaReserved > 0 ? `+${m.deltaReserved}` : m.deltaReserved}</td>
                  <td className="px-4 py-3 font-mono">{m.balanceOnHand} / {m.balanceReserved}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{m.referenceType} {m.referenceId} {m.reason ? `• ${m.reason}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
