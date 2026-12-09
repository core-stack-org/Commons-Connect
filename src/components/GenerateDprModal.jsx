import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Inbox,
  Mail,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import authService from "../services/authService.js";

const DPR_LANGUAGES = [
  { code: "en", label: "English", native: "English", tag: "EN" },
  { code: "hi", label: "Hindi", native: "हिन्दी", tag: "हि" },
];

const normalizeDprLanguage = (language) =>
  language === "hi" || language === "en" ? language : "en";

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const GenerateDprModal = ({ currentPlan, onClose }) => {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState(() => authService.getUserEmail() || "");
  const [dprLanguage, setDprLanguage] = useState(() =>
    normalizeDprLanguage(i18n.language),
  );

  useEffect(() => {
    const userEmail = authService.getUserEmail();
    if (userEmail) setEmail(userEmail);
    setDprLanguage(normalizeDprLanguage(i18n.language));
  }, [i18n.language]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const trimmedEmail = email.trim();
  const emailInvalid = Boolean(trimmedEmail) && !isValidEmail(trimmedEmail);
  const canSubmit = Boolean(currentPlan && trimmedEmail && !emailInvalid);

  const handleDownloadDPR = (e) => {
    e.preventDefault();
    if (currentPlan !== null) {
      const body = {
        plan_id: currentPlan.plan_id,
        email_id: trimmedEmail,
        language: dprLanguage,
      };

      fetch(`${import.meta.env.VITE_API_URL}generate_dpr/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      toast.success(
        "You will receive an email from support@core-stack.org upon DPR generation.",
      );
    } else {
      toast.error(t("select_plan"));
    }

    onClose();
  };

  const statusSteps = currentPlan
    ? [
        {
          key: "completed",
          label: t("Completed"),
          active: Boolean(currentPlan.is_dpr_generated),
        },
        {
          key: "reviewed",
          label: t("Reviewed"),
          active: Boolean(currentPlan.is_dpr_reviewed),
        },
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
      <style>{`
        @keyframes dprBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes dprCardIn {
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
        style={{ animation: "dprBackdropIn 0.22s ease-out forwards" }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generate-dpr-title"
        style={{
          animation:
            "dprCardIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
        className="relative z-10 pointer-events-auto w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden rounded-3xl bg-[#f8f7f4] border border-[#592941]/15 shadow-[0_24px_64px_rgba(28,19,24,0.34)]"
      >
        {/* Signature sand header with subtle contour arcs */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#D6D5C9] via-[#CAC8BB] to-[#bebba9] px-5 pt-5 pb-4 border-b border-[#592941]/12 flex-shrink-0">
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
                <FileText size={19} strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <h2
                  id="generate-dpr-title"
                  className="text-[17px] font-bold tracking-tight text-[#2d2027] leading-tight truncate"
                >
                  {t("Generate pre-DPR")}
                </h2>
                <p className="text-xs text-[#54444d] mt-0.5 leading-snug">
                  {t("Enter your email to receive the DPR document.")}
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
        <form
          onSubmit={handleDownloadDPR}
          className="flex-1 overflow-y-auto flex flex-col"
        >
          <div className="p-4 sm:p-5 space-y-4 text-left">
            {/* Plan Alert OR Active Plan + DPR Status Card */}
            {!currentPlan ? (
              <div className="flex items-start gap-3 rounded-2xl border border-red-200/90 bg-white p-4 shadow-[0_2px_8px_rgba(185,28,28,0.06)]">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={18} strokeWidth={2.1} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-red-800 leading-snug">
                    {t("Plan Selection Required")}
                  </p>
                  <p className="text-xs text-red-600/90 mt-0.5 leading-relaxed">
                    {t("Please, select a plan first!")}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#592941]/12 shadow-[0_2px_10px_rgba(45,32,39,0.04)] overflow-hidden">
                {/* Active plan header */}
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#2d2027] truncate">
                      {currentPlan.plan}
                    </p>
                    {currentPlan.village_name && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#786870] max-w-full">
                        <MapPin size={11} className="text-[#8b7480] flex-shrink-0" />
                        <span className="truncate">{currentPlan.village_name}</span>
                      </p>
                    )}
                  </div>
                  <span className="flex-shrink-0 text-[10px] font-bold uppercase tracking-[0.08em] text-[#592941] bg-[#eeece7] px-2.5 py-1 rounded-full">
                    {t("DPR Status")}
                  </span>
                </div>

                {/* Status pills */}
                <div className="px-4 py-2.5 bg-[#f8f7f4]/80 border-t border-[#592941]/[0.08] grid grid-cols-2 gap-2.5">
                  {statusSteps.map(({ key, label, active }) => (
                    <div
                      key={key}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-emerald-50/90 border-emerald-200/80 text-emerald-800"
                          : "bg-white border-[#592941]/10 text-[#786870]"
                      }`}
                    >
                      {active ? (
                        <CheckCircle2
                          size={15}
                          strokeWidth={2.3}
                          className="text-emerald-600 flex-shrink-0"
                        />
                      ) : (
                        <Clock
                          size={14}
                          strokeWidth={2}
                          className="text-[#9c8b94] flex-shrink-0"
                        />
                      )}
                      <span className="truncate">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Form Card: Email + Language */}
            <div className="bg-white rounded-2xl border border-[#592941]/12 shadow-[0_2px_10px_rgba(45,32,39,0.04)] divide-y divide-[#592941]/[0.08]">
              {/* Email field */}
              <div className="p-4">
                <label
                  htmlFor="dpr-email-input"
                  className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#6d5c65] mb-2"
                >
                  {t("Enter your email address")}
                </label>

                <div className="relative">
                  <Mail
                    size={16}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
                      emailInvalid && currentPlan
                        ? "text-red-500"
                        : "text-[#8b7480]"
                    }`}
                  />
                  <input
                    id="dpr-email-input"
                    type="email"
                    placeholder="your.email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={!currentPlan}
                    autoComplete="email"
                    className={`w-full h-11 pl-10 pr-10 rounded-xl border text-sm text-[#2d2027] placeholder:text-[#9c8b94] transition-all focus:outline-none ${
                      !currentPlan
                        ? "bg-[#f3f1ed] border-[#592941]/10 cursor-not-allowed opacity-60"
                        : emailInvalid
                          ? "bg-red-50/40 border-red-300 focus:bg-white focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
                          : "bg-[#f8f7f4] border-[#592941]/15 focus:bg-white focus:border-[#592941] focus:ring-4 focus:ring-[#592941]/[0.09]"
                    }`}
                  />
                  {email && currentPlan && (
                    <button
                      type="button"
                      onClick={() => setEmail("")}
                      aria-label={t("Clear email")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#eeece7] hover:bg-[#e2dfd8] text-[#592941] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X size={13} strokeWidth={2.5} />
                    </button>
                  )}
                </div>

                {emailInvalid && currentPlan && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {t("Please enter a valid email address")}
                  </p>
                )}
              </div>

              {/* Language selector */}
              <div className="p-4">
                <div className="mb-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#6d5c65]">
                    {t("DPR Language")}
                  </p>
                  <p className="text-xs text-[#8b7480] mt-0.5">
                    {t("Choose the language for the generated DPR")}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {DPR_LANGUAGES.map((language) => {
                    const isSelected = dprLanguage === language.code;
                    return (
                      <button
                        key={language.code}
                        type="button"
                        onClick={() => setDprLanguage(language.code)}
                        disabled={!currentPlan}
                        className={`group relative rounded-xl border p-3 text-left flex items-center justify-between gap-2 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#592941]/30 ${
                          !currentPlan
                            ? "bg-[#f3f1ed] border-[#592941]/10 cursor-not-allowed opacity-60"
                            : isSelected
                              ? "border-[#592941] bg-[#592941]/[0.06] shadow-[0_2px_8px_rgba(89,41,65,0.08)] cursor-pointer"
                              : "border-[#592941]/14 bg-[#f8f7f4]/60 hover:bg-white hover:border-[#592941]/35 cursor-pointer"
                        }`}
                      >
                        <div className="min-w-0">
                          <span
                            className={`block text-sm font-semibold leading-tight truncate ${
                              isSelected ? "text-[#592941]" : "text-[#2d2027]"
                            }`}
                          >
                            {language.label}
                          </span>
                          <span className="block text-xs text-[#786870] mt-0.5 truncate">
                            {language.native}
                          </span>
                        </div>

                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                            isSelected
                              ? "bg-[#592941] text-white shadow-[0_2px_6px_rgba(89,41,65,0.28)]"
                              : "border-[1.5px] border-[#592941]/25 bg-white"
                          }`}
                        >
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact "What to expect" strip */}
            <div className="rounded-2xl bg-[#eeece7]/80 border border-[#592941]/10 px-4 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#592941] mb-2">
                <Sparkles size={12} strokeWidth={2.2} />
                <span>{t("What to expect")}</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#54444d]">
                <li className="flex items-center gap-2">
                  <Mail size={13} className="text-[#592941]/75 flex-shrink-0" />
                  <span>{t("Document will be sent to your email")}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Clock size={13} className="text-[#592941]/75 flex-shrink-0" />
                  <span>{t("Processing may take 5 to 10 minutes")}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Inbox size={13} className="text-[#592941]/75 flex-shrink-0" />
                  <span>{t("Check spam folder if not received")}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Primary CTA Footer */}
          <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 flex-shrink-0">
            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full h-12 px-4 rounded-2xl font-semibold text-sm text-white bg-gradient-to-r from-[#592941] to-[#6e3451] hover:from-[#67314c] hover:to-[#7b3b5b] active:scale-[0.99] shadow-[0_8px_22px_rgba(89,41,65,0.28)] flex items-center justify-center gap-2 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#592941] cursor-pointer disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed disabled:active:scale-100"
            >
              <FileDown size={18} strokeWidth={2.1} />
              <span>{t("Get pre-DPR")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GenerateDprModal;
