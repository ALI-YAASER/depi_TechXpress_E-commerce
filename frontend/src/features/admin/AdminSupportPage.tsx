import { useState, useEffect, useCallback, type FormEvent } from "react";
import { HeadphonesIcon, Send } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { SupportTicketDto } from "../../services/enterpriseService";
import { toast } from "sonner";

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicketDto[]>([]);
  const [selected, setSelected] = useState<SupportTicketDto | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [reply, setReply] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await adminService.getSupportTickets({ status: statusFilter || undefined, pageSize: 40 });
      setTickets(res.items);
      if (selected) {
        const refreshed = res.items.find((x) => x.id === selected.id);
        if (refreshed) setSelected(refreshed);
      }
    } catch {
      toast.error("Failed to load support tickets.");
    }
  }, [statusFilter, selected]);

  useEffect(() => {
    void load();
  }, [statusFilter]);

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    try {
      const updated = await adminService.replySupportTicket(selected.id, reply.trim());
      setSelected(updated);
      setTickets((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setReply("");
      toast.success("Reply dispatched & customer notified.");
    } catch {
      toast.error("Failed to send reply.");
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!selected) return;
    try {
      const updated = await adminService.updateSupportTicket(selected.id, { status });
      setSelected(updated);
      setTickets((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      toast.success(`Ticket marked ${status}`);
    } catch {
      toast.error("Failed to update ticket.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <HeadphonesIcon className="w-6 h-6 text-indigo-600" /> Support Desk Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1">Respond to customer complaints, technical inquiries, and order issues.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="">All Tickets</option>
          <option value="Open">Open</option>
          <option value="InProgress">InProgress</option>
          <option value="WaitingCustomer">WaitingCustomer</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2">
          {tickets.map((tk) => (
            <button
              key={tk.id}
              type="button"
              onClick={() => setSelected(tk)}
              className={`w-full text-start p-4 rounded-2xl border cursor-pointer ${
                selected?.id === tk.id
                  ? "border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              }`}
            >
              <div className="flex justify-between text-xs font-bold">
                <span className="font-mono text-indigo-600">{tk.ticketNumber}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]">{tk.status}</span>
              </div>
              <div className="font-bold text-sm mt-1 truncate">{tk.subject}</div>
              <div className="text-[11px] text-slate-400">{tk.category} • {tk.guestEmail || tk.userId?.slice(0, 8)}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono text-indigo-600">{selected.ticketNumber}</div>
                  <h3 className="font-black text-lg">{selected.subject}</h3>
                </div>
                <select
                  value={selected.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border text-xs font-bold bg-white dark:bg-slate-950"
                >
                  <option value="Open">Open</option>
                  <option value="InProgress">InProgress</option>
                  <option value="WaitingCustomer">WaitingCustomer</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {selected.messages.map((m) => (
                  <div key={m.id} className={`p-3 rounded-xl text-xs ${m.isStaff ? "bg-indigo-50 dark:bg-indigo-950/30" : "bg-slate-50 dark:bg-slate-950"}`}>
                    <div className="flex justify-between font-bold mb-1">
                      <span>{m.senderName}</span>
                      <span className="text-[10px] text-slate-400">{new Date(m.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleReply} className="flex gap-2">
                <input
                  required
                  placeholder="Write staff response..."
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl border text-xs bg-white dark:bg-slate-950"
                />
                <button type="submit" className="px-4 h-10 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Send className="w-3.5 h-3.5" /> Reply
                </button>
              </form>
            </div>
          ) : (
            <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border text-center text-xs text-slate-400">
              Select a ticket to inspect or reply.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
