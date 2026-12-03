import { useLanguage } from "../../context/LanguageContext";

export default function PagePlaceholder({ title }: { title: string }) {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-slate-500 dark:text-slate-400">{t("common.pageUnderConstruction")}</p>
    </div>
  );
}
