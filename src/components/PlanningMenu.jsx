import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Briefcase,
  ChevronRight,
  Compass,
  Droplets,
  Sprout,
  TreePine,
  Trees,
  Waves,
  X,
} from "lucide-react";

const PLANNING_SECTIONS = [
  {
    id: "Groundwater",
    labelKey: "Groundwater",
    descKey: "planning_desc_gw",
    icon: Droplets,
    badgeClass:
      "bg-sky-500/12 text-sky-700 border-sky-500/20 group-hover:bg-[#592941] group-hover:text-white group-hover:border-[#592941]",
  },
  {
    id: "Surface Waterbodies",
    labelKey: "Surface Waterbodies",
    descKey: "planning_desc_swb",
    icon: Waves,
    badgeClass:
      "bg-cyan-500/12 text-cyan-700 border-cyan-500/20 group-hover:bg-[#592941] group-hover:text-white group-hover:border-[#592941]",
  },
  {
    id: "Agriculture",
    labelKey: "Agriculture",
    descKey: "planning_desc_agri",
    icon: Sprout,
    badgeClass:
      "bg-lime-600/12 text-lime-700 border-lime-600/20 group-hover:bg-[#592941] group-hover:text-white group-hover:border-[#592941]",
  },
  {
    id: "Livelihood",
    labelKey: "Livelihood",
    descKey: "planning_desc_livelihood",
    icon: Briefcase,
    badgeClass:
      "bg-amber-500/12 text-amber-700 border-amber-500/20 group-hover:bg-[#592941] group-hover:text-white group-hover:border-[#592941]",
  },
  {
    id: "Agrohorticulture",
    labelKey: "Agrohorticulture",
    descKey: "planning_desc_agro",
    icon: Trees,
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 border-emerald-500/20 group-hover:bg-[#592941] group-hover:text-white group-hover:border-[#592941]",
  },
  {
    id: "Forest Restoration",
    labelKey: "Forest Restoration",
    descKey: "planning_desc_forest_restoration",
    icon: TreePine,
    badgeClass:
      "bg-green-600/12 text-green-700 border-green-600/20 group-hover:bg-[#592941] group-hover:text-white group-hover:border-[#592941]",
  },
];

const PlanningMenu = ({
  open,
  currentPlan,
  onSelect,
  onSelectPlan,
  onClose,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <style>{`
        @keyframes planningBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes planningSheetIn {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      {/* Soft frosted backdrop */}
      <div
        className="fixed inset-0 z-20 bg-[#1c1318]/32 backdrop-blur-[2px] pointer-events-auto"
        style={{ animation: "planningBackdropIn 0.2s ease-out forwards" }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Centered frosted glass planning sheet floating above bottom bar */}
      <div className="fixed left-0 right-0 z-20 px-4 pointer-events-none bottom-[calc(7.25rem+env(safe-area-inset-bottom))]">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("Planning")}
          style={{
            animation:
              "planningSheetIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards",
          }}
          className="pointer-events-auto w-full max-w-lg mx-auto overflow-hidden rounded-3xl bg-[#f8f7f4]/86 backdrop-blur-2xl backdrop-saturate-150 border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_20px_50px_rgba(28,19,24,0.34)]"
        >
          {/* Frosted warm-sand header */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#D6D5C9]/85 via-[#CAC8BB]/80 to-[#D6D5C9]/85 px-4 py-3 border-b border-[#592941]/12 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#592941] text-[#D6D5C9] flex items-center justify-center flex-shrink-0 shadow-[0_4px_10px_rgba(89,41,65,0.25)]">
                <Compass size={16} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-bold text-[#2d2027] leading-tight truncate">
                  {t("Planning")}
                </h2>
                <p className="text-[11px] font-medium text-[#54444d] truncate">
                  {currentPlan?.plan || t("Choose a planning domain")}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close")}
              className="w-8 h-8 rounded-xl bg-white/55 hover:bg-white/85 active:scale-95 border border-[#592941]/12 text-[#592941] flex items-center justify-center flex-shrink-0 transition-all cursor-pointer"
            >
              <X size={15} strokeWidth={2.4} />
            </button>
          </div>

          {/* Plan-required inline prompt when no plan is selected */}
          {!currentPlan && (
            <div className="px-3.5 pt-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectPlan?.();
                }}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#592941]/[0.09] hover:bg-[#592941]/[0.14] border border-[#592941]/20 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <AlertCircle
                    size={15}
                    className="text-[#592941] flex-shrink-0"
                  />
                  <span className="text-xs font-semibold text-[#592941] truncate">
                    {t("Please, select a plan first!")}
                  </span>
                </span>
                <span className="flex-shrink-0 inline-flex items-center gap-0.5 text-[11px] font-bold text-white bg-[#592941] px-2.5 py-1 rounded-full">
                  {t("Select Plan")}
                  <ChevronRight size={12} strokeWidth={2.5} />
                </span>
              </button>
            </div>
          )}

          {/* 2-Column Domain Grid */}
          <div className="p-3.5 grid grid-cols-2 gap-2.5">
            {PLANNING_SECTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`group text-left rounded-2xl bg-white/85 hover:bg-white active:scale-[0.98] border border-[#592941]/12 hover:border-[#592941]/35 shadow-[0_2px_8px_rgba(45,32,39,0.05)] hover:shadow-[0_8px_20px_rgba(89,41,65,0.12)] transition-all duration-150 cursor-pointer ${
                  item.wide
                    ? "col-span-2 px-3.5 py-3 flex items-center gap-3"
                    : "p-3 flex flex-col gap-2.5"
                }`}
              >
                <div
                  className={
                    item.wide
                      ? "flex-shrink-0"
                      : "flex items-center justify-between w-full"
                  }
                >
                  <span
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all duration-200 ${item.badgeClass}`}
                  >
                    <item.icon size={18} strokeWidth={2.1} />
                  </span>
                  {!item.wide && (
                    <ChevronRight
                      size={15}
                      className="text-[#9c8b94] group-hover:text-[#592941] group-hover:translate-x-0.5 transition-all"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#2d2027] group-hover:text-[#592941] leading-snug line-clamp-2 transition-colors">
                    {t(item.labelKey)}
                  </p>
                  <p className="text-[11px] text-[#786870] leading-snug mt-0.5 line-clamp-2">
                    {t(item.descKey)}
                  </p>
                </div>

                {item.wide && (
                  <ChevronRight
                    size={16}
                    className="text-[#9c8b94] group-hover:text-[#592941] group-hover:translate-x-0.5 transition-all flex-shrink-0"
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default PlanningMenu;
