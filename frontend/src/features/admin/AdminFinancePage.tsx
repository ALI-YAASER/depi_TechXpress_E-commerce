import { useState, useEffect, useCallback } from "react";
import { Wallet, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { adminService, type FinancePaymentDto, type FinanceRefundDto } from "../../services/adminService";
import { useShop } from "../../context/ShopContext";
import { toast } from "sonner";

export default function AdminFinancePage() {
  const { hasPermission } = useShop();
  const canRefund = hasPermission("finance.refund");

  const [tab, setTab] = useState<"payments" | "refunds">("payments");
  const [payments, setPayments] = useState<FinancePaymentDto[]>([]);
  const [refunds, setRefunds] = useState<FinanceRefundDto[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [refundTarget, setRefundTarget] = useState<{ orderId: number; orderNumber: string; maxAmount: number } | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "payments") {
        const res = await adminService.getPayments({ status: statusFilter || undefined, pageSize: 40 });
        setPayments(res.items);
      } else {
        const res = await adminService.getRefunds({ pageSize: 40 });
        setRefunds(res.items);
      }
    } catch {
      toast.error("Failed to load financial records.");
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleVerify = async (p: FinancePaymentDto, approve: boolean) => {
    const note = window.prompt(approve ? "Verification confirmation note (optional):" : "Rejection reason:");
    if (note === null) return;
    try {
      await adminService.verifyPayment(p.id, approve, note || undefined);
      toast.success(approve ? "Payment approved & marked Paid." : "Payment proof rejected.");
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Verification failed.");
    }
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      await adminService.issueRefund(refundTarget.orderId, Number(refundAmount), refundReason.trim());
      toast.success("Refund processed successfully.");
      setRefundTarget(null);
      setRefundReason("");
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Refund failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <Wallet className="w-6 h-6 text-indigo-600" /> Finance, Payments & Refunds
          </h1>
          <p className="text-xs text-slate-500 mt-1">Verify InstaPay/SmartWallet receipts and issue authorized full or partial refunds.</p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("payments")}
            className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "payments" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}
          >
            Payment Transactions
          </button>
          <button
            type="button"
            onClick={() => setTab("refunds")}
            className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "refunds" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}
          >
            Refunds Ledger
          </button>
        </div>
      </div>

      {tab === "payments" ? (
        <>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="">All Payment Statuses</option>
              <option value="VerificationPending">Verification Pending</option>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
              <option value="PartiallyRefunded">Partially Refunded</option>
              <option value="Refunded">Refunded</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">Order</th>
                  <th className="px-4 py-3 font-bold">Provider / Reference</th>
                  <th className="px-4 py-3 font-bold">Amount</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading payments...</td></tr>
                ) : payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold">{p.orderNumber}</div>
                      <div className="text-[11px] text-slate-400">{p.customerName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold">{p.provider}</div>
                      <div className="text-[11px] font-mono text-slate-500">{p.externalReference || p.providerPaymentId || "—"}</div>
                      {p.proofNote && <div className="text-[10px] text-slate-400">{p.proofNote}</div>}
                    </td>
                    <td className="px-4 py-3 font-black">{p.amount.toLocaleString()} {p.currency}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-[10px]">{p.status}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {canRefund && (p.status === "VerificationPending" || (p.status === "Pending" && p.provider !== "CashOnDelivery")) && (
                        <>
                          <button onClick={() => handleVerify(p, true)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-bold cursor-pointer">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button onClick={() => handleVerify(p, false)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-600 font-bold cursor-pointer">
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {canRefund && (p.status === "Paid" || p.status === "PartiallyRefunded") && (
                        <button
                          onClick={() => {
                            setRefundTarget({ orderId: p.orderId, orderNumber: p.orderNumber, maxAmount: p.amount });
                            setRefundAmount(String(p.amount));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 text-amber-800 font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Refund
                        </button>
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
                <th className="px-4 py-3 font-bold">Order</th>
                <th className="px-4 py-3 font-bold">Amount</th>
                <th className="px-4 py-3 font-bold">Provider</th>
                <th className="px-4 py-3 font-bold">Reason</th>
                <th className="px-4 py-3 font-bold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {refunds.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono font-bold">{r.orderNumber}</td>
                  <td className="px-4 py-3 font-black text-rose-600">-{r.amount.toLocaleString()} {r.currency}</td>
                  <td className="px-4 py-3">{r.provider} {r.providerRefundId ? `(${r.providerRefundId})` : ""}</td>
                  <td className="px-4 py-3">{r.reason}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(r.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form onSubmit={handleIssueRefund} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border text-xs">
            <h3 className="font-black text-base">Issue Refund — Order #{refundTarget.orderNumber}</h3>
            <div>
              <label className="font-bold block mb-1">Amount (EGP, max {refundTarget.maxAmount})</label>
              <input type="number" step="0.01" min={0.01} max={refundTarget.maxAmount} required value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className="w-full h-9 px-3 rounded-xl border bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="font-bold block mb-1">Reason *</label>
              <textarea required rows={3} value={refundReason} onChange={(e) => setRefundReason(e.target.value)} className="w-full p-3 rounded-xl border bg-white dark:bg-slate-950" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="px-4 h-9 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 h-9 rounded-xl bg-rose-600 text-white font-bold cursor-pointer">Process Refund</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
