import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useMainStore from "../store/MainStore.jsx";
import MapControls from "../components/MapControls.jsx";
import StepBar from "../components/ui/StepBar.jsx";

const ForestRestoration = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const MainStore = useMainStore((state) => state);

    useEffect(() => {
        MainStore.setMarkerPlaced(false);
        MainStore.setForestRestorationLayerToggle(null);

        return () => {
            MainStore.setForestRestorationLayerToggle(null);
        };
    }, []);

    useEffect(() => {
        if (MainStore.isMarkerPlaced && MainStore.forestRestorationLayerToggle === null) {
            MainStore.setForestRestorationLayerToggle("CLART");
        }
    }, [MainStore.isMarkerPlaced]);

    const activeLayer = MainStore.forestRestorationLayerToggle || "CLART";

    const handleLayerChange = (layer) => {
        MainStore.setForestRestorationLayerToggle(layer);
    };

    const handleBack = () => {
        MainStore.setForestRestorationLayerToggle(null);
        MainStore.setMarkerPlaced(false);
        navigate("/maps");
    };

    return (
        <>
            {/* Title Bubble */}
            <div className="absolute top-4 left-0 w-full px-4 z-10 pointer-events-none">
                <div className="relative w-full max-w-lg mx-auto flex items-center">
                    <div className="flex-1 px-6 py-3 text-center rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-white font-extrabold text-md shadow-md">
                        {t("Forest Restoration")}
                    </div>
                </div>
            </div>

            <MapControls>
                {MainStore.isMarkerPlaced && (
                    <div
                        className="inline-flex self-start items-center rounded-l-xl rounded-r-full p-0.5 shadow-sm pointer-events-auto"
                        style={{ backgroundColor: "#D6D5C9" }}
                        role="tablist"
                        aria-label={t("Forest Restoration")}
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeLayer === "CLART"}
                            onClick={() => handleLayerChange("CLART")}
                            className={`px-3.5 py-1.5 text-sm font-medium rounded-l-[10px] rounded-r-lg transition-all duration-200 cursor-pointer whitespace-nowrap ${
                                activeLayer === "CLART"
                                    ? "bg-white shadow-sm"
                                    : "bg-transparent"
                            }`}
                            style={{ color: "#592941" }}
                        >
                            CLART
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeLayer === "CanopyPotential"}
                            onClick={() => handleLayerChange("CanopyPotential")}
                            className={`px-3.5 py-1.5 text-sm font-medium rounded-l-lg rounded-r-full transition-all duration-200 cursor-pointer whitespace-nowrap ${
                                activeLayer === "CanopyPotential"
                                    ? "bg-white shadow-sm"
                                    : "bg-transparent"
                            }`}
                            style={{ color: "#592941" }}
                        >
                            {t("Canopy Potential")}
                        </button>
                    </div>
                )}
            </MapControls>

            {/* Bottom Controls */}
            <StepBar
                main={{ label: t("Back"), onClick: handleBack }}
            />
        </>
    );
};

export default ForestRestoration;
