import { useEffect } from "react";
import {
    X,
    Globe,
    FileText,
    UploadCloud,
    ChevronRight,
    User,
    Building2,
    FolderOpen,
    Shield,
    PlayCircle,
    RefreshCw,
    ExternalLink,
    Compass,
} from "lucide-react";
import useMainStore from "../store/MainStore.jsx";
import { useTranslation } from "react-i18next";
import authService from "../services/authService.js";

const getInitials = (name) => {
    if (!name || typeof name !== "string") return "";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const MenuRow = ({ item }) => (
    <button
        type="button"
        onClick={item.onClick}
        className="group w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-[#f8f7f4] active:bg-[#eeece7]/80 transition-colors duration-150 cursor-pointer"
    >
        <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#eeece7] text-[#592941] group-hover:bg-[#592941] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-all duration-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
                <item.icon size={17} strokeWidth={2.1} />
            </span>
            <span className="text-[14px] font-semibold text-[#2d2027] group-hover:text-[#592941] truncate transition-colors">
                {item.label}
            </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
            {item.badge && (
                <span className="text-[10px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded-full bg-[#592941]/[0.09] text-[#592941] border border-[#592941]/12">
                    {item.badge}
                </span>
            )}
            {item.external ? (
                <ExternalLink
                    size={15}
                    className="text-[#8b7480] group-hover:text-[#592941] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all duration-150"
                />
            ) : (
                <ChevronRight
                    size={16}
                    className="text-[#8b7480] group-hover:text-[#592941] group-hover:translate-x-0.5 transition-all duration-150"
                />
            )}
        </div>
    </button>
);

const HamburgerMenu = ({ open, onClose }) => {
    const { t, i18n } = useTranslation();
    const setMenuOption = useMainStore((state) => state.setMenuOption);
    const setIsInfoOpen = useMainStore((state) => state.setIsInfoOpen);
    const setIsSyncModalOpen = useMainStore(
        (state) => state.setIsSyncModalOpen,
    );

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, onClose]);

    // MARK: auth data in the hamburger menu
    const userData = authService.getUserData();
    const userName = authService.getUserName();
    const organization = authService.getOrganization();
    const initials = getInitials(userName);

    const project = (() => {
        if (
            !userData?.project_details ||
            userData.project_details.length === 0
        ) {
            return t("No Project");
        }
        if (userData.project_details.length === 1) {
            return (
                userData.project_details[0].project_name ||
                userData.project_details[0].title ||
                t("No Project")
            );
        }
        return `${userData.project_details.length} ${t("Projects")}`;
    })();

    const role = (() => {
        if (userData?.groups?.length > 0) {
            return userData.groups
                .map((group) => group.name || group)
                .join(", ");
        } else if (userData?.is_superadmin) {
            return "Superadmin";
        } else {
            return "No Role";
        }
    })();

    const currentLangBadge = i18n.language?.startsWith("hi") ? "हिन्दी" : "EN";

    const toolItems = [
        {
            key: "dpr",
            label: t("Generate pre-DPR"),
            icon: FileText,
            onClick: () => {
                setMenuOption("download dpr");
                onClose();
                setIsInfoOpen(true);
            },
        },
        {
            key: "kml",
            label: t("Upload KML"),
            icon: UploadCloud,
            onClick: () => {
                setMenuOption("upload kml");
                onClose();
                setIsInfoOpen(true);
            },
        },
        {
            key: "sync",
            label: t("Sync Data"),
            icon: RefreshCw,
            onClick: () => {
                setIsSyncModalOpen(true);
                onClose();
            },
        },
    ];

    const supportItems = [
        {
            key: "language",
            label: t("Choose Language"),
            icon: Globe,
            badge: currentLangBadge,
            onClick: () => {
                setMenuOption("language");
                onClose();
                setIsInfoOpen(true);
            },
        },
        {
            key: "tutorial",
            label: t("Tutorial"),
            icon: PlayCircle,
            external: true,
            onClick: () => {
                window.open(
                    "https://www.youtube.com/watch?v=ln7wpoW7Eg4&list=PLZ0pcz8ccRmIU8wHzHv-CbDOs4JOqgNHC",
                    "_blank",
                );
                onClose();
            },
        },
    ];

    return (
        <>
            {/* Backdrop */}
            <div
                className={`fixed inset-0 bg-[#1c1318]/45 backdrop-blur-sm z-40 transition-opacity duration-300 ${
                    open
                        ? "opacity-100 pointer-events-auto"
                        : "opacity-0 pointer-events-none"
                }`}
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Sidebar panel */}
            <aside
                aria-label={t("Menu")}
                className={`fixed left-0 top-0 h-full w-[min(20.5rem,86vw)] z-50 flex flex-col overflow-hidden rounded-r-3xl bg-[#f8f7f4]/96 backdrop-blur-2xl border-r border-[#592941]/15 shadow-[18px_0_48px_rgba(45,32,39,0.24)] transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    open ? "translate-x-0" : "-translate-x-full"
                }`}
            >
                {/* Header — signature sand palette with subtle topographic detail */}
                <div className="relative overflow-hidden bg-gradient-to-br from-[#D6D5C9] via-[#CAC8BB] to-[#bebba9] px-5 pt-[calc(1.35rem+env(safe-area-inset-top))] pb-5 border-b border-[#592941]/12">
                    {/* Decorative contour arcs */}
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 220 120"
                        className="pointer-events-none absolute -right-6 -top-6 w-48 h-28 text-[#592941] opacity-[0.09]"
                        fill="none"
                    >
                        <circle cx="155" cy="30" r="32" stroke="currentColor" strokeWidth="1.5" />
                        <circle cx="155" cy="30" r="54" stroke="currentColor" strokeWidth="1.2" />
                        <circle cx="155" cy="30" r="76" stroke="currentColor" strokeWidth="1" />
                        <circle cx="155" cy="30" r="98" stroke="currentColor" strokeWidth="0.8" />
                    </svg>

                    <div className="relative flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#592941] text-[#D6D5C9] flex items-center justify-center flex-shrink-0 shadow-[0_6px_16px_rgba(89,41,65,0.28)]">
                                <Compass size={20} strokeWidth={2.1} />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-[17px] font-bold tracking-tight text-[#2d2027] truncate leading-tight">
                                    Commons Connect
                                </h2>
                                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#592941]/75 mt-0.5">
                                    CORE Stack
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t("Close")}
                            className="w-9 h-9 rounded-xl bg-white/45 hover:bg-white/75 active:scale-95 border border-[#592941]/12 text-[#592941] flex items-center justify-center flex-shrink-0 transition-all cursor-pointer shadow-[0_2px_6px_rgba(45,32,39,0.06)]"
                        >
                            <X size={18} strokeWidth={2.3} />
                        </button>
                    </div>
                </div>

                {/* Scrollable content */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* User Context Card */}
                    <div className="bg-white rounded-2xl border border-[#592941]/12 shadow-[0_2px_10px_rgba(45,32,39,0.05)] overflow-hidden">
                        <div className="px-4 py-3.5 flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#592941] to-[#743956] text-white font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-[0_4px_12px_rgba(89,41,65,0.25)]">
                                {initials || <User size={18} strokeWidth={2.2} />}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-[15px] font-bold text-[#2d2027] truncate leading-snug">
                                    {userName || "—"}
                                </p>
                                <span className="mt-1 inline-flex items-center gap-1 max-w-full text-[10px] font-bold uppercase tracking-[0.06em] text-[#592941] bg-[#592941]/[0.09] px-2 py-0.5 rounded-full">
                                    <Shield size={10} className="flex-shrink-0" />
                                    <span className="truncate">{role}</span>
                                </span>
                            </div>
                        </div>

                        <div className="px-4 py-3 bg-[#f8f7f4]/80 border-t border-[#592941]/[0.08] grid grid-cols-2 gap-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.09em] text-[#8b7480] mb-0.5">
                                    <Building2
                                        size={11}
                                        className="flex-shrink-0 text-[#592941]/70"
                                    />
                                    <span className="truncate">
                                        {t("Organization")}
                                    </span>
                                </div>
                                <p className="text-xs font-semibold text-[#2d2027] truncate">
                                    {organization || "—"}
                                </p>
                            </div>

                            <div className="min-w-0 border-l border-[#592941]/10 pl-3">
                                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.09em] text-[#8b7480] mb-0.5">
                                    <FolderOpen
                                        size={11}
                                        className="flex-shrink-0 text-[#592941]/70"
                                    />
                                    <span className="truncate">
                                        {t("Project")}
                                    </span>
                                </div>
                                <p className="text-xs font-semibold text-[#2d2027] truncate">
                                    {project || "—"}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Grouped Menu Actions — Tools */}
                    <div className="bg-white rounded-2xl border border-[#592941]/10 shadow-[0_1px_4px_rgba(45,32,39,0.04)] overflow-hidden divide-y divide-[#592941]/[0.07]">
                        {toolItems.map((item) => (
                            <MenuRow key={item.key} item={item} />
                        ))}
                    </div>

                    {/* Grouped Menu Actions — Language & Help */}
                    <div className="bg-white rounded-2xl border border-[#592941]/10 shadow-[0_1px_4px_rgba(45,32,39,0.04)] overflow-hidden divide-y divide-[#592941]/[0.07]">
                        {supportItems.map((item) => (
                            <MenuRow key={item.key} item={item} />
                        ))}
                    </div>
                </div>
            </aside>
        </>
    );
};

export default HamburgerMenu;
