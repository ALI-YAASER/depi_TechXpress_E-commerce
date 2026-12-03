import { useState, useEffect } from "react";
import { ShieldCheck, UserPlus, Power, Check, X } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { RoleInfoDto, StaffMemberDto } from "../../types/auth";
import { toast } from "sonner";

export default function AdminStaffPage() {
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
      toast.error(err?.response?.data?.message || "Failed to load staff directory.");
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
      toast.error("Select at least one role.");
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
      toast.success("Staff account created.");
      setShowCreate(false);
      setFullName("");
      setEmail("");
      setPassword("");
      setReason("");
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create staff member.");
    }
  };

  const handleSaveRoles = async (member: StaffMemberDto) => {
    if (selectedRoles.length === 0) {
      toast.error("At least one role is required.");
      return;
    }
    try {
      await adminService.updateStaffRoles(member.id, selectedRoles, "Role assignment updated in admin panel");
      toast.success(`Updated roles for ${member.fullName}`);
      setEditingStaff(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update roles.");
    }
  };

  const handleToggleStatus = async (member: StaffMemberDto) => {
    const nextState = !member.isActive;
    const msg = window.prompt(
      nextState ? `Reason for reactivating ${member.fullName}:` : `Reason for suspending ${member.fullName}:`
    );
    if (msg === null) return;
    try {
      await adminService.updateStaffStatus(member.id, nextState, msg || undefined);
      toast.success(nextState ? "Staff account activated." : "Staff account suspended.");
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to change staff status.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-600" /> Staff & Role Governance
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Least-privilege role assignment enforced on backend authorization policies.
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
          <UserPlus className="w-4 h-4" /> Add Staff Member
        </button>
      </div>

      {/* Staff List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-bold">Staff Member</th>
              <th className="px-4 py-3 font-bold">Assigned Roles</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold">Last Login</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">Loading staff accounts...</td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">No staff accounts found.</td>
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
                      {m.isActive ? "Active" : "Suspended"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString() : "Never"}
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
                      Edit Roles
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
                      <Power className="w-3 h-3" /> {m.isActive ? "Suspend" : "Activate"}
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
        <h2 className="text-sm font-black text-slate-900 dark:text-white mb-3">Role Permissions Matrix</h2>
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
            <h3 className="text-base font-black">Create Staff Account</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
              />
              <input
                required
                type="email"
                placeholder="Work Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
              />
            </div>
            <input
              required
              type="password"
              minLength={8}
              placeholder="Initial Password (min 8 chars + number)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
            />
            <div>
              <span className="block text-xs font-bold mb-2">Assign Roles</span>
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
              placeholder="Reason / onboarding note (audit log)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                Create Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Roles Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-black">Edit Roles: {editingStaff.fullName}</h3>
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
                Cancel
              </button>
              <button type="button" onClick={() => handleSaveRoles(editingStaff)} className="px-4 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                Save Roles
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
