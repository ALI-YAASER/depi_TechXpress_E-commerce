import { Link } from "react-router-dom";
import { Cpu, Phone, Mail, MapPin, Clock, MessageSquare, ShieldCheck, Heart } from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";

export default function Footer() {
  const { setIsWishlistOpen } = useShop();
  const { t } = useLanguage();

  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 pt-14 pb-24 md:pb-14" id="footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-12 border-b border-slate-800">
          {/* Brand Col */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2.5 group">
              <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30 group-hover:scale-105 transition-transform">
                <Cpu className="w-6 h-6" />
              </span>
              <span className="flex flex-col">
                <span className="font-extrabold text-2xl text-white tracking-wider leading-none" dir="ltr">
                  TECH<span className="text-cyan-400">XPRESS</span>
                </span>
                <span className="text-[9px] font-bold text-slate-400 tracking-widest uppercase">
                  {t("brand.tagline")}
                </span>
              </span>
            </Link>

            <p className="text-xs leading-relaxed text-slate-400">
              {t("footer.description")}
            </p>

            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{t("footer.certifiedDistributor")}</span>
            </div>
          </div>

          {/* Quick Categories */}
          <div>
            <h3 className="font-bold text-sm text-white uppercase tracking-wider mb-4">
              {t("footer.hardwareCategories")}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/products?categoryId=1" className="hover:text-cyan-400 transition-colors">
                  {t("footer.laptopsWorkstations")}
                </Link>
              </li>
              <li>
                <Link to="/products?categoryId=2" className="hover:text-cyan-400 transition-colors">
                  {t("footer.flagshipSmartphones")}
                </Link>
              </li>
              <li>
                <Link to="/products?categoryId=3" className="hover:text-cyan-400 transition-colors">
                  {t("footer.studioAudio")}
                </Link>
              </li>
              <li>
                <Link to="/products?categoryId=4" className="hover:text-cyan-400 transition-colors">
                  {t("footer.curvedOled")}
                </Link>
              </li>
              <li>
                <Link to="/products?categoryId=5" className="hover:text-cyan-400 transition-colors">
                  {t("footer.gamingConsoles")}
                </Link>
              </li>
              <li>
                <Link to="/products?categoryId=6" className="hover:text-cyan-400 transition-colors">
                  {t("footer.peripheralsGan")}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setIsWishlistOpen(true)}
                  className="hover:text-cyan-400 transition-colors inline-flex items-center gap-1.5 cursor-pointer text-slate-400"
                >
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>{t("footer.savedWishlist")}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Customer Care & Policies */}
          <div>
            <h3 className="font-bold text-sm text-white uppercase tracking-wider mb-4">
              {t("footer.customerCare")}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/recommendations" className="hover:text-cyan-400 transition-colors font-bold text-slate-200">
                  {t("footer.findMyDeviceWizard")}
                </Link>
              </li>
              <li>
                <Link to="/compare" className="hover:text-cyan-400 transition-colors font-bold text-slate-200">
                  {t("footer.sideBySideCompare")}
                </Link>
              </li>
              <li>
                <a href="#guarantees" className="hover:text-cyan-400 transition-colors">
                  {t("footer.inspectionPolicy")}
                </a>
              </li>
              <li>
                <Link to="/profile" className="hover:text-cyan-400 transition-colors">
                  {t("footer.trackOrder")}
                </Link>
              </li>
              <li>
                <a
                  href="https://wa.me/201065712366"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-cyan-400 transition-colors flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t("footer.whatsappSupport")}</span>
                </a>
              </li>
              <li>
                <Link to="/admin" className="hover:text-cyan-400 transition-colors text-slate-500">
                  {t("footer.storeAdminPanel")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h3 className="font-bold text-sm text-white uppercase tracking-wider mb-4">
              {t("footer.directContact")}
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>{t("footer.address")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{t("footer.salesSupport")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>support@techxpress.com</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{t("footer.hours")}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} {t("footer.copyright")}
          </div>

          <div className="flex items-center gap-3 text-slate-400 font-bold flex-wrap">
            <span>{t("footer.cod")}</span> · <span>{t("footer.instapay")}</span> · <span>{t("footer.cards")}</span> · <span>{t("footer.valu")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
