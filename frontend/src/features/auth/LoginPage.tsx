import { useState, type FormEvent } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Cpu
} from "lucide-react";
import { authService } from "../../services/authService";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser } = useShop();
  const { t, isRTL } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || "/profile";

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!email.trim() || !password) {
      setErrorMsg(t("auth.errEmptyCreds"));
      return;
    }

    setIsLoading(true);

    try {
      const res = await authService.login({
        email: email.trim(),
        password
      });

      await refreshUser();

      if (res.user?.roles?.some((r) => r !== "Customer")) {
        navigate("/admin");
      } else {
        navigate(from);
      }
    } catch (err: any) {
      if (err?.response?.data?.message) {
        setErrorMsg(err.response.data.message);
      } else if (err?.response?.data?.errors) {
        const errorValues = Object.values(err.response.data.errors).flat();
        setErrorMsg(errorValues.join(" "));
      } else if (err?.response?.status === 401) {
        setErrorMsg(t("auth.errInvalidCreds"));
      } else if (err?.code === "ERR_NETWORK") {
        setErrorMsg("Unable to connect to TechXpress backend server.");
      } else {
        setErrorMsg(err?.message || t("auth.errInvalidCreds"));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30 group-hover:scale-105 transition-transform">
              <Cpu className="w-6 h-6" />
            </div>
            <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight" dir="ltr">
              Tech<span className="text-indigo-600 dark:text-indigo-400">Xpress</span>
            </span>
          </Link>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {t("auth.signInTitle")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
            {t("auth.signInSubtitle")}
          </p>
        </div>

        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t("auth.workEmail")}
              </label>
              <div className="relative">
                <Mail className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2`} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className={`w-full h-11 ${isRTL ? "pr-10 pl-4" : "pl-10 pr-4"} rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t("auth.password")}
                </label>
                <span className="text-[11px] font-semibold text-slate-400">
                  {t("auth.minChars")}
                </span>
              </div>
              <div className="relative">
                <Lock className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2`} />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-10 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`text-slate-400 hover:text-slate-600 absolute ${isRTL ? "left-3.5" : "right-3.5"} top-1/2 -translate-y-1/2 cursor-pointer`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                />
                <span className="text-slate-600 dark:text-slate-300 font-medium">{t("auth.keepSignedIn")}</span>
              </label>
              <Link to="/forgot-password" className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                Forgot Password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95 disabled:bg-slate-400"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {t("auth.authenticating")}
                </span>
              ) : (
                <>
                  <span>{t("common.signIn")}</span>
                  <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
                </>
              )}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">
                {isRTL ? "حسابات تجريبية (وضع التطوير فقط)" : "Quick Dev Login (Development Only)"}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@techxpress.com");
                    setPassword("Admin12345!");
                  }}
                  className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 text-start transition-colors cursor-pointer"
                >
                  <div className="text-xs font-black text-indigo-700 dark:text-indigo-300">
                    {isRTL ? "حساب الأدمن" : "Admin Account"}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">admin@techxpress.com</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("customer@techxpress.com");
                    setPassword("Customer123!");
                  }}
                  className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-start transition-colors cursor-pointer"
                >
                  <div className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                    {isRTL ? "حساب المستخدم" : "Customer Account"}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">customer@techxpress.com</div>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          <span>{t("auth.noAccount")} </span>
          <Link
            to="/register"
            className="font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 underline"
          >
            {t("auth.createAccount")}
          </Link>
        </div>
      </div>
    </div>
  );
}
