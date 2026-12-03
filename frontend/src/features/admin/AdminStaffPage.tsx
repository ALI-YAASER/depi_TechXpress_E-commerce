import { useState, useEffect } from "react";
import { ShieldCheck, UserPlus, Power, Check, X } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { RoleInfoDto, StaffMemberDto } from "../../types/auth";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

export default function AdminStaffPage() {
  const { t } = useLanguage();
  const [staff, setStaff] = useState<StaffMemberDto[]>([]);
  const [roles, setRoles] = useState<RoleInfoDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(["OrderManager"]);
  const [reason, setReason] = useState("");
  const [editingStaff, setEditingStaff] = useState<StaffMemberDto | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([adminService.getStaff(), adminService.getRoles()]);
      setStaff(s);
      setRoles(r);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminStaff.failedLoad"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleRole = (roleName: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleName) ? prev.filter((r) => r !== roleName) : [...prev, roleName]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRoles.length === 0) {
      toast.error(t("adminStaff.selectAtLeastOne"));
      return;
    }
    try {
      await adminService.createStaff({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        roles: selectedRoles,
        reason: reason.trim() || undefined,
      });
      toast.success(t("adminStaff.created"));
      setShowCreate(false);
      setFullName("");
      setEmail("");
      setPassword("");
      setReason("");
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminStaff.failedCreate"));
    }
  };

  const handleSaveRoles = async (member: StaffMemberDto) => {
    if (selectedRoles.length === 0) {
      toast.error(t("adminStaff.atLeastOneRequired"));
      return;
    }
    try {
      await adminService.updateStaffRoles(member.id, selectedRoles, t("adminStaff.roleAssignmentNote"));
      toast.success(t("adminStaff.updatedRoles", { name: member.fullName }));
      setEditingStaff(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminStaff.failedUpdateRoles"));
    }
  };

  const handleToggleStatus = async (member: StaffMemberDto) => {
    const nextState = !member.isActive;
    const msg = window.prompt(
      nextState ? t("adminStaff.reactivatePrompt", { name: member.fullName }) : t("adminStaff.suspendPrompt", { name: member.fullName })
    );
    if (msg === null) return;
    try {
      await adminService.updateStaffStatus(member.id, nextState, msg || undefined);
      toast.success(nextState ? t("adminStaff.activated") : t("adminStaff.suspendedDone"));
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminStaff.failedStatus"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-600" /> {t("adminStaff.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {t("adminStaff.subheading")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedRoles(["OrderManager"]);
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> {t("adminStaff.addStaff")}
        </button>
      </div>

      {/* Staff List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-bold">{t("adminStaff.member")}</th>
              <th className="px-4 py-3 font-bold">{t("adminStaff.assignedRoles")}</th>
              <th className="px-4 py-3 font-bold">{t("adminStaff.status")}</th>
              <th className="px-4 py-3 font-bold">{t("adminStaff.lastLogin")}</th>
              <th className="px-4 py-3 font-bold text-right">{t("adminStaff.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">{t("adminStaff.loading")}</td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">{t("adminStaff.none")}</td>
              </tr>
            ) : (
              staff.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">{m.fullName}</div>
                    <div className="text-[11px] text-slate-500">{m.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {m.roles.map((r) => (
                        <span key={r} className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      m.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                    }`}>
                      {m.isActive ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                      {m.isActive ? t("adminStaff.active") : t("adminStaff.suspended")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString() : t("adminStaff.never")}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStaff(m);
                        setSelectedRoles([...m.roles]);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {t("adminStaff.editRoles")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(m)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        m.isActive
                          ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                          : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      <Power className="w-3 h-3" /> {m.isActive ? t("adminStaff.suspend") : t("adminStaff.activate")}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Role Permissions Matrix */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-sm font-black text-slate-900 dark:text-white mb-3">{t("adminStaff.matrix")}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {roles.map((r) => (
            <div key={r.name} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
              <div className="font-bold text-xs text-indigo-600 dark:text-indigo-400 mb-2">{r.name}</div>
              <div className="flex flex-wrap gap-1">
                {r.permissions.map((p) => (
                  <span key={p} className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Create Staff Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-black">{t("adminStaff.createTitle")}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder={t("adminStaff.fullName")}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
              />
              <input
                required
                type="email"
                placeholder={t("adminStaff.workEmail")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
              />
            </div>
            <input
              required
              type="password"
              minLength={8}
              placeholder={t("adminStaff.passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
            />
            <div>
              <span className="block text-xs font-bold mb-2">{t("adminStaff.assignRoles")}</span>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {roles.filter((r) => r.name !== "Customer").map((r) => (
                  <label key={r.name} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(r.name)}
                      onChange={() => toggleRole(r.name)}
                    />
                    <span>{r.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <input
              placeholder={t("adminStaff.reasonPlaceholder")}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                {t("adminStaff.cancel")}
              </button>
              <button type="submit" className="px-4 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                {t("adminStaff.createAccount")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Roles Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-black">{t("adminStaff.editRolesTitle", { name: editingStaff.fullName })}</h3>
            <div className="grid grid-cols-2 gap-2">
              {roles.filter((r) => r.name !== "Customer").map((r) => (
                <label key={r.name} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes(r.name)}
                    onChange={() => toggleRole(r.name)}
                  />
                  <span>{r.name}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingStaff(null)} className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                {t("adminStaff.cancel")}
              </button>
              <button type="button" onClick={() => handleSaveRoles(editingStaff)} className="px-4 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                {t("adminStaff.saveRoles")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
