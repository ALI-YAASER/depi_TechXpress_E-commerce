import { useState, useEffect, useCallback, type FormEvent } from "react";
import { HeadphonesIcon, Send, Plus } from "lucide-react";
import { enterpriseService, type SupportTicketDto } from "../../services/enterpriseService";
import { useShop } from "../../context/ShopContext";
import { toast } from "sonner";

export default function SupportPage() {
  const { isAuthenticated, user } = useShop();
  const [tickets, setTickets] = useState<SupportTicketDto[]>([]);
  const [selected, setSelected] = useState<SupportTicketDto | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [showNew, setShowNew] = useState(!isAuthenticated);

  const [guestEmail, setGuestEmail] = useState(user?.email || "");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Order");
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const list = await enterpriseService.getMyTickets();
      setTickets(list);
      if (selected) {
        const updated = list.find((t) => t.id === selected.id);
        if (updated) setSelected(updated);
      }
    } catch {
      // ignore
    }
  }, [isAuthenticated, selected]);

  useEffect(() => {
    void loadTickets();
  }, [isAuthenticated]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await enterpriseService.createSupportTicket({
        guestEmail: !isAuthenticated ? guestEmail.trim() : undefined,
        orderId: orderId ? Number(orderId) : undefined,
        subject: subject.trim(),
        category,
        message: message.trim(),
      });
      toast.success(`Support Ticket ${created.ticketNumber} created!`);
      setSubject("");
      setMessage("");
      setOrderId("");
      setShowNew(false);
      if (isAuthenticated) {
        setTickets((prev) => [created, ...prev]);
        setSelected(created);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to submit ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !replyBody.trim()) return;
    try {
      const updated = await enterpriseService.addTicketMessage(selected.id, replyBody.trim());
      setSelected(updated);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setReplyBody("");
    } catch {
      toast.error("Failed to send reply.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2">
              <HeadphonesIcon className="w-7 h-7 text-indigo-600" /> Customer Support Desk
            </h1>
            <p className="text-xs text-slate-500 mt-1">Need help with an order, warranty claim, payment verification, or product compatibility?</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="px-4 h-10 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Ticket
          </button>
        </div>

        {(showNew || !isAuthenticated) && (
          <form onSubmit={handleCreate} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
            <h2 className="text-base font-black">Open a Support Request</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {!isAuthenticated && (
                <input
                  required
                  type="email"
                  placeholder="Your Contact Email *"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="h-10 px-3 rounded-xl border bg-white dark:bg-slate-950"
                />
              )}
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 px-3 rounded-xl border bg-white dark:bg-slate-950">
                <option value="Order">Order & Delivery</option>
                <option value="Payment">Payment Verification</option>
                <option value="Warranty">Warranty & RMA</option>
                <option value="Technical">Technical Compatibility</option>
                <option value="General">General Inquiry</option>
              </select>
              <input
                type="number"
                placeholder="Order ID (optional)"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="h-10 px-3 rounded-xl border bg-white dark:bg-slate-950"
              />
            </div>
            <input
              required
              placeholder="Subject *"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border bg-white dark:bg-slate-950"
            />
            <textarea
              required
              rows={4}
              placeholder="Describe your issue or question in detail *"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3 rounded-xl border bg-white dark:bg-slate-950"
            />
            <button type="submit" disabled={submitting} className="px-6 h-10 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
              {submitting ? "Submitting..." : "Submit Ticket"}
            </button>
          </form>
        )}

        {isAuthenticated && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-2">
              {tickets.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400 text-center">
                  You have no support tickets yet.
                </div>
              ) : (
                tickets.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => setSelected(tk)}
                    className={`w-full text-start p-4 rounded-2xl border transition-colors cursor-pointer ${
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
                    <div className="text-[11px] text-slate-400 mt-0.5">{tk.category} • {new Date(tk.createdAt).toLocaleDateString()}</div>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7">
              {selected ? (
                <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="text-xs font-mono text-indigo-600">{selected.ticketNumber} • {selected.status}</div>
                    <h3 className="font-black text-lg">{selected.subject}</h3>
                  </div>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {selected.messages.map((m) => (
                      <div key={m.id} className={`p-3 rounded-2xl text-xs ${m.isStaff ? "bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100" : "bg-slate-50 dark:bg-slate-950"}`}>
                        <div className="flex justify-between font-bold mb-1">
                          <span>{m.senderName}</span>
                          <span className="text-[10px] text-slate-400">{new Date(m.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  {selected.status !== "Closed" && (
                    <form onSubmit={handleReply} className="flex gap-2 pt-2">
                      <input
                        required
                        placeholder="Write a reply..."
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        className="flex-1 h-10 px-3 rounded-xl border text-xs bg-white dark:bg-slate-950"
                      />
                      <button type="submit" className="px-4 h-10 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Send className="w-3.5 h-3.5" /> Reply
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                  Select a ticket from the list to view conversation updates.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
