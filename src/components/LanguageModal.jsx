import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, CheckCircle2, Globe, X } from "lucide-react";

const LANGUAGES = [
  {
    code: "en",
    name: "English",
    native: "English",
    glyph: "Aa",
  },
  {
    code: "hi",
    name: "Hindi",
    native: "हिन्दी",
    glyph: "अ",
  },
];

const normalizeLanguage = (lang) => (lang?.startsWith("hi") ? "hi" : "en");

const LanguageModal = ({ onClose }) => {
  const { t, i18n } = useTranslation();
  const activeLanguage = normalizeLanguage(i18n.language);

  const [selectedLanguage, setSelectedLanguage] = useState(activeLanguage);
  const [saved, setSaved] = useState(false);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [onClose]);

  const handleSelect = (code) => {
    setSelectedLanguage(code);
    setSaved(false);
  };

  const handleApply = () => {
    if (!selectedLanguage) return;

    i18n.changeLanguage(selectedLanguage);

    const url = new URL(window.location);
    url.searchParams.set("language", selectedLanguage);
    window.history.pushState({}, "", url);

    setSaved(true);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      onClose();
    }, 1000);
  };

  const hasChanged = selectedLanguage !== activeLanguage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
      <style>{`
        @keyframes langBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes langCardIn {
          from {
            opacity: 0;
            transform: translateY(14px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      {/* Frosted backdrop */}
      <div
        className="absolute inset-0 bg-[#1c1318]/48 backdrop-blur-md pointer-events-auto"
        style={{ animation: "langBackdropIn 0.22s ease-out forwards" }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="select-language-title"
        style={{
          animation:
            "langCardIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
        className="relative z-10 pointer-events-auto w-full max-w-md overflow-hidden rounded-3xl bg-[#f8f7f4] border border-[#592941]/15 shadow-[0_24px_64px_rgba(28,19,24,0.34)]"
      >
        {/* Signature sand header with subtle contour arcs */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#D6D5C9] via-[#CAC8BB] to-[#bebba9] px-5 pt-5 pb-4 border-b border-[#592941]/12">
          <svg
            aria-hidden="true"
            viewBox="0 0 220 120"
            className="pointer-events-none absolute -right-6 -top-6 w-44 h-24 text-[#592941] opacity-[0.09]"
            fill="none"
          >
            <circle cx="155" cy="30" r="30" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="155" cy="30" r="52" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="155" cy="30" r="74" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#592941] text-[#D6D5C9] flex items-center justify-center flex-shrink-0 shadow-[0_6px_16px_rgba(89,41,65,0.28)]">
                <Globe size={19} strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <h2
                  id="select-language-title"
                  className="text-[17px] font-bold tracking-tight text-[#2d2027] leading-tight truncate"
                >
                  {t("Select Language")}
                </h2>
                <p className="text-xs text-[#54444d] mt-0.5 leading-snug">
                  {t("change_info_1")}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close")}
              className="w-9 h-9 rounded-xl bg-white/45 hover:bg-white/75 active:scale-95 border border-[#592941]/12 text-[#592941] flex items-center justify-center flex-shrink-0 transition-all cursor-pointer"
            >
              <X size={17} strokeWidth={2.3} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Language option cards */}
          <div className="space-y-2.5">
            {LANGUAGES.map((language) => {
              const isSelected = selectedLanguage === language.code;
              const isCurrent = activeLanguage === language.code;
              return (
                <button
                  key={language.code}
                  type="button"
                  onClick={() => handleSelect(language.code)}
                  className={`group w-full rounded-2xl border p-3.5 flex items-center gap-3.5 text-left transition-all duration-150 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-[#592941]/30 cursor-pointer ${
                    isSelected
                      ? "bg-[#592941]/[0.06] border-[#592941] shadow-[0_4px_14px_rgba(89,41,65,0.1)]"
                      : "bg-white border-[#592941]/12 hover:border-[#592941]/35 shadow-[0_1px_4px_rgba(45,32,39,0.04)]"
                  }`}
                >
                  {/* Script emblem */}
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-base font-bold transition-all duration-150 ${
                      isSelected
                        ? "bg-[#592941] text-[#D6D5C9] shadow-[0_4px_12px_rgba(89,41,65,0.28)]"
                        : "bg-[#eeece7] text-[#592941] group-hover:bg-[#e5e2da]"
                    }`}
                  >
                    {language.glyph}
                  </div>

                  {/* Language label */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[15px] font-bold leading-snug truncate ${
                          isSelected ? "text-[#592941]" : "text-[#2d2027]"
                        }`}
                      >
                        {language.name}
                      </span>
                      {isCurrent && (
                        <span className="flex-shrink-0 text-[10px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded-full bg-[#eeece7] text-[#592941]">
                          {t("Current Language")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#786870] mt-0.5 truncate">
                      {language.native}
                    </p>
                  </div>

                  {/* Radio check indicator */}
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                      isSelected
                        ? "bg-[#592941] text-white shadow-[0_2px_6px_rgba(89,41,65,0.3)]"
                        : "border-[1.5px] border-[#592941]/25 bg-white group-hover:border-[#592941]/50"
                    }`}
                  >
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Success Banner */}
          {saved && (
            <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200/90 px-4 py-3 text-emerald-800">
              <CheckCircle2
                size={18}
                strokeWidth={2.2}
                className="text-emerald-600 flex-shrink-0"
              />
              <p className="text-xs font-semibold leading-snug">
                {t("change_info_2")}!
              </p>
            </div>
          )}

          {/* Primary Apply CTA */}
          <button
            type="button"
            onClick={handleApply}
            disabled={!hasChanged || saved}
            className="w-full h-12 px-4 rounded-2xl font-semibold text-sm text-white bg-gradient-to-r from-[#592941] to-[#6e3451] hover:from-[#67314c] hover:to-[#7b3b5b] active:scale-[0.99] shadow-[0_8px_22px_rgba(89,41,65,0.28)] flex items-center justify-center gap-2 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#592941] cursor-pointer disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed disabled:active:scale-100"
          >
            <Check size={17} strokeWidth={2.5} />
            <span>{t("Change Language")}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LanguageModal;
