import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Cpu,
  CheckCircle2
} from "lucide-react";
import { authService } from "../../services/authService";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { refreshUser } = useShop();
  const { t, isRTL } = useLanguage();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!fullName.trim()) {
      setErrorMsg(t("auth.errFullName"));
      return;
    }

    if (!email.trim()) {
      setErrorMsg(t("auth.errValidEmail"));
      return;
    }

    if (password.length < 8) {
      setErrorMsg(t("auth.errPassLen"));
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg(t("auth.errPassMatch"));
      return;
    }

    if (!agreedToTerms) {
      setErrorMsg(t("auth.errAgreeTerms"));
      return;
    }

    setIsLoading(true);

    try {
      await authService.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password
      });

      refreshUser();
      navigate("/profile");
    } catch (err: any) {
      if (err?.response?.data?.message) {
        setErrorMsg(err.response.data.message);
      } else if (err?.response?.data?.errors) {
        const errorValues = Object.values(err.response.data.errors).flat();
        setErrorMsg(errorValues.join(" "));
      } else if (err?.code === "ERR_NETWORK") {
        setErrorMsg("Unable to connect to TechXpress backend server. Please verify backend is running on http://localhost:5132.");
      } else {
        setErrorMsg(err?.message || "Registration failed. Please check your data.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-md space-y-8">
        {/* Brand header */}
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
            {t("auth.createTitle")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
            {t("auth.createSubtitle")}
          </p>
        </div>

        {/* Register Card */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t("auth.fullLegalName")} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2`} />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("checkoutModal.fullNamePlaceholder")}
                  className={`w-full h-11 ${isRTL ? "pr-10 pl-4" : "pl-10 pr-4"} rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t("auth.emailAddress")} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2`} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tarek@company.com"
                  className={`w-full h-11 ${isRTL ? "pr-10 pl-4" : "pl-10 pr-4"} rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t("auth.passwordMin")} <span className="text-rose-500">*</span>
              </label>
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

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t("auth.confirmPassword")} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-3.5" : "left-3.5"} top-1/2 -translate-y-1/2`} />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full h-11 ${isRTL ? "pr-10 pl-4" : "pl-10 pr-4"} rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-600 text-xs sm:text-sm font-medium`}
                />
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 rounded text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                />
                <span className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t("auth.agreeTerms")}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95 disabled:bg-slate-400 mt-2"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {t("auth.creatingAccount")}
                </span>
              ) : (
                <>
                  <span>{t("auth.createAccount")}</span>
                  <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
                </>
              )}
            </button>
          </form>

          {/* Guarantees */}
          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t("auth.officialWarranties")}</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{t("auth.14DayReturn")}</span>
            </span>
          </div>
        </div>

        {/* Footer link to Login */}
        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          <span>{t("auth.alreadyAccount")} </span>
          <Link
            to="/login"
            className="font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 underline"
          >
            {t("common.signIn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
