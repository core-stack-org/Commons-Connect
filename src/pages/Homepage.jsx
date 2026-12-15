import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import useMainStore from "../store/MainStore.jsx";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import HamburgerMenu from "../components/HamburgerMenu.jsx";
import SyncDataModal from "../components/SyncDataModal.jsx";
import PlanSheet from "../components/PlanSheet.jsx";
import { useTranslation } from "react-i18next";
import authService from "../services/authService.js";
import NorthIndicator from "../components/NorthIndicator.jsx";
import  {NREGA_MAPPINGS} from "../store/NregaMapping.jsx";
import MapControls from "../components/MapControls.jsx";
import PillButton from "../components/ui/PillButton.jsx";
import PlanningMenu from "../components/PlanningMenu.jsx";
import { ChevronUp } from "lucide-react";


const Homepage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const { t, i18n } = useTranslation();
  const MainStore = useMainStore((state) => state);
  const [isPlanSheetOpen, setIsPlanSheetOpen] = useState(false);
  const [isPlanningOpen, setIsPlanningOpen] = useState(false);
  const [isSideMenuOpen, setIsSideMenuOpen] = useState(false);
  const planRef = useRef(null);

  // TODO: dry run block names
  useEffect(() => {
    const initializeApp = async () => {
      await MainStore.initializeAuth();

      if (MainStore.blockName === null) {
        const transformName = (name) => {
          if (!name) return name;
          return (
            name
              .replace(/[()]/g, "")
              // .replace(/-+/g, "_")
              .replace(/\s+/g, "_")
              .replace(/_+/g, "_")
              .replace(/^_|_$/g, "")
              .toLowerCase()
          );
        };

        MainStore.setDistrictName(transformName(searchParams.get("dist_name")));
        MainStore.setBlockName(transformName(searchParams.get("block_name")));
        MainStore.setBlockId?.(searchParams.get("block_id"));

        const language = searchParams.get("language");
        if (language && ["en", "hi"].includes(language)) {
          i18n.changeLanguage(language);
        }
      }

      MainStore.setIsResourceOpen(false);
      MainStore.setCurrentScreen("HomeScreen");
      MainStore.setCurrentStep(0);
    };

    initializeApp();
  }, []);

  useEffect(() => {
    const fetchPlansIfReady = async () => {
      if (MainStore.isAuthenticated && authService.isAuthenticated()) {
        const userData = authService.getUserData();
        if (userData?.project_details?.length > 0) {
          await MainStore.fetchPlans(userData.project_details[0].project_id);
        }
      }
    };

    fetchPlansIfReady();
  }, [MainStore.isAuthenticated]);

  const handleSelect = (section) => {
    if (!MainStore.currentPlan) {
      toast.error(t("select_plan"));
      return;
    }
    setIsPlanningOpen(false);
    MainStore.setCurrentCategory(
      section === "Surface Waterbodies"
        ? "SurfaceWaterbodies"
        : section === "Forest Restoration"
          ? "ForestRestoration"
          : section
    );
    if (section === "Groundwater") {
      MainStore.setCurrentScreen("Groundwater");
      navigate("/groundwater");
    } else if (section === "Surface Waterbodies") {
      MainStore.setCurrentScreen("SurfaceWater");
      navigate("/surfaceWater");
    } else if (section === "Agriculture") {
      MainStore.setCurrentScreen("Agriculture");
      navigate("/agriculture");
    } else if (section === "Livelihood") {
      MainStore.setCurrentScreen("Livelihood");
      navigate("/livelihood");
    } else if (section === "Agrohorticulture") {
      MainStore.setCurrentScreen("Agrohorticulture");
      navigate("/agrohorticulture");
    } else if (section === "Forest Restoration") {
      MainStore.setCurrentScreen("ForestRestoration");
      navigate("/forest-restoration");
    }
  };

  return (
    <div>
      <HamburgerMenu
        open={isSideMenuOpen}
        onClose={() => setIsSideMenuOpen(false)}
      />
      <SyncDataModal />
      {/* 1. Header — hamburger + full-width title + compass */}
      <div className="absolute top-4 left-0 w-full px-4 z-10 pointer-events-none">
        <div className="relative w-full max-w-lg mx-auto flex items-center gap-3">
          {/* Hamburger — frosted glass style */}
          <button
            type="button"
            className="group pointer-events-auto flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-white/18 hover:bg-white/28 backdrop-blur-md border border-white/35 hover:border-white/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(0,0,0,0.22)] active:scale-95 transition-all duration-200 cursor-pointer"
            onClick={() => setIsSideMenuOpen(true)}
            aria-label={t("Menu")}
            aria-expanded={isSideMenuOpen}
          >
            <span className="flex flex-col items-start justify-center gap-[4px] w-[18px]">
              <span
                className={`block h-[2px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-all duration-200 ${
                  isSideMenuOpen ? "w-[18px] translate-y-[6px] rotate-45" : "w-[18px]"
                }`}
              />
              <span
                className={`block h-[2px] rounded-full bg-white/90 shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-all duration-200 ${
                  isSideMenuOpen
                    ? "w-0 opacity-0"
                    : "w-[12px] group-hover:w-[18px]"
                }`}
              />
              <span
                className={`block h-[2px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-all duration-200 ${
                  isSideMenuOpen
                    ? "w-[18px] -translate-y-[6px] -rotate-45"
                    : "w-[15px] group-hover:w-[18px]"
                }`}
              />
            </span>
          </button>

          {/* Title bubble — full width */}
          <div
            className="flex-1 px-5 py-2 text-center rounded-full
                         bg-white/10 backdrop-blur-sm border border-white/20
                         text-white font-extrabold text-md shadow-md truncate"
          >
            {MainStore.blockName
              ? MainStore.blockName
                  .split("_")
                  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                  .join(" ")
              : "Homepage"}
          </div>

          {/* North indicator */}
          <div className="pointer-events-auto flex-shrink-0">
            <NorthIndicator />
          </div>
        </div>
      </div>

      {/* 2. Top-left controls — GPS / info column, plan selector, NREGA */}
      <MapControls onPlanClick={() => setIsPlanSheetOpen(true)} />

      {/* 3. Planning frosted sheet */}
      <PlanningMenu
        open={isPlanningOpen}
        currentPlan={MainStore.currentPlan}
        onSelect={handleSelect}
        onSelectPlan={() => setIsPlanSheetOpen(true)}
        onClose={() => setIsPlanningOpen(false)}
      />

      {/* 4. Bottom buttons */}
      <div className="absolute left-0 w-full px-4 z-10 pointer-events-auto bottom-[calc(3.25rem+env(safe-area-inset-bottom))]">
        <div className="flex gap-4 w-full max-w-lg mx-auto">
          {/* ─── RESOURCE MAPPING ───────────────────────────────────────────── */}
          <div className="relative flex-1 min-w-0">
            <PillButton
              shape="xl"
              className="w-full"
              onClick={() => {
                if (MainStore.currentPlan) {
                  MainStore.setCurrentScreen("Resource_mapping");
                  navigate("/resourcemapping");
                } else {
                  toast.error(t("select_plan"));
                }
              }}
            >
              <span className="truncate">{t("Resource Mapping")}</span>
            </PillButton>
          </div>

          {/* ─── PLANNING + MENU ────────────────────────────────────────────── */}
          <div className="relative flex-1 min-w-0">
            <PillButton
              shape="xl"
              className="w-full gap-1.5"
              aria-expanded={isPlanningOpen}
              onClick={() => setIsPlanningOpen((o) => !o)}
            >
              <span className="truncate">{t("Planning")}</span>
              <ChevronUp
                size={16}
                strokeWidth={2.5}
                className={`flex-shrink-0 transition-transform duration-200 ${
                  isPlanningOpen ? "rotate-180" : ""
                }`}
              />
            </PillButton>
          </div>
        </div>
      </div>

      {/* Plan Selection Sheet */}
      <PlanSheet
        isOpen={isPlanSheetOpen}
        onClose={() => setIsPlanSheetOpen(false)}
      />
    </div>
  );
};

export default Homepage;
