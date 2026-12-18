"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter, usePathname } from "next/navigation";
import { toast, Toaster } from "sonner";
import { format, parseISO } from "date-fns";
import Link from "next/link";
import { ViewModal } from "./ViewModal";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { normalizeResume } from "@/utils/resumeNormalizer";
import { validateResumeStructure } from "@/utils/resumeValidator";
import AiSetupTab from "./setup/AiSetupTab";
import {
    Mail,
    Upload,
    Phone,
    Calendar,
    Award,
    TrendingUp,
    Filter,
    Users,
    AlertTriangle,
    CheckCircle,
    Clock,
    Briefcase,
    Target,
    Activity,
    BarChart3,
    Home,
    PlayCircle,
    Search,
    ExternalLink,
    MessageSquare,
    Video,
    Check,
    ChevronRight,
    ChevronLeft,
    ChevronUp,
    ChevronDown,
    LogOut,
    Settings,
    LayoutDashboard,
    Puzzle,
    Sparkles,
    Plus,

    ClipboardCheck,
    CalendarCheck,
    EyeIcon,
    EditIcon,
    KeyRound,
    Eye,
    Code2,
    FileText,
    MousePointerClick,
    Send,
    Zap,
    ClipboardList,
    Copy,
    FileJson,
    Loader2,
    Edit3,
    Download,
    X,
    Trash2,
    ArrowRight,
    Laptop,
} from "lucide-react";
import { Button } from "@/components/admin_ui/button";
import { Input } from "@/components/admin_ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from "@/components/admin_ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/admin_ui/dropdown-menu";
import { apiFetch, API_BASE_URL, setupApi } from "@/lib/api";
import { TimePicker } from "@/components/admin_ui/TimePicker";
import { useAuth } from "@/utils/AuthContext";
import CandidateGrid from "./CandidateGrid";
import { CandidateSetupWizard } from "./CandidateSetupWizard";
import { CandidateLlmKeysPanel } from "./CandidateLlmKeysPanel";
import { DeviceCheckWizard } from "./aiprep/DeviceCheckWizard";
import AIPrepDashboard from './aiprep/AIPrepDashboard';
import { aiPrepApi } from "@/lib/aiprep-api";
import CandidateOnboarding from "./CandidateOnboarding";
import type { ColDef, ValueFormatterParams } from "ag-grid-community";

interface DashboardData {
    basic_info: {
        id: number;
        full_name: string;
        email: string;
        phone: string;
        status: string;
        enrolled_date: string;
        batch_name: string;
        login_count: number;
        fee_paid: number;
    };
    journey: {
        enrolled: { completed: boolean; date: string; days_since: number };
        preparation: { completed: boolean; active: boolean; start_date: string; duration_days: number };
        marketing: { completed: boolean; active: boolean; start_date: string; duration_days: number };
        placement: { completed: boolean; active: boolean; company: string; position: string; date?: string };
    };
    phase_metrics: {
        enrolled: { date: string; batch_name: string; status: string };
        preparation?: { status: string; rating: string; communication: string; duration_days: number };
        marketing?: { total_interviews: number; positive_interviews: number; success_rate: number; duration_days: number };
        placement?: { company: string; position: string; base_salary: number; placement_date?: string };
    };
    team_info: {
        preparation: { instructors: Array<{ name: string; email: string; role: string }> };
        marketing: { manager?: { name: string; email: string } };
    };
    interview_stats: {
        total: number;
        positive: number;
        pending: number;
        negative: number;
        success_rate: number;
    };
    interviews: Array<{
        id: number;
        company: string;
        interview_date: string;
        type_of_interview: string;
        feedback: string;
        source_job_id?: string;
    }>;
    alerts: Array<{ type: string; phase: string; message: string }>;
    candidate_stats?: {
        total_days_in_system: number;
        days_in_preparation: number;
        days_in_marketing: number;
        days_since_placement: number;
        total_interviews: number;
        interview_success_rate: number;
        job_listings_clicked: number;
        outreach_counter: number;
        daily_outreach_count?: number;
        weekly_outreach_count?: number;
        complete_outreach_count?: number;
        easy_apply_counter: number;
        classes_joined?: number;
        sessions_joined?: number;
        mocks_joined?: number;
    };

}

interface UserProfile {
    uname: string;
    full_name: string;
    phone: string;
    login_count: number;
    last_login?: string;
    candidate_id?: number;
}

interface Session {
    sessionid: number;
    title: string;
    sessiondate: string;
    link?: string;
    videoid?: string;
    type: string;
    subject: string;
    joined_candidate_ids?: number[];
}

interface ApiError {
    message?: string;
    detail?: string;
    body?: {
        detail?: string;
        message?: string;
    };
    status?: number;
}

type TabType = 'overview' | 'my-sessions' | 'my-interviews' | 'job-board' | 'wbl-smartprep' | 'ai-prep' | 'aiprep' | 'my-llm-key' | 'my-applications' | 'my-llm-setup' | 'my-resume' | 'career-hub';

const normalizeTab = (tab?: string): TabType => {
    if (!tab) return 'overview';
    if (tab.startsWith('ai-prep') || tab.startsWith('aiprep') || tab.startsWith('wbl-smartprep')) return 'ai-prep';
    if (tab.startsWith('career-hub/')) return tab.replace('career-hub/', '') as TabType;
    if (tab.startsWith('career-hub')) return 'career-hub';
    return tab as TabType;
};

const WIZARD_SLUGS = ['assesment-type', 'assessment-type', 'device-check', 'devicecheck', 'consent', 'practice', 'practice-start', 'configuration'];

const extractErrorMessage = (err: ApiError, defaultMessage: string): string => {
    return err.body?.detail || err.body?.message || err.detail || err.message || defaultMessage;
};


const FilterHeaderComponent = ({
    selectedItems,
    setSelectedItems,
    options,
    label,
    color = "blue",
    displayName,
    renderOption = (option: any) => option,
    getOptionValue = (option: any) => option,
    getOptionKey = (option: any) => option,
}: {
    selectedItems: any[];
    setSelectedItems: React.Dispatch<React.SetStateAction<any[]>>;
    options: any[];
    label: string;
    color?: string;
    displayName?: string;
    renderOption?: (option: any) => React.ReactNode;
    getOptionValue?: (option: any) => any;
    getOptionKey?: (option: any) => any;
}) => {
    const handleItemChange = (item: any) => {
        const value = getOptionValue(item);
        setSelectedItems((prev: any[]) => {
            const isSelected = prev.some((i) => getOptionValue(i) === value);
            return isSelected
                ? prev.filter((i) => getOptionValue(i) !== value)
                : [...prev, item];
        });
        setFilterVisible(false);
    };

    const filterButtonRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
    const [filterVisible, setFilterVisible] = useState(false);

    const toggleFilter = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (filterButtonRef.current) {
            const rect = filterButtonRef.current.getBoundingClientRect();
            setDropdownPos({
                top: rect.bottom + window.scrollY,
                left: Math.max(0, rect.left + window.scrollX - 100),
            });
        }
        setFilterVisible((v) => !v);
    };

    const colorMap: Record<string, string> = {
        blue: "bg-blue-500",
        green: "bg-green-500",
        purple: "bg-purple-500",
        red: "bg-red-500",
        orange: "bg-orange-500",
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                filterButtonRef.current &&
                !filterButtonRef.current.contains(event.target as Node) &&
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setFilterVisible(false);
            }
        };
        const handleScroll = (e: Event) => {
            const target = e.target as HTMLElement;
            if (dropdownRef.current && !dropdownRef.current.contains(target)) {
                setFilterVisible(false);
            }
        };
        if (filterVisible) {
            document.addEventListener("mousedown", handleClickOutside);
            window.addEventListener("scroll", handleScroll, { capture: true, passive: true });
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            window.removeEventListener("scroll", handleScroll, true);
        };
    }, [filterVisible]);

    return (
        <div className="ag-cell-label-container" role="presentation">
            <div className="ag-header-cell-label" role="presentation">
                <span className="ag-header-cell-text">{displayName || label}</span>
                <div
                    ref={filterButtonRef}
                    className="ag-header-icon ag-header-label-icon"
                    onClick={toggleFilter}
                    style={{
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        marginLeft: "4px",
                    }}
                >
                    {selectedItems.length > 0 && (
                        <span
                            className={`${colorMap[color]} min-w-[20px] rounded-full px-2 py-0.5 text-center text-[10px] text-white`}
                            style={{ marginRight: "4px" }}
                        >
                            {selectedItems.length}
                        </span>
                    )}
                    <Filter className="h-3.5 w-3.5" style={{ color: selectedItems.length > 0 ? "#3b82f6" : "#9ca3af" }} />
                </div>
            </div>

            {filterVisible &&
                createPortal(
                    <div
                        ref={dropdownRef}
                        className="filter-dropdown pointer-events-auto fixed flex w-40 flex-col rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900"
                        style={{
                            top: dropdownPos.top + 8,
                            left: dropdownPos.left,
                            zIndex: 9999,
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="max-h-[300px] overflow-y-auto p-1.5">
                            {options.map((option) => {
                                const value = getOptionValue(option);
                                const isSelected = selectedItems.some((i) => getOptionValue(i) === value);
                                return (
                                    <div
                                        key={value}
                                        onClick={() => handleItemChange(option)}
                                        className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition-all ${isSelected
                                            ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                                            : "text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800"
                                            }`}
                                    >
                                        <span>{renderOption(option)}</span>
                                        {isSelected && <Check className="h-4 w-4" />}
                                    </div>
                                );
                            })}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
};

const StatusRenderer = ({ value }: { value?: string }) => {
    const status = value?.toLowerCase() || "";
    const variantMap: Record<string, string> = {
        open: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-200 dark:border-green-800",
        closed: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200 dark:border-red-800",
        on_hold: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800",
        duplicate: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700",
        invalid: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300 border-orange-200 dark:border-orange-800",
        default: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    };
    const formatted = (value || "")
        .toString()
        .replace(/_/g, " ")
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ");

    return (
        <div className="flex items-center h-full">
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize border ${variantMap[status] || variantMap.default}`}>
                {formatted || "N/A"}
            </span>
        </div>
    );
};

interface CandidateDashboardProps {
    defaultTab?: string;
    basePath?: string;
}

export default function CandidateDashboard({ defaultTab = 'overview', basePath = '/user_dashboard' }: CandidateDashboardProps) {
    const router = useRouter();
    const pathname = usePathname();
    const { userRole } = useAuth() as { userRole: string };
    const isGuest = userRole === "guest";

    const getLocalTodayString = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const todayStr = getLocalTodayString();

    const getAiPrepApiUrl = () => {
        return (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
    };
    const AIPREP_API = getAiPrepApiUrl();

    const isInitialAiPrep = Boolean(
        (typeof defaultTab === 'string' && (defaultTab.startsWith('ai-prep') || defaultTab.startsWith('aiprep') || defaultTab === 'wbl-smartprep')) ||
        (typeof window !== 'undefined' && (window.location.pathname.toLowerCase().includes('/ai-prep') || window.location.pathname.toLowerCase().includes('/aiprep') || window.location.pathname.toLowerCase().includes('/wbl-smartprep')))
    );
    const [loading, setLoading] = useState(!isInitialAiPrep);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<DashboardData | null>(null);
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [candidateId, setCandidateId] = useState<number | null>(null);
    const [showOnboarding, setShowOnboarding] = useState(false);
    const [hasMissingFields, setHasMissingFields] = useState(true);
    const [agreementStatus, setAgreementStatus] = useState<string | null>(null);
    const [onboardingDocSubmittedAt, setOnboardingDocSubmittedAt] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<TabType>(() => normalizeTab(defaultTab));
    const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab);
    if (defaultTab !== prevDefaultTab) {
        setPrevDefaultTab(defaultTab);
        setActiveTab(normalizeTab(defaultTab));
    }
    const [setupWizardOpen, setSetupWizardOpen] = useState(false);
    // Local click count — optimistically updated on every job board click
    const [jobBoardClickCount, setJobBoardClickCount] = useState(0);
    const [todayClickSummary, setTodayClickSummary] = useState<{
        job_board_clicks: number;
        target_clicks: number;
        remaining_clicks: number;
        status: string;
        status_label: string;
        message: string;
    } | null>(null);
    const [isJobClicksModalOpen, setIsJobClicksModalOpen] = useState(false);
    const [jobClickDetails, setJobClickDetails] = useState<Array<{
        id: number;
        job_title: string;
        company_name: string;
        click_count: number;
        last_clicked_at: string;
    }>>([]);
    const [loadingJobClickDetails, setLoadingJobClickDetails] = useState(false);
    const [jobClickDetailsError, setJobClickDetailsError] = useState<string | null>(null);
    const [hasDismissedJobBoardWarning, setHasDismissedJobBoardWarning] = useState(false);

    const [totalJobBoardClickCount, setTotalJobBoardClickCount] = useState<number>(0);

    const loadTodayClickSummary = useCallback(async () => {
        try {
            const token = localStorage.getItem("access_token") || localStorage.getItem("token");
            const response: any = await apiFetch("candidates/job-clicks/today", {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (response && typeof response === "object") {
                setTodayClickSummary(response);
                if (typeof response.job_board_clicks === "number") {
                    setJobBoardClickCount(response.job_board_clicks);
                }
            }
        } catch (err) {
            // Silently handled
        }
    }, []);

    const loadTotalClickSummary = useCallback(async () => {
        try {
            const token = localStorage.getItem("access_token") || localStorage.getItem("token");
            const response: any = await apiFetch("candidates/job-clicks/total", {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (response && typeof response === "object") {
                const total = typeof response.total_job_board_clicks === "number"
                    ? response.total_job_board_clicks
                    : (typeof response.job_board_clicks === "number" ? response.job_board_clicks : 0);
                setTotalJobBoardClickCount(total);
            }
        } catch (err) {
            // Silently handled
        }
    }, []);

    const handleJobClick = useCallback((rawJobId: any, url: string) => {
        let jobListingId = Number(rawJobId);
        if (!jobListingId || isNaN(jobListingId) || jobListingId <= 0) {
            if (typeof rawJobId === 'string') {
                let hash = 0;
                for (let i = 0; i < rawJobId.length; i++) {
                    hash = ((hash << 5) - hash) + rawJobId.charCodeAt(i);
                    hash |= 0;
                }
                jobListingId = Math.abs(hash) || 1;
            } else {
                jobListingId = 1;
            }
        }

        // 1. Open the job link synchronously to bypass browser popup blockers
        if (url) {
            window.open(url, '_blank');
        }

        // 2. Perform click tracking POST request immediately to backend
        void (async () => {
            try {
                await apiFetch("candidates/track-clicks-batch", {
                    method: "POST",
                    body: { clicks: [{ job_listing_id: jobListingId, count: 1 }] },
                });

                if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
                    navigator.serviceWorker.controller.postMessage({ type: 'FLUSH' });
                }

                // 3. Immediately refresh today's and total click summaries so Overview, Job Board, and My Applications update
                await loadTodayClickSummary();
                await loadTotalClickSummary();
            } catch (e) {
                // Tracking failure handled gracefully
            }
        })();
    }, [loadTodayClickSummary, loadTotalClickSummary]);

    // ----------------------------

    const warningStorageKey = useMemo(() => {
        const userIdentifier = candidateId || userProfile?.candidate_id || userProfile?.uname;
        if (!userIdentifier) return null;
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        const todayStr = `${year}-${month}-${day}`;
        return `job_board_click_warning_${userIdentifier}_${todayStr}`;
    }, [candidateId, userProfile?.candidate_id, userProfile?.uname]);

    useEffect(() => {
        if (typeof window !== "undefined" && warningStorageKey) {
            const isDismissed = localStorage.getItem(warningStorageKey) === "true";
            setHasDismissedJobBoardWarning(isDismissed);
        }
    }, [warningStorageKey]);

    useEffect(() => {
        setActiveTab(normalizeTab(defaultTab));
    }, [defaultTab]);

    const targetClicks = todayClickSummary ? todayClickSummary.target_clicks : 30;
    const currentTodayClicks = todayClickSummary ? todayClickSummary.job_board_clicks : jobBoardClickCount;
    const isGoalAchieved = currentTodayClicks >= targetClicks;
    const showJobBoardWarningModal = activeTab === "job-board" && !isGoalAchieved && !hasDismissedJobBoardWarning;

    const handleDismissJobBoardWarning = () => {
        setHasDismissedJobBoardWarning(true);
        if (typeof window !== "undefined" && warningStorageKey) {
            localStorage.setItem(warningStorageKey, "true");
        }
    };

    const handleJobBoardClicksCardClick = () => {
        goToTab("career-hub/job-board");
    };

    const [isMobile, setIsMobile] = useState<boolean>(false);

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 1024);
        };
        handleResize();
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const [currentSubPath, setCurrentSubPath] = useState<string>(() => {
        if (typeof window !== "undefined") {
            return window.location.pathname.toLowerCase();
        }
        return "";
    });

    const [isAiPrepWizardActive, setIsAiPrepWizardActive] = useState<boolean>(false);
    const [isLayoutCollapsed, setIsLayoutCollapsed] = useState<boolean>(false);
    const autoCollapseTimerRef = useRef<NodeJS.Timeout | null>(null);
    const hasAutoCollapsedRef = useRef<boolean>(false);

    const isWizardPath = useCallback(() => {
        const pathToCheck = (currentSubPath || pathname || (typeof window !== "undefined" ? window.location.pathname : "")).toLowerCase();
        return WIZARD_SLUGS.some((slug) => pathToCheck.includes(`/${slug}`) || pathToCheck.endsWith(`/${slug}`));
    }, [currentSubPath, pathname]);

    const isWizardActive = Boolean(
        (activeTab.startsWith('ai-prep') || activeTab.startsWith('aiprep') || activeTab === 'wbl-smartprep') &&
        isWizardPath()
    );

    const isSidebarCollapsed = isWizardActive && isLayoutCollapsed;
    const isHeaderCollapsed = isWizardActive && isLayoutCollapsed;

    const toggleLayout = useCallback(() => {
        if (autoCollapseTimerRef.current) {
            clearTimeout(autoCollapseTimerRef.current);
            autoCollapseTimerRef.current = null;
        }
        hasAutoCollapsedRef.current = true;
        setIsLayoutCollapsed((prev) => !prev);
    }, []);

    useEffect(() => {
        const handleLayoutEvent = (e: any) => {
            if (e?.detail) {
                if (e.detail.step || e.detail.slug) {
                    setIsAiPrepWizardActive(true);
                }
                if (e.detail.active === false || e.detail.isWizardActive === false) {
                    setIsAiPrepWizardActive(false);
                }
            }
        };
        const handleLocationChange = () => {
            if (typeof window !== "undefined") {
                const cur = window.location.pathname.toLowerCase();
                setCurrentSubPath(cur);
                const isWiz = WIZARD_SLUGS.some((slug) => cur.includes(`/${slug}`) || cur.endsWith(`/${slug}`));
                if (!isWiz && (cur.endsWith('/ai-prep') || cur.endsWith('/aiprep') || cur.endsWith('/wbl-smartprep') || cur.includes('/user_dashboard/ai-prep'))) {
                    setIsAiPrepWizardActive(false);
                    sessionStorage.removeItem('aiprep_wizard_step');
                    sessionStorage.removeItem('aiprep_history_initialized');
                    window.dispatchEvent(
                        new CustomEvent("aiprep-layout-mode", {
                            detail: {
                                headerCollapsed: false,
                                sidebarCollapsed: false,
                                isWizardActive: false,
                                activeTab: 'ai-prep',
                                active: false,
                                fullscreen: false,
                            },
                        })
                    );
                }
            }
        };
        window.addEventListener('aiprep-layout-mode', handleLayoutEvent);
        window.addEventListener('popstate', handleLocationChange);
        return () => {
            window.removeEventListener('aiprep-layout-mode', handleLayoutEvent);
            window.removeEventListener('popstate', handleLocationChange);
        };
    }, [setCurrentSubPath, setIsAiPrepWizardActive, WIZARD_SLUGS]);

    // When assessment wizard activates, keep sidebar open for 0.5 seconds,
    // then automatically collapse to fullscreen mode.
    // If the user clicks the toggle to open/close manually, the timer is cleared and their choice is preserved.
    useEffect(() => {
        if (isWizardActive) {
            if (!hasAutoCollapsedRef.current) {
                setIsLayoutCollapsed(false);
                if (autoCollapseTimerRef.current) {
                    clearTimeout(autoCollapseTimerRef.current);
                }
                autoCollapseTimerRef.current = setTimeout(() => {
                    hasAutoCollapsedRef.current = true;
                    setIsLayoutCollapsed(true);
                    autoCollapseTimerRef.current = null;
                }, 500);
            }
        } else {
            if (autoCollapseTimerRef.current) {
                clearTimeout(autoCollapseTimerRef.current);
                autoCollapseTimerRef.current = null;
            }
            hasAutoCollapsedRef.current = false;
            setIsLayoutCollapsed(false);
        }

        return () => {
            if (autoCollapseTimerRef.current) {
                clearTimeout(autoCollapseTimerRef.current);
            }
        };
    }, [isWizardActive]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        window.dispatchEvent(
            new CustomEvent("aiprep-layout-mode", {
                detail: {
                    headerCollapsed: isWizardActive ? isLayoutCollapsed : false,
                    sidebarCollapsed: isWizardActive ? isLayoutCollapsed : false,
                    isWizardActive,
                    activeTab,
                },
            })
        );
    }, [isWizardActive, isLayoutCollapsed, activeTab]);

    const goToTab = (tab: TabType | string) => {
        setSetupWizardOpen(false);
        const normalized = normalizeTab(tab);
        setActiveTab(normalized);
        if (!normalized.startsWith("ai-prep") || !WIZARD_SLUGS.some((slug) => tab.toLowerCase().includes(slug))) {
            setIsAiPrepWizardActive(false);
            if (typeof window !== "undefined") {
                sessionStorage.removeItem('aiprep_wizard_step');
                sessionStorage.removeItem('aiprep_jd_text');
                sessionStorage.removeItem('aiprep_jd_filename');
                sessionStorage.removeItem('aiprep_jd_role');
                sessionStorage.removeItem('aiprep_jd_company');
            }
        }
        const searchString = typeof window !== "undefined" ? window.location.search : "";
        const cleanBase = basePath.replace(/\/$/, "");
        const targetUrl = tab === "overview" ? `${cleanBase}${searchString}` : `${cleanBase}/${tab}${searchString}`;
        setCurrentSubPath(targetUrl.toLowerCase());
        if (typeof window !== "undefined") {
            window.history.pushState(null, "", targetUrl);
        }
    };

    useEffect(() => {
        if (pathname) {
            const cur = pathname.toLowerCase();
            setCurrentSubPath(cur);
            const segments = pathname.split("/").filter(Boolean);
            const tabFromPath = segments.slice(1).join("/");
            if (tabFromPath) {
                setActiveTab(normalizeTab(tabFromPath));
            }
            const isWiz = WIZARD_SLUGS.some((slug) => cur.includes(`/${slug}`) || cur.endsWith(`/${slug}`));
            if (!isWiz && (cur.endsWith('/ai-prep') || cur.endsWith('/aiprep') || cur.endsWith('/wbl-smartprep') || cur.includes('/user_dashboard/ai-prep'))) {
                setIsAiPrepWizardActive(false);
                if (typeof window !== "undefined") {
                    sessionStorage.removeItem('aiprep_wizard_step');
                    sessionStorage.removeItem('aiprep_history_initialized');
                }
            }
        }
    }, [pathname, setCurrentSubPath, setActiveTab, setIsAiPrepWizardActive]);

    useEffect(() => {
        const handlePopState = () => {
            if (typeof window !== "undefined") {
                const cur = window.location.pathname.toLowerCase();
                setCurrentSubPath(cur);
                const pathSegments = window.location.pathname.split("/").filter(Boolean);
                const tabFromUrl = pathSegments.slice(1).join("/");
                if (tabFromUrl) {
                    setActiveTab(normalizeTab(tabFromUrl));
                }
                const isWiz = WIZARD_SLUGS.some((slug) => cur.includes(`/${slug}`) || cur.endsWith(`/${slug}`));
                if (!isWiz && (cur.endsWith('/ai-prep') || cur.endsWith('/aiprep') || cur.endsWith('/wbl-smartprep') || cur.includes('/user_dashboard/ai-prep'))) {
                    setIsAiPrepWizardActive(false);
                    sessionStorage.removeItem('aiprep_wizard_step');
                    sessionStorage.removeItem('aiprep_history_initialized');
                    window.dispatchEvent(
                        new CustomEvent("aiprep-layout-mode", {
                            detail: {
                                headerCollapsed: false,
                                sidebarCollapsed: false,
                                isWizardActive: false,
                                activeTab: 'ai-prep',
                                active: false,
                                fullscreen: false,
                            },
                        })
                    );
                }
            }
        };
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, [setCurrentSubPath, setActiveTab, setIsAiPrepWizardActive]);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const profileRef = useRef<HTMLDivElement>(null);

    // Sessions state
    const [sessions, setSessions] = useState<Session[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState(false);


    // Jobs state
    const [positions, setPositions] = useState<any[]>([]);
    const [filteredPositions, setFilteredPositions] = useState<any[]>([]);
    const [positionsLoading, setPositionsLoading] = useState(false);
    const [selectedModes, setSelectedModes] = useState<string[]>([]);
    const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [jobSearchTerm, setJobSearchTerm] = useState("");
    const [showAddInterview, setShowAddInterview] = useState(false);
    const [addInterviewForm, setAddInterviewForm] = useState({
        company: "",
        interview_date: "",
        interview_time: "10:00",
        interviewer_emails: "",
        position_title: "",
        mode_of_interview: "Virtual",
        type_of_interview: "Recruiter Call",
        interviewer_linkedin: "",
        interviewer_contact: "",
        job_description: "",
    });
    const [addInterviewLoading, setAddInterviewLoading] = useState(false);
    const [setupStatus, setSetupStatus] = useState<{ resume_uploaded: boolean; api_keys_configured: boolean; setup_complete: boolean; has_binary_resume?: boolean; binary_resume_filename?: string | null } | null>(null);
    const [setupWizardManageMode, setSetupWizardManageMode] = useState(false);
    const [prefetchedSession, setPrefetchedSession] = useState<{ sessionId: string; summaryData: any } | null>(null);
    const [prefetchDone, setPrefetchDone] = useState(false);
    const [serverTime, setServerTime] = useState<string | null>(null);

    // Resume JSON Viewer/Editor States
    const [isResumeJsonModalOpen, setIsResumeJsonModalOpen] = useState(false);
    const [resumeJsonText, setResumeJsonText] = useState("");
    const [resumeJsonError, setResumeJsonError] = useState<string | null>(null);
    const [isSavingResumeJson, setIsSavingResumeJson] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (showAddInterview) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }

        return () => {
            document.body.style.overflow = "";
        };
    }, [showAddInterview]);
    const openResumeJsonModal = async () => {
        setIsResumeJsonModalOpen(true);
        setResumeJsonError(null);

        let resumeObj = prefetchedSession?.summaryData?.resume_json;
        let sid = prefetchedSession?.sessionId;

        if (!resumeObj || !sid) {
            try {
                const token = localStorage.getItem("access_token") || "";
                const payload = JSON.parse(atob(token.split(".")[1]));
                const email = payload.sub || payload.email || payload.uname || "candidate";

                const res = await fetch(`${AIPREP_API}/setup/init-and-summary`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(token ? { "Authorization": `Bearer ${token}` } : {})
                    },
                    body: JSON.stringify({ candidate_id: candidateId, wbl_email: email, name: email }),
                });
                if (res.ok) {
                    const data = await res.json();
                    sid = data.session_id;
                    resumeObj = data.summary?.resume_json;
                    if (sid) {
                        setPrefetchedSession({ sessionId: sid, summaryData: data.summary });
                    }
                }
            } catch (e) {
                console.error("Error loading resume JSON", e);
            }
        }

        if (resumeObj && typeof resumeObj === "object") {
            setResumeJsonText(JSON.stringify(resumeObj, null, 2));
        } else {
            setResumeJsonText("");
        }
    };

    const openJobClicksModal = async () => {
        setIsJobClicksModalOpen(true);
        setJobClickDetailsError(null);
        setLoadingJobClickDetails(true);
        try {
            const rows = await apiFetch("candidates/click-analytics/me");
            setJobClickDetails(Array.isArray(rows) ? rows : []);
        } catch (err: any) {
            console.error("Error loading job click details", err);
            setJobClickDetailsError("Failed to load job click details.");
        } finally {
            setLoadingJobClickDetails(false);
        }
    };

    const handleSaveResumeJson = async () => {
        setResumeJsonError(null);
        let parsed = null;
        try {
            parsed = JSON.parse(resumeJsonText);
        } catch (err: any) {
            setResumeJsonError("Invalid JSON format: " + err.message);
            toast.error("Please provide a valid JSON object.");
            return;
        }

        const sid = prefetchedSession?.sessionId;
        if (!sid) {
            toast.error("No active session found. Please try again.");
            return;
        }

        setIsSavingResumeJson(true);
        try {
            const formData = new FormData();
            const blob = new Blob([resumeJsonText], { type: "application/json" });
            formData.append("file", blob, "resume.json");
            formData.append("session_id", sid);

            const token = typeof window !== "undefined" ? (localStorage.getItem("access_token") || localStorage.getItem("token") || "") : "";
            const response = await fetch(`${AIPREP_API}/setup/resume`, {
                method: "POST",
                headers: token ? { "Authorization": `Bearer ${token}` } : {},
                body: formData,
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData?.detail || "Resume upload failed");
            }

            // Persist to primary database (candidates only; guests store resume in guest_profiles)
            if (!isGuest) {
                const cid = candidateId || await getCandidateId();
                if (cid && cid > 0) {
                    try {
                        await apiFetch(`candidates/${cid}`, {
                            method: "PUT",
                            body: { candidate_json: parsed },
                        });
                    } catch (dbErr) {
                        console.warn("Failed to persist resume JSON to primary database:", dbErr);
                    }
                }
            }

            toast.success("Resume JSON saved successfully!");

            // Update local prefetch state
            if (prefetchedSession) {
                setPrefetchedSession({
                    ...prefetchedSession,
                    summaryData: {
                        ...prefetchedSession.summaryData,
                        resume_json: parsed,
                        resume_text: "Exists"
                    }
                });
            }

            // Update status badge
            setSetupStatus((prev) => prev ? { ...prev, resume_uploaded: true, setup_complete: prev.api_keys_configured } : { resume_uploaded: true, api_keys_configured: false, setup_complete: false });

            setIsResumeJsonModalOpen(false);
        } catch (err: any) {
            const detail = err.message || "Failed to save resume";
            setResumeJsonError(detail);
            toast.error(detail);
        } finally {
            setIsSavingResumeJson(false);
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            try {
                // Validate if it is valid JSON
                const parsed = JSON.parse(text);
                setResumeJsonText(JSON.stringify(parsed, null, 2));
                setResumeJsonError(null);
                toast.success("JSON file loaded successfully!");
            } catch (err: any) {
                setResumeJsonError("Uploaded file is not a valid JSON: " + err.message);
                toast.error("Invalid JSON file uploaded.");
            }
        };
        reader.readAsText(file);
    };

    const [viewResumeOpen, setViewResumeOpen] = useState(false);
    const [easyApplyPopupOpen, setEasyApplyPopupOpen] = useState(false);
    const [easyApplyApplications, setEasyApplyApplications] = useState<any[]>([]);
    const [loadingEasyApply, setLoadingEasyApply] = useState(false);
    const [easyApplyError, setEasyApplyError] = useState<string | null>(null);
    const [uploadResumeOpen, setUploadResumeOpen] = useState(false);

    const fetchEasyApplyData = useCallback(async () => {
        try {
            setLoadingEasyApply(true);
            setEasyApplyError(null);
            // Candidates do not have access to admin-only job_activity_logs; prevent 403 error
            if (userRole !== 'employee' && userRole !== 'admin') {
                setEasyApplyApplications([]);
                return;
            }
            const logs = await apiFetch("job_activity_logs").catch(() => []);
            if (!logs || !Array.isArray(logs)) {
                setEasyApplyApplications([]);
                return;
            }

            const parsedApps: any[] = [];
            let candidateLogs = Array.isArray(logs) ? logs.filter((log: any) => log.candidate_id === candidateId) : [];

            // Sort by activity date descending to get the most recent application record
            candidateLogs.sort((a, b) => new Date(b.activity_date).getTime() - new Date(a.activity_date).getTime());

            for (const log of candidateLogs) {
                if (log.notes) {
                    const noteText = log.notes;

                    try {
                        const data = JSON.parse(noteText);
                        if (data && typeof data === 'object') {
                            const company = data["Company Name"] || data["company_name"];
                            if (company) {
                                parsedApps.push({
                                    company_name: company,
                                    role: data["Role"] || data["role"] || "N/A",
                                    application_date: data["Application Date"] || data["application_date"] || "N/A",
                                    application_status: data["Application Status"] || data["application_status"] || "N/A"
                                });
                            }
                        }
                    } catch (e) {
                        // Check for CSV-like lines
                        const lines = noteText.split('\n');
                        let foundMatch = false;
                        for (const line of lines) {
                            if (line.includes('Easy Apply') || line.includes('Easy Applied')) {
                                const parts = line.split(',');
                                if (parts.length >= 6) {
                                    const date = parts[0].trim();
                                    const status = parts[parts.length - 1].trim();
                                    const role = parts[2].trim();
                                    const company = parts.slice(3, parts.length - 2).join(',').trim();

                                    parsedApps.push({
                                        company_name: company || "N/A",
                                        role: role || "N/A",
                                        application_date: date || "N/A",
                                        application_status: status
                                    });
                                    foundMatch = true;
                                }
                            }
                        }

                        if (!foundMatch) {
                            const companyMatch = noteText.match(/Company(?:\s*Name)?:\s*([^\n,]+)/i);
                            const roleMatch = noteText.match(/Role:\s*([^\n,]+)/i);
                            const dateMatch = noteText.match(/Application Date:\s*([^\n,]+)/i);
                            const statusMatch = noteText.match(/Application Status:\s*([^\n,]+)/i);

                            if (companyMatch || roleMatch || dateMatch || statusMatch) {
                                parsedApps.push({
                                    company_name: companyMatch ? companyMatch[1].trim() : "N/A",
                                    role: roleMatch ? roleMatch[1].trim() : "N/A",
                                    application_date: dateMatch ? dateMatch[1].trim() : "N/A",
                                    application_status: statusMatch ? statusMatch[1].trim() : "N/A"
                                });
                                foundMatch = true;
                            }
                        }
                    }
                }
            }
            const seen = new Set();
            const deduplicatedApps = parsedApps.filter(app => {
                const key = `${app.company_name}|${app.role}`;
                if (seen.has(key)) {
                    return false;
                }
                seen.add(key);
                return true;
            });

            const successfulApps = deduplicatedApps.filter(app => {
                const status = (app.application_status || "").toLowerCase();
                return status.includes('success') || status.includes('submitted');
            });

            setEasyApplyApplications(successfulApps);
        } catch (err: any) {
            setEasyApplyError(err.message || "Failed to fetch Easy Apply details");
        } finally {
            setLoadingEasyApply(false);
        }
    }, [candidateId]);

    useEffect(() => {
        if (candidateId && easyApplyPopupOpen) {
            fetchEasyApplyData();
        }
    }, [candidateId, easyApplyPopupOpen, fetchEasyApplyData]);

    useEffect(() => {
        if (uploadResumeOpen) {
            setUploadResumeOpen(false);
            setShowTemplates(false);
            setResumeFile(null);
            setActiveTab('my-resume');
        }
    }, [uploadResumeOpen]);

    // Inline Resume states & refs
    const [resumeFile, setResumeFile] = useState<File | null>(null);
    const [resumeUploadLoading, setResumeUploadLoading] = useState(false);
    const [resumeDragOver, setResumeDragOver] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState("elegant");
    const [showTemplates, setShowTemplates] = useState(false);
    const inlineFileInputRef = useRef<HTMLInputElement>(null);
    const inlineResumeRef = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState(false);
    const [isEditingJson, setIsEditingJson] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [editJsonText, setEditJsonText] = useState("");
    const [editJsonError, setEditJsonError] = useState<string | null>(null);
    const [editJsonSaving, setEditJsonSaving] = useState(false);
    const [editData, setEditData] = useState<any>(null);
    const [editInterviewForm, setEditInterviewForm] = useState<any>({});
    const [editInterviewLoading, setEditInterviewLoading] = useState(false);
    const [viewData, setViewData] = useState<any>(null);
    const [selectedUpcomingInterview, setSelectedUpcomingInterview] = useState<any | null>(null);

    const handleOpenView = (interviewData?: any) => {
        const item = interviewData || selectedUpcomingInterview;
        if (!item) return;
        setViewData(item);
    };

    const handleOpenEdit = (interviewData?: any) => {
        const item = interviewData || selectedUpcomingInterview;
        if (!item) return;
        setEditData(item);
        setEditInterviewForm({
            ...item,
            company: item.company ?? "",
            position_title: item.position_title ?? "",
            interview_date: item.interview_date ?? "",
            interview_time: item.interview_time ?? "10:00",
            interviewer_emails: item.interviewer_emails ?? "",
            interviewer_contact: item.interviewer_contact ?? "",
            interviewer_linkedin: item.interviewer_linkedin ?? "",
            mode_of_interview: item.mode_of_interview ?? "Virtual",
            type_of_interview: item.type_of_interview ?? "Recruiter Call",
            feedback: item.feedback ?? "Pending",
            job_description: item.job_description ?? "",
            feedback_text: item.feedback_text ?? "",
        });
    };

    const handleInlineFileValidate = (file: File): boolean => {
        const allowedExtensions = [".pdf", ".doc", ".docx"];
        const ext = "." + file.name.split(".").pop()?.toLowerCase();
        if (!allowedExtensions.includes(ext)) {
            toast.error("Invalid file format. Please upload a PDF, DOC, or DOCX file.");
            return false;
        }
        return true;
    };

    const handleInlineFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const selectedFile = e.target.files[0];
            if (handleInlineFileValidate(selectedFile)) {
                void handleInlineUpload(selectedFile);
            }
        }
    };

    const handleInlineUpload = async (fileToUpload: File) => {
        setResumeUploadLoading(true);
        const token = typeof window !== "undefined" ? localStorage.getItem("access_token") || "" : "";
        const backendUrl = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
        const uploadUrl = isGuest
            ? `${AIPREP_API}/setup/resume`
            : backendUrl.endsWith("/api")
                ? `${backendUrl}/candidates/${candidateId}/marketing/upload-resume`
                : `${backendUrl}/api/candidates/${candidateId}/marketing/upload-resume`;

        const formData = new FormData();
        formData.append("file", fileToUpload);

        try {
            const response = await fetch(uploadUrl, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: formData,
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.detail || "Failed to upload resume");
            }

            toast.success("Resume uploaded successfully!");
            setResumeFile(fileToUpload);
            setShowTemplates(false);
            setupApi.clearCache?.();
            setSetupStatus(prev => {
                const base = prev || { resume_uploaded: false, api_keys_configured: false, setup_complete: false };
                return {
                    ...base,
                    has_binary_resume: true,
                    binary_resume_filename: fileToUpload.name,
                    resume_uploaded: true
                };
            });

            // Reload setup summary to fetch parsed JSON immediately
            try {
                const payload = JSON.parse(atob(token.split(".")[1]));
                const email = payload.sub || payload.email || payload.uname || "candidate";
                const resSummary = await fetch(`${AIPREP_API}/setup/init-and-summary`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(token ? { "Authorization": `Bearer ${token}` } : {})
                    },
                    body: JSON.stringify({ candidate_id: candidateId, wbl_email: email, name: email }),
                });
                if (resSummary.ok) {
                    const dataSummary = await resSummary.json();
                    if (dataSummary.summary) {
                        setPrefetchedSession({ sessionId: dataSummary.session_id, summaryData: dataSummary.summary });
                    }
                }
            } catch (reloadErr) {
                console.error("Failed to reload summary after upload:", reloadErr);
            }
        } catch (err: any) {
            toast.error(err.message || "Something went wrong during upload.");
            setResumeFile(null);
        } finally {
            setResumeUploadLoading(false);
        }
    };

    const handleSaveEditedJson = async () => {
        try {
            let parsed = null;
            try {
                parsed = JSON.parse(editJsonText);
            } catch (err: any) {
                setEditJsonError(`Syntax Error: ${err.message}`);
                return;
            }

            setEditJsonSaving(true);
            const prepToken = typeof window !== "undefined" ? localStorage.getItem("prep_token") : null;

            const formData = new FormData();
            const blob = new Blob([editJsonText], { type: "application/json" });
            formData.append("file", blob, "resume.json");
            if (prepToken) {
                formData.append("session_id", prepToken);
            }

            const token = typeof window !== "undefined" ? (localStorage.getItem("access_token") || localStorage.getItem("token") || "") : "";
            const res = await fetch(`${AIPREP_API}/setup/resume`, {
                method: "POST",
                headers: token ? { "Authorization": `Bearer ${token}` } : {},
                body: formData,
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.detail || "Failed to update resume JSON on server.");
            }

            // Persist to primary database (candidates only; guests store resume in guest_profiles)
            if (!isGuest) {
                const cid = candidateId || await getCandidateId();
                if (cid && cid > 0) {
                    try {
                        await apiFetch(`candidates/${cid}`, {
                            method: "PUT",
                            body: { candidate_json: parsed },
                        });
                    } catch (dbErr) {
                        console.warn("Failed to persist resume JSON to primary database:", dbErr);
                    }
                }
            }

            toast.success("Resume JSON updated successfully!");

            if (prefetchedSession) {
                setPrefetchedSession({
                    ...prefetchedSession,
                    summaryData: {
                        ...prefetchedSession.summaryData,
                        resume_json: parsed,
                    }
                });
            }
            setSetupStatus((prev) => prev ? { ...prev, resume_uploaded: true, setup_complete: prev.api_keys_configured } : { resume_uploaded: true, api_keys_configured: false, setup_complete: false });
            setIsEditingJson(false);
        } catch (err: any) {
            setEditJsonError(err.message || "An unexpected error occurred while saving.");
        } finally {
            setEditJsonSaving(false);
        }
    };

    const handleValidateJson = () => {
        const resumeJson = prefetchedSession?.summaryData?.resume_json;
        if (!resumeJson) {
            toast.error("No resume JSON data found to validate.");
            return;
        }

        const { isValid, errors, warnings } = validateResumeStructure(resumeJson);

        if (!isValid) {
            toast.error(`Validation Failed. Missing mandatory fields: ${errors.join(", ")}`);
        } else {
            setSetupStatus((prev) => prev ? { ...prev, resume_uploaded: true, setup_complete: prev.api_keys_configured } : { resume_uploaded: true, api_keys_configured: false, setup_complete: false });
            if (warnings.length > 0) {
                toast.warning(`Validation Passed with Warnings. Recommended fields missing: ${warnings.join(", ")}`);
            } else {
                toast.success("Validation Passed! JSON resume structure is perfectly valid.");
            }
        }
    };

    const handleDownloadJson = () => {
        const jsonStr = JSON.stringify(prefetchedSession?.summaryData?.resume_json || {}, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = (prefetchedSession?.summaryData?.binary_resume_filename?.replace(/\.[^/.]+$/, "") || "resume") + ".json";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleInlineDownload = () => {
        if (!inlineResumeRef.current) return;

        let candidateName = "Candidate";
        const rawResumeJson = prefetchedSession?.summaryData?.resume_json || null;
        if (rawResumeJson) {
            try {
                const parsed = normalizeResume(rawResumeJson);
                if (parsed?.fullName) {
                    candidateName = parsed.fullName;
                }
            } catch (e) {
                // ignore
            }
        }

        const opt = {
            margin: 0,
            filename: `${candidateName.replace(/\s+/g, "_")}_Resume.pdf`,
            image: { type: "jpeg", quality: 0.98 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                letterRendering: true
            },
            jsPDF: { unit: "in", format: "letter", orientation: "portrait" }
        };

        const runHtml2Pdf = () => {
            const element = inlineResumeRef.current;
            (window as any).html2pdf().set(opt).from(element).save();
        };

        if (!(window as any).html2pdf) {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
            script.onload = runHtml2Pdf;
            document.head.appendChild(script);
        } else {
            runHtml2Pdf();
        }
    };

    useEffect(() => {
        setMounted(true);
        const handleNavEvent = () => {
            goToTab('overview');
        };
        window.addEventListener('nav-to-overview', handleNavEvent);
        return () => {
            window.removeEventListener('nav-to-overview', handleNavEvent);
        };
    }, []);


    const loadSetupStatus = async () => {
        let hasValidDefaultKey = false;
        let hasAnyKeyInBackend = false;
        try {
            const keys: any = await apiFetch("coderpad/me/llm-keys");
            hasAnyKeyInBackend = keys.length > 0;
            const defaultKey = (keys as any[]).find((k: any) => k.is_default) || (keys.length === 1 ? keys[0] : null);

            if (defaultKey) {
                // Validation status is now returned directly from the DB via GET /coderpad/me/llm-keys
                // (V124 migration: status column on candidate_llm_api_keys)
                const isOllamaDefault =
                    (defaultKey.provider_name || "").toLowerCase().includes("ollama") &&
                    Boolean((defaultKey.host_url || "").trim());
                if (defaultKey.validation_status === "active" || isOllamaDefault) {
                    hasValidDefaultKey = true;
                }
            }
        } catch {
            // fallback
        }

        // If we already have prefetchedSession summary data, use it directly without duplicate network calls
        if (prefetchedSession?.summaryData) {
            const s = prefetchedSession.summaryData;
            const hasKeys = s.has_api_key === true || (Array.isArray(s.llm_keys) && s.llm_keys.length > 0);
            const hasResume = s.has_binary_resume === true || s.resume_text === "Exists" || (s.resume_json != null && typeof s.resume_json === "object");
            const isConfigured = hasValidDefaultKey || (hasAnyKeyInBackend && hasKeys);
            return {
                resume_uploaded: hasResume,
                api_keys_configured: isConfigured,
                setup_complete: hasResume && isConfigured,
                has_binary_resume: !!s.has_binary_resume,
                binary_resume_filename: s.binary_resume_filename || null,
            };
        }

        const prepToken = typeof window !== "undefined" ? localStorage.getItem("prep_token") : null;
        const accessToken = typeof window !== "undefined" ? (localStorage.getItem("access_token") || localStorage.getItem("token")) : null;

        // If candidateId or tokens are not yet available, don't fire blind/stale requests
        if (!candidateId || !prepToken || !accessToken) {
            return {
                resume_uploaded: false,
                api_keys_configured: hasValidDefaultKey || hasAnyKeyInBackend,
                setup_complete: false,
                has_binary_resume: false,
            };
        }

        try {
            const d: any = await setupApi.getStatus(false);
            const isConfigured = hasValidDefaultKey || (hasAnyKeyInBackend && (d.has_api_key === true || (Array.isArray(d.llm_keys) && d.llm_keys.length > 0)));
            const resolvedStatus = {
                ...d,
                api_keys_configured: isConfigured,
                setup_complete: d.resume_uploaded && isConfigured
            };
            return resolvedStatus;
        } catch {
            return null;
        }
    };

    const isAssessmentsView = Boolean(
        currentSubPath?.includes('/assessments') ||
        (typeof window !== 'undefined' && window.location.pathname.toLowerCase().includes('/assessments'))
    );

    useEffect(() => {
        if (!isAssessmentsView && !setupStatus) {
            loadSetupStatus().then(setSetupStatus);
        }
    }, [isAssessmentsView, setupStatus]);

    useEffect(() => {
        if (setupStatus?.has_binary_resume) {
            setShowTemplates(true);
        }
    }, [setupStatus]);

    // Pre-fetch AI prep session as soon as candidateId is available so the
    // wizard opens instantly when user clicks "Manage" (no 4-5s wait).
    useEffect(() => {
        if (!candidateId || prefetchDone) return;
        const run = async () => {
            try {
                const token = localStorage.getItem("access_token") || "";
                const payload = JSON.parse(atob(token.split(".")[1]));
                const email = payload.sub || payload.email || payload.uname || "candidate";

                const res = await fetch(`${AIPREP_API}/setup/init-and-summary`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(token ? { "Authorization": `Bearer ${token}` } : {})
                    },
                    body: JSON.stringify({ candidate_id: candidateId, wbl_email: email, name: email }),
                });
                if (!res.ok) return;
                const data = await res.json();
                const sid: string = data.session_id;
                const summaryData = data.summary;

                if (!sid) return;
                localStorage.setItem("prep_token", sid);

                setPrefetchedSession({ sessionId: sid, summaryData });
                setPrefetchDone(true);

                // Derive accurate status directly from init-and-summary response without duplicate API calls
                if (summaryData) {
                    const hasKeys = summaryData.has_api_key === true || (Array.isArray(summaryData.llm_keys) && summaryData.llm_keys.length > 0);
                    const hasResume = summaryData.has_binary_resume === true || summaryData.resume_text === "Exists" || (summaryData.resume_json != null && typeof summaryData.resume_json === "object");
                    setSetupStatus({
                        resume_uploaded: hasResume,
                        api_keys_configured: hasKeys,
                        setup_complete: hasResume && hasKeys,
                        has_binary_resume: !!summaryData.has_binary_resume,
                        binary_resume_filename: summaryData.binary_resume_filename || null,
                    });
                }
            } catch {
                // Silently fail — wizard will fall back to its own fetch
            }
        };
        void run();
    }, [candidateId, prefetchDone]);

    useEffect(() => {
        if (!setupWizardOpen) {
            setSetupWizardManageMode(false);
            // Don't clear prefetchedSession — keep it for next open
        }
    }, [setupWizardOpen]);

    const refreshSetupStatus = async () => {
        for (let attempt = 0; attempt < 5; attempt++) {
            const status = await loadSetupStatus();
            setSetupStatus(status);
            if (status?.setup_complete) {
                return;
            }
            await new Promise((r) => setTimeout(r, 150));
        }
    };

    const statusOptions = ['open', 'closed', 'on_hold', 'duplicate', 'invalid'];
    const typeOptions = ['full_time', 'contract', 'contract_to_hire', 'internship'];
    const modeOptions = ['All', 'Onsite', 'Hybrid', 'Remote'];
    const interviewColumnDefs: ColDef[] = useMemo(() => [
        {
            field: "company",
            headerName: "Company",
            flex: 2,
            minWidth: 200,
            pinned: 'left',
            cellRenderer: (params: any) => (
                <div className="flex items-center h-full">
                    <span className="font-bold text-gray-900 dark:text-gray-100 text-[13px]">{params.value}</span>
                </div>
            )
        },
        {
            field: "type_of_interview",
            headerName: "Interview Round",
            flex: 1.5,
            minWidth: 160,
            cellRenderer: (params: any) => (
                <div className="flex items-center h-full gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex items-center justify-center flex-shrink-0">
                        <Target className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{params.value || "Technical Round"}</span>
                </div>
            )
        },
        {
            field: "interview_date",
            headerName: "Schedule",
            flex: 1.5,
            minWidth: 160,
            cellRenderer: (params: any) => (
                <div className="flex items-center h-full gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex items-center justify-center flex-shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        {params.value ? format(parseISO(params.value), 'MMM dd, yyyy') : "TBD"}
                    </span>
                </div>
            )
        },
        {
            field: "mode_of_interview",
            headerName: "Mode",
            flex: 1,
            minWidth: 130,
            cellRenderer: (params: any) => (
                <div className="flex items-center h-full gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex items-center justify-center flex-shrink-0">
                        <Video className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{params.value || "Virtual"}</span>
                </div>
            )
        },
        {
            field: "feedback",
            headerName: "Result",
            flex: 1,
            minWidth: 130,
            cellRenderer: (params: any) => {
                const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
                    const newVal = e.target.value;
                    try {
                        await apiFetch(`/api/candidates/interviews/${params.data.id}/feedback?feedback=${newVal}`, {
                            method: "PATCH"
                        });
                        params.data.feedback = newVal;
                        params.api.refreshCells({ rowNodes: [params.node], force: true });
                    } catch (err) {
                        console.error("Failed to update feedback", err);
                    }
                };


                return (
                    <div className="flex items-center h-full gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex items-center justify-center flex-shrink-0">
                            <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
                        </div>
                        <select
                            defaultValue={params.value || "Pending"}
                            onChange={handleChange}
                            className="text-xs font-medium text-gray-600 dark:text-gray-400 bg-transparent border-none outline-none cursor-pointer focus:ring-0"
                        >
                            <option value="Pending">Pending</option>
                            <option value="Positive">Positive</option>
                            <option value="Negative">Negative</option>
                        </select>
                    </div>
                );
            }
        },
        {
            field: "feedback_text",
            headerName: "Detailed Feedback",
            flex: 2,
            minWidth: 250,
            editable: true,
            cellEditor: "agLargeTextCellEditor",
            cellEditorPopup: true,
            onCellValueChanged: async (params: any) => {
                const newVal = params.newValue;
                if (newVal === params.oldValue) return;

                try {
                    await apiFetch(`/api/interviews/${params.data.id}`, {
                        method: "PUT",
                        body: { feedback_text: newVal }
                    });
                    toast.success("Feedback saved!");
                } catch (err) {
                    console.error("Failed to update feedback text", err);
                    toast.error("Failed to save feedback.");
                }
            },
            cellRenderer: (params: any) => (
                <div className="flex items-center h-full gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex items-center justify-center flex-shrink-0">
                        <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                    <div className="text-[11px] font-medium text-gray-600 dark:text-gray-400 truncate">
                        {params.value || <span className="italic opacity-50">Click to add feedback...</span>}
                    </div>
                </div>
            )
        },




    ], [candidateId]);

    const jobColumnDefs: ColDef[] = useMemo(() => [
        { field: "id", headerName: "ID", width: 80, sortable: true, filter: "agNumberColumnFilter" },
        {
            field: "title",
            headerName: "Title",
            flex: 2,
            minWidth: 200,
            sortable: true,
            filter: "agTextColumnFilter",
            cellRenderer: (params: any) => {
                const rawJobId = params.data.source_job_id || params.data.source_uid;
                const jobId = (rawJobId && rawJobId !== 'undefined' && rawJobId !== 'null') ? rawJobId : null;
                const source = params.data.source?.toLowerCase() || "";
                const url = params.data.job_url ||
                    (jobId ? (source.includes('trueup')
                        ? `https://trueup.io/jobs/${jobId}`
                        : source.includes('hiring') || source.includes('cafe')
                            ? `https://hiring.cafe/viewjob/${jobId}`
                            : source.includes('jobright')
                                ? `https://jobright.ai/jobs/info/${jobId}`
                                : `https://www.linkedin.com/jobs/view/${jobId}`) : null);

                if (!url) {
                    return (
                        <div className="flex items-center h-full">
                            <span className="font-semibold text-gray-800 dark:text-gray-200">{params.value}</span>
                        </div>
                    );
                }

                return (
                    <div className="flex items-center h-full">
                        <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                                e.preventDefault();
                                handleJobClick(params.data.id, url);
                            }}
                            className="font-semibold text-blue-600 hover:text-blue-800 hover:underline decoration-blue-400 group flex items-center gap-1.5"
                        >
                            <span>{params.value}</span>
                            <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </a>
                    </div>
                );
            }
        },
        {
            field: "employment_mode",
            headerName: "Mode",
            width: 130,
            sortable: true,
            filter: false,
            headerComponent: FilterHeaderComponent,
            headerComponentParams: {
                selectedItems: selectedModes,
                setSelectedItems: (val: any) => {
                    const arr = typeof val === 'function' ? val(selectedModes) : val;
                    setSelectedModes(arr.includes('All') ? [] : arr);
                },
                options: modeOptions,
                label: "Mode",
                displayName: "Mode",
                color: "purple",
                renderOption: (opt: string) => opt
            },
            cellRenderer: (params: any) => {
                if (!params.value) return <span className="text-gray-400">-</span>;
                const mode = params.value.toLowerCase();
                const config: any = {
                    remote: {
                        bg: "bg-green-50 dark:bg-green-900/20",
                        text: "text-green-700 dark:text-green-400",
                        border: "border-green-100 dark:border-green-800/50",
                        dot: "bg-green-500"
                    },
                    hybrid: {
                        bg: "bg-blue-50 dark:bg-blue-900/20",
                        text: "text-blue-700 dark:text-blue-400",
                        border: "border-blue-100 dark:border-blue-800/50",
                        dot: "bg-blue-500"
                    },
                    onsite: {
                        bg: "bg-orange-50 dark:bg-orange-900/20",
                        text: "text-orange-700 dark:text-orange-400",
                        border: "border-orange-100 dark:border-orange-800/50",
                        dot: "bg-orange-500"
                    }
                };
                const style = config[mode] || {
                    bg: "bg-gray-50 dark:bg-gray-800",
                    text: "text-gray-600 dark:text-gray-400",
                    border: "border-gray-100 dark:border-gray-700",
                    dot: "bg-gray-400"
                };

                const formattedValue = params.value.charAt(0).toUpperCase() + params.value.slice(1).toLowerCase();

                return (
                    <div className="flex items-center h-full">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-medium border ${style.bg} ${style.text} ${style.border}`}>
                            {formattedValue}
                        </span>
                    </div>
                );
            }
        },
        { field: "company_name", headerName: "Company", flex: 1.5, minWidth: 150, sortable: true, filter: "agTextColumnFilter" },
        {
            field: "position_type",
            headerName: "Type",
            width: 140,
            sortable: true,
            filter: false,
            headerComponent: FilterHeaderComponent,
            headerComponentParams: {
                selectedItems: selectedTypes,
                setSelectedItems: setSelectedTypes,
                options: typeOptions,
                label: "Type",
                displayName: "Type",
                color: "blue",
                renderOption: (opt: string) => opt.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())
            },
            valueFormatter: (params) => params.value ? params.value.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : "",
        },
        {
            field: "job_url_type",
            headerName: "Job URL Type",
            width: 130,
            sortable: true,
            filter: "agTextColumnFilter"
        },
        {
            headerName: "Location",
            flex: 1.5,
            minWidth: 150,
            sortable: true,
            filter: "agTextColumnFilter",
            valueGetter: (params: any) => {
                const city = params.data.city;
                const loc = params.data.location;
                if (city && loc) {
                    if (loc.toLowerCase().includes(city.toLowerCase())) return loc;
                    return `${city}, ${loc}`;
                }
                return city || loc || "";
            }
        },
        {
            field: "created_at",
            headerName: "Date",
            width: 120,
            sortable: true,
            filter: "agDateColumnFilter",
            filterParams: {
                comparator: (filterLocalDateAtMidnight: Date, cellValue: string) => {
                    if (!cellValue) return -1;
                    const datePart = typeof cellValue === 'string' ? cellValue.split('T')[0] : new Date(cellValue).toISOString().split('T')[0];
                    const [year, month, day] = datePart.split('-');
                    const cellDate = new Date(Number(year), Number(month) - 1, Number(day));

                    if (filterLocalDateAtMidnight.getTime() === cellDate.getTime()) {
                        return 0;
                    }
                    if (cellDate < filterLocalDateAtMidnight) {
                        return -1;
                    }
                    if (cellDate > filterLocalDateAtMidnight) {
                        return 1;
                    }
                },
            },
            valueFormatter: ({ value }: ValueFormatterParams) => {
                if (!value) return "-";
                const datePart = typeof value === 'string' ? value.split('T')[0] : new Date(value).toISOString().split('T')[0];
                const [year, month, day] = datePart.split('-');
                return `${month ?? ''}/${day ?? ''}/${year ?? ''}`;
            }
        },
        {
            headerName: "Apply",
            width: 100,
            cellRenderer: (params: any) => {
                const rawJobId = params.data.source_job_id || params.data.source_uid;
                const jobId = (rawJobId && rawJobId !== 'undefined' && rawJobId !== 'null') ? rawJobId : null;
                if (!jobId && !params.data.job_url) return <span className="text-gray-400">-</span>;

                const source = params.data.source?.toLowerCase() || "";
                const url = params.data.job_url ||
                    (jobId ? (source.includes('trueup')
                        ? `https://trueup.io/jobs/${jobId}`
                        : source.includes('hiring') || source.includes('cafe')
                            ? `https://hiring.cafe/viewjob/${jobId}`
                            : source.includes('jobright')
                                ? `https://jobright.ai/jobs/info/${jobId}`
                                : `https://www.linkedin.com/jobs/view/${jobId}`) : null);

                return (
                    <div className="flex items-center h-full">
                        <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                                e.preventDefault();
                                const idToPass = params.data.id || params.data.job_listing_id || params.data.source_job_id || params.data.source_uid || 1;
                                handleJobClick(idToPass, url);
                            }}
                            className="flex items-center space-x-1.5 text-blue-600 hover:text-blue-800 font-bold text-xs"
                        >
                            <span>Apply</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                    </div>
                );
            }
        },
    ], [selectedModes, selectedStatuses, selectedTypes]);

    useEffect(() => {
        let filtered = [...positions];

        // Apply Mode Filter — empty means 'All'
        if (selectedModes.length > 0 && !selectedModes.includes('All')) {
            filtered = filtered.filter(p =>
                p.employment_mode && selectedModes.some(m => p.employment_mode.toLowerCase() === m.toLowerCase())
            );
        }

        // Apply Status Filter
        if (selectedStatuses.length > 0) {
            filtered = filtered.filter(p =>
                p.status && selectedStatuses.some(s => p.status.toLowerCase() === s.toLowerCase())
            );
        }

        // Apply Type Filter
        if (selectedTypes.length > 0) {
            filtered = filtered.filter(p =>
                p.position_type && selectedTypes.some(t => p.position_type.toLowerCase() === t.toLowerCase())
            );
        }

        // Apply Source Filter

        // Apply Search Term Filter
        if (jobSearchTerm.trim() !== "") {
            const lower = jobSearchTerm.toLowerCase();
            filtered = filtered.filter((p) =>
                (p.title?.toLowerCase().includes(lower)) ||
                (p.company_name?.toLowerCase().includes(lower)) ||
                (p.location?.toLowerCase().includes(lower))
            );
        }

        setFilteredPositions(filtered);
    }, [positions, selectedModes, selectedStatuses, selectedTypes, jobSearchTerm]);

    const handleAddInterview = async () => {
        const { company, interview_date, interviewer_emails, mode_of_interview, type_of_interview, position_title, job_description } = addInterviewForm;

        if (!company || !interview_date || !position_title || !mode_of_interview || !type_of_interview) {
            toast.error("Please fill in all mandatory fields (*)");
            return;
        }

        if (!candidateId) {
            toast.error("Candidate session not found. Please log in again.");
            return;
        }
        try {
            setAddInterviewLoading(true);
            await apiFetch(`/api/interviews`, {
                method: "POST",
                body: {
                    candidate_id: candidateId,
                    ...addInterviewForm
                }
            });

            toast.success("Interview added successfully!");
            setShowAddInterview(false);
            setAddInterviewForm({
                company: "", interview_date: "", interview_time: "10:00",
                interviewer_emails: "", position_title: "",
                mode_of_interview: "Virtual", type_of_interview: "Recruiter Call",
                interviewer_linkedin: "", interviewer_contact: "", job_description: ""
            });
            loadDashboard();
        } catch (err: any) {
            toast.error(err?.message || "Failed to add interview");
        } finally {
            setAddInterviewLoading(false);
        }
    };

    const handleEditInterview = async () => {
        if (!editData?.id) return;

        const requiredFields = {
            company: "Company",
            position_title: "Position Title",
            interview_date: "Interview Date",
            interview_time: "Interview Time",
            mode_of_interview: "Mode of Interview",
            type_of_interview: "Type of Interview"
        };
        for (const [field, label] of Object.entries(requiredFields)) {
            if (!editInterviewForm[field as keyof typeof editInterviewForm]) {
                toast.error(`${label} is required`);
                return;
            }
        }
        setEditInterviewLoading(true);
        try {
            const {
                id, candidate_full_name, instructor1_name, instructor2_name, instructor3_name,
                position_company, gcal_event_id, last_mod_datetime, candidate, ...updatePayload
            } = editInterviewForm;
            await apiFetch(`/api/interviews/${editData.id}`, {
                method: "PUT",
                body: updatePayload,
            });
            toast.success("Interview updated!");
            setEditData(null);
            loadDashboard();
        } catch {
            toast.error("Failed to update interview.");
        } finally {
            setEditInterviewLoading(false);
        }
    };
    const loadUserProfile = useCallback(async () => {
        try {
            const token = localStorage.getItem("access_token") || localStorage.getItem("token");
            if (!token) throw new Error("No token found");

            const data = await apiFetch("user_dashboard", {
                headers: { Authorization: `Bearer ${token}` },
            });

            setUserProfile(data);
            return data;
        } catch (err: any) {
            console.error("Error loading user profile:", err);
            return null;
        }
    }, []);

    const getCandidateId = useCallback(async (): Promise<number> => {
        try {
            if (typeof window !== "undefined") {
                const searchParams = new URLSearchParams(window.location.search);
                const queryCid = searchParams.get("candidateId");
                if (queryCid) {
                    const num = Number(queryCid);
                    if (!isNaN(num) && num > 0) return num;
                }
            }
            const token = localStorage.getItem("access_token") || localStorage.getItem("token");
            if (!token) throw new Error("No token found");

            const userResponse = await apiFetch("user_dashboard", {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!userResponse || !userResponse.uname) {
                throw new Error("User information not found");
            }

            if (userResponse.candidate_id) {
                return userResponse.candidate_id;
            }

            const userEmail = userResponse.uname;

            try {
                const candidateResponse = await apiFetch(
                    `candidates/search-names/${encodeURIComponent(userEmail)}`,
                    {
                        headers: { Authorization: `Bearer ${token}` },
                    }
                );

                let candidates = [];
                if (Array.isArray(candidateResponse)) {
                    candidates = candidateResponse;
                } else if (candidateResponse?.data && Array.isArray(candidateResponse.data)) {
                    candidates = candidateResponse.data;
                } else if (candidateResponse?.candidates && Array.isArray(candidateResponse.candidates)) {
                    candidates = candidateResponse.candidates;
                }

                if (candidates.length > 0) {
                    const exactMatch = candidates.find(
                        (c: any) => c.email?.toLowerCase() === userEmail.toLowerCase()
                    );

                    if (exactMatch && exactMatch.id) {
                        return exactMatch.id;
                    }

                    if (candidates[0] && candidates[0].id) {
                        return candidates[0].id;
                    }
                }
            } catch (searchErr: any) {
                console.warn(" Candidate search by email failed:", searchErr);
            }

            throw new Error("Candidate ID not found. Please ensure your account is linked to a candidate profile.");
        } catch (err: any) {
            console.error(" Error getting candidate ID:", err);
            throw new Error(extractErrorMessage(err, "Failed to get candidate ID. Please log in again."));
        }
    }, []);

    const loadSessions = async () => {
        const fullName = data?.basic_info?.full_name;
        const candidateId = data?.basic_info?.id;
        if (!fullName || !candidateId) return;

        const token = localStorage.getItem("access_token") || localStorage.getItem("token");
        const firstName = fullName.split(" ")[0];

        try {
            setSessionsLoading(true);

            const searchQuery = firstName.toLowerCase();
            const params = new URLSearchParams({ search_title: searchQuery });
            const sessionData = await apiFetch(`session?${params}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            const sessionsList =
                sessionData?.sessions || sessionData?.data || (Array.isArray(sessionData) ? sessionData : []);

            const candidateSessions = Array.isArray(sessionsList)
                ? sessionsList.filter((session: Session) => {
                    if (!session || !session.sessiondate || !session.title) return false;

                    // 1. Check explicit association mapping
                    if (session.joined_candidate_ids?.includes(candidateId)) {
                        return true;
                    }

                    // 2. Fallback to name-matching logic
                    const titleLower = session.title.toLowerCase();
                    const firstNameLower = firstName.toLowerCase();
                    const fullNameLower = fullName.toLowerCase();

                    return titleLower.includes(firstNameLower) || titleLower.includes(fullNameLower);
                })
                : [];

            setSessions(candidateSessions);
        } catch (err) {
            console.error("Error loading sessions:", err);
            setSessions([]);
        } finally {
            setSessionsLoading(false);
        }
    };

    const loadPositions = useCallback(async () => {
        try {
            setPositionsLoading(true);
            const token = localStorage.getItem("access_token") || localStorage.getItem("token");
            const posData = await apiFetch("positions/?limit=500", {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (process.env.NODE_ENV === 'development') { console.log("🔍 API Response - Total jobs received:", posData?.length || 0); }
            if (process.env.NODE_ENV === 'development') { console.log("🔍 API Response - Sample job data:", posData?.[0] || {}); }

            // Filter to show jobs from LinkedIn, Hiring Cafe, TrueUp, or Jobright
            const filteredData = (posData || []).filter((pos: any) => {
                const src = pos.source?.toLowerCase() || "";
                const shouldInclude = src.includes('linkedin') || src.includes('hiring') || src.includes('cafe') || src.includes('trueup') || src.includes('jobright');

                // Add a check to confirm the job actually has an actionable link id or url
                const hasLink = Boolean(pos.source_job_id || pos.source_uid || pos.job_url);
                return shouldInclude && hasLink;
            });

            if (process.env.NODE_ENV === 'development') { console.log("📊 Final filtered positions count:", filteredData.length); }

            // Debug: Show source distribution
            const sourceCounts = filteredData.reduce((acc: any, pos: any) => {
                const src = pos.source?.toLowerCase() || 'unknown';
                acc[src] = (acc[src] || 0) + 1;
                return acc;
            }, {});

            if (process.env.NODE_ENV === 'development') { console.log("📈 Source distribution:", sourceCounts); }

            setPositions(filteredData);
        } catch (err) {
            console.error("❌ Error loading positions:", err);
        } finally {
            setPositionsLoading(false);
        }
    }, [setPositionsLoading, setPositions]);

    const isFetchingDashboardRef = useRef(false);

    const loadDashboard = useCallback(async (retryCount = 0) => {
        if (isFetchingDashboardRef.current) return;
        isFetchingDashboardRef.current = true;
        try {
            setLoading(true);
            setError(null);

            const token = localStorage.getItem("access_token") || localStorage.getItem("token");

            if (!token) {
                router.push("/login");
                return;
            }

            const profile = await loadUserProfile();
            if (isGuest || (profile as any)?.role === "guest") {
                const guestCid = Number((profile as any)?.candidate_id || 0);
                if (guestCid > 0) {
                    setCandidateId(guestCid);
                }
                setShowOnboarding(false);
                setLoading(false);
                isFetchingDashboardRef.current = false;
                return;
            }
            const id = await getCandidateId();
            setCandidateId(id);

            if (!id) {
                throw new Error("Could not retrieve candidate ID");
            }

            // Fetch full profile to check for missing required fields
            const fullProfile = await apiFetch(`candidates/${id}/profile`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            const requiredFields = [
                'full_name', 'email', 'phone', 'workstatus',
                'dob', 'github_link', 'address',
                'linkedin_id', 'education', 'zip_code'
            ];

            const profileData = {
                full_name: fullProfile?.personal_info?.full_name,
                email: fullProfile?.personal_info?.email,
                phone: fullProfile?.personal_info?.phone,
                workstatus: fullProfile?.personal_info?.workstatus,
                dob: fullProfile?.personal_info?.dob,
                github_link: fullProfile?.personal_info?.github_link,
                address: fullProfile?.personal_info?.address,
                linkedin_id: fullProfile?.personal_info?.linkedin_id,
                education: fullProfile?.personal_info?.education,
                zip_code: fullProfile?.personal_info?.zip_code
            };

            // Use login_count from profile (UserDashboard) or Candidate profile
            const loginCount = profile?.login_count ?? profile?.logincount ?? 0;

            const isMissingRequiredFields = (loginCount <= 1) || requiredFields.some(field => !profileData[field as keyof typeof profileData]);

            setHasMissingFields(isMissingRequiredFields);

            const status = fullProfile?.enrollment?.agreement || 'N';
            setAgreementStatus(status);

            const onboardingSubmittedAt = fullProfile?.enrollment?.onboarding_doc_submitted_at || null;
            setOnboardingDocSubmittedAt(onboardingSubmittedAt);

            // Fetch server time to prevent client clock skew
            let now = new Date();
            let serverTimeStr: string | null = null;
            try {
                const timeData = await apiFetch('candidates/server-time');
                if (timeData?.server_time) {
                    const serverTimeUtc = /Z|[+-]\d{2}(:\d{2})?$/.test(timeData.server_time) ? timeData.server_time : timeData.server_time + 'Z';
                    serverTimeStr = serverTimeUtc;
                    setServerTime(serverTimeStr);
                    now = new Date(serverTimeStr);
                }
            } catch (err) {
                console.error("Failed to sync server time, falling back to local clock:", err);
            }

            let isWithin24Hours = false;
            if (status === 'P' && onboardingSubmittedAt) {
                // Force interpretation as UTC by adding 'Z' if not present
                const utcString = /Z|[+-]\d{2}(:\d{2})?$/.test(onboardingSubmittedAt) ? onboardingSubmittedAt : onboardingSubmittedAt + 'Z';
                const submittedDate = new Date(utcString);
                const diffInMs = now.getTime() - submittedDate.getTime();
                const twentyFourHoursInMs = 24 * 60 * 60 * 1000;
                isWithin24Hours = Math.max(diffInMs, 0) < twentyFourHoursInMs;
            }

            const isApproved = status === 'Y' || isWithin24Hours;
            const isSkipped = sessionStorage.getItem('onboarding_skipped') === 'true';

            // GATING LOGIC:
            if (!isApproved) {
                if (!isSkipped || loginCount >= 10) {
                    setShowOnboarding(true);
                } else {
                    setShowOnboarding(false);
                }
            } else {
                if (isMissingRequiredFields) {
                    setShowOnboarding(true);
                } else {
                    setShowOnboarding(false);
                }
            }

            const dashboardData = await apiFetch(`candidates/${id}/dashboard/overview`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!dashboardData) {
                throw new Error("No data received from server");
            }

            setData(dashboardData);
            void loadTodayClickSummary();
        } catch (err: any) {
            console.error("Dashboard loading error:", err);

            const errorMessage = extractErrorMessage(err, "Failed to load dashboard");
            setError(errorMessage);

            if (err.status === 401 || err.status === 403) {
                localStorage.clear();
                router.push("/login");
            }
        } finally {
            setLoading(false);
            isFetchingDashboardRef.current = false;
        }
    }, [router, isGuest, loadUserProfile, getCandidateId, setCandidateId, setHasMissingFields, setAgreementStatus, setOnboardingDocSubmittedAt, setServerTime, setShowOnboarding, setData, setLoading, setError]);

    useEffect(() => {
        if (data && activeTab === 'my-sessions') {
            const timeoutId = setTimeout(() => {
                loadSessions();
            }, 500);

            return () => clearTimeout(timeoutId);
        }
    }, [data, activeTab]);

    // Sync jobBoardClickCount from server data (today's clicks counter)
    useEffect(() => {
        const stats = data?.candidate_stats as any;
        if (stats && !todayClickSummary) {
            const todayCount = stats.today_job_clicks ?? stats.job_clicks_today ?? stats.job_board_click_counter ?? 0;
            setJobBoardClickCount(todayCount);
        }
    }, [data?.candidate_stats, todayClickSummary]);

    useEffect(() => {
        if (!isGuest && (activeTab === 'job-board' || activeTab === 'overview' || activeTab === 'career-hub')) {
            void loadTodayClickSummary();
        }
        if (!isGuest && (activeTab === 'my-applications' || activeTab === 'job-board' || activeTab === 'overview' || activeTab === 'career-hub')) {
            void loadTotalClickSummary();
        }
        if (!isGuest && activeTab === 'job-board' && positions.length === 0) {
            loadPositions();
        }
        if ((activeTab === 'my-resume' || activeTab === 'career-hub') && candidateId) {
            const run = async () => {
                try {
                    const token = localStorage.getItem("access_token") || "";
                    const payload = JSON.parse(atob(token.split(".")[1]));
                    const email = payload.sub || payload.email || payload.uname || "candidate";

                    const res = await fetch(`${AIPREP_API}/setup/init-and-summary`, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            ...(token ? { "Authorization": `Bearer ${token}` } : {})
                        },
                        body: JSON.stringify({ candidate_id: candidateId, wbl_email: email, name: email }),
                    });
                    if (res.ok) {
                        const dataSummary = await res.json();
                        const sid = dataSummary.session_id;
                        const summaryData = dataSummary.summary;
                        if (sid) {
                            localStorage.setItem("prep_token", sid);
                            setPrefetchedSession({ sessionId: sid, summaryData });

                            const hasKeys = summaryData.has_api_key === true || (Array.isArray(summaryData.llm_keys) && summaryData.llm_keys.length > 0);
                            const hasResume = summaryData.has_binary_resume === true || summaryData.resume_text === "Exists" || (summaryData.resume_json != null && typeof summaryData.resume_json === "object");
                            setSetupStatus({
                                resume_uploaded: hasResume,
                                api_keys_configured: hasKeys,
                                setup_complete: hasResume && hasKeys,
                                has_binary_resume: !!summaryData.has_binary_resume,
                                binary_resume_filename: summaryData.binary_resume_filename || null,
                            });
                        }
                    }
                } catch (err) {
                    console.error("Failed to refresh setup status on tab switch:", err);
                }
            };
            void run();
        }



    }, [activeTab, candidateId, setPrefetchedSession, setSetupStatus, loadPositions]);


    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
                setIsProfileOpen(false);
            }
        };
        if (isProfileOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isProfileOpen]);

    useEffect(() => {
        const isAiPrep = activeTab.startsWith('ai-prep') || activeTab.startsWith('aiprep') || activeTab === 'wbl-smartprep';
        if (isAiPrep) {
            setLoading(false);
            if (!candidateId) {
                getCandidateId().then((id) => {
                    if (id) setCandidateId(id);
                }).catch(() => {});
            }
            return;
        }

        sessionStorage.removeItem('onboarding_skipped');
        if (!data) {
            loadDashboard();
        }
    }, [activeTab, candidateId, getCandidateId, loadDashboard, loadTodayClickSummary, loadTotalClickSummary]);

    const isAiPrep = activeTab.startsWith('ai-prep') || activeTab.startsWith('aiprep') || activeTab === 'wbl-smartprep';

    if (loading && !data && !isAiPrep) {
        return (
            <div className="min-h-[400px] flex items-center justify-center">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-2">Loading Dashboard...</h2>
                    <div className="flex items-center justify-center space-x-1">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                </div>
            </div>
        );
    }

    if ((error || (!data && !isGuest)) && !isAiPrep) {
        return (
            <div className="min-h-[400px] flex items-center justify-center px-4">
                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg p-8 text-center max-w-md">
                    <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">Connection Failed</h3>
                    <p className="text-gray-600 dark:text-gray-400 mb-6">{error || "Unable to load dashboard data"}</p>
                    <button
                        onClick={() => loadDashboard()}
                        className="w-full px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300 font-semibold"
                    >
                        Retry Connection
                    </button>
                </div>
            </div>
        );
    }

    if (showOnboarding && candidateId && !isAiPrep) {
        return (
            <CandidateOnboarding
                candidateId={candidateId}
                loginCount={userProfile?.login_count || 0}
                currentAgreementStatus={agreementStatus || 'N'}
                initialHasMissingFields={hasMissingFields}
                onboardingDocSubmittedAt={onboardingDocSubmittedAt}
                serverTime={serverTime}
                onComplete={() => {
                    localStorage.setItem('onboarding_completed', 'true');
                    setShowOnboarding(false);
                    loadDashboard(); // Reload to see if approved
                }}
                onSkip={() => {
                    sessionStorage.setItem('onboarding_skipped', 'true');
                    setShowOnboarding(false);
                }}
            />
        );
    }

    const firstName = data?.basic_info?.full_name?.split(" ")[0] || userProfile?.full_name?.split(" ")[0] || (isGuest ? "Learner" : "Candidate");

    const isCareerHubChild = ['my-resume', 'job-board', 'my-applications', 'my-interviews'].includes(activeTab);

    const renderCareerHubBreadcrumb = (title: string) => isGuest ? null : (
        <div className="flex items-center justify-between px-4 lg:px-6 py-2.5 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 flex-shrink-0 z-10">
            <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                <button
                    type="button"
                    onClick={() => goToTab('career-hub')}
                    className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer font-semibold"
                >
                    <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Career Hub</span>
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600" />
                <span className="text-gray-900 dark:text-gray-100 font-bold">{title}</span>
            </div>
            <button
                type="button"
                onClick={() => goToTab('career-hub')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg transition-all cursor-pointer"
            >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back to Career Hub</span>
            </button>
        </div>
    );

    const tabs = isGuest
        ? [
            { id: 'overview' as TabType, name: 'Overview', icon: Home },
            { id: 'my-resume' as TabType, name: 'My Resume', icon: FileText },
            { id: 'my-llm-setup' as TabType, name: 'My LLM Setup', icon: Settings },
            { id: 'ai-prep' as TabType, name: 'AI PrepTool', icon: Sparkles },
        ]
        : [
            { id: 'overview' as TabType, name: 'Overview', icon: Home },
            { id: 'career-hub' as TabType, name: 'Career Hub', icon: Briefcase },
            { id: 'my-llm-setup' as TabType, name: 'My LLM Setup', icon: Settings },
            { id: 'my-sessions' as TabType, name: 'My Sessions', icon: PlayCircle },
            { id: 'ai-prep' as TabType, name: 'AI PrepTool', icon: Sparkles },
        ];

    return (
        <div className="flex w-full min-h-[calc(100vh-6rem)] flex-1 bg-[#f4f6f9] dark:bg-gray-950 overflow-hidden">
            {/* Hidden identity tag for browser extension telemetry */}
            {data?.basic_info?.email && (
                <div id="wbl-user-identity" data-email={data.basic_info.email} style={{ display: 'none' }} />
            )}

            {/* ==================== SIDEBAR ==================== */}
            <aside
                className={`hidden lg:flex flex-col flex-shrink-0 bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800 z-30 shadow-sm transition-all duration-300 ease-in-out ${
                    isWizardActive && isSidebarCollapsed
                        ? "w-0 border-r-0 opacity-0 pointer-events-none overflow-hidden"
                        : "w-60 opacity-100"
                }`}
            >
                {/* Logo */}
                <div className="p-5 pb-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-500/20 flex-shrink-0">
                            <Briefcase className="w-5 h-5" />
                        </div>
                        <span className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-white">Whitebox</span>
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto p-4 space-y-6">
                    <div>
                        <p className="px-3 mb-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Navigation</p>
                        <div className="space-y-0.5">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                const isActive = tab.id === 'ai-prep'
                                    ? (activeTab.startsWith('ai-prep') || activeTab.startsWith('aiprep') || activeTab === 'wbl-smartprep')
                                    : tab.id === 'career-hub'
                                        ? (activeTab === 'career-hub' || isCareerHubChild)
                                        : activeTab === tab.id;
                                return (
                                    <React.Fragment key={tab.id}>
                                        <button
                                            onClick={() => goToTab(tab.id)}
                                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 select-none cursor-pointer ${isActive
                                                ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                                                : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/60 hover:text-gray-900 dark:hover:text-white"
                                                }`}
                                        >
                                            <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-gray-400"}`} />
                                            <span>{tab.name}</span>
                                            {isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-500" />}
                                        </button>
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    </div>

                </nav>

            </aside>

            {/* Floating Expand/Collapse Tab across all assessment wizard steps */}
            {isWizardActive && (
                <button
                    type="button"
                    onClick={toggleLayout}
                    className={`fixed top-1/2 -translate-y-1/2 z-[100] flex items-center justify-center py-3 px-2 rounded-r-xl bg-[#7C3AED] hover:bg-[#6D28D9] shadow-xl shadow-purple-500/25 text-white hover:pr-3 transition-all duration-300 ease-in-out cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-400 group animate-in fade-in ${
                        isSidebarCollapsed ? "left-0" : "left-60"
                    }`}
                    title={isSidebarCollapsed ? "Expand sidebar and header" : "Minimize sidebar and header"}
                    aria-label={isSidebarCollapsed ? "Expand sidebar and header" : "Minimize sidebar and header"}
                    aria-expanded={!isSidebarCollapsed}
                >
                    {isSidebarCollapsed ? (
                        <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform text-white" />
                    ) : (
                        <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform text-white" />
                    )}
                </button>
            )}

            {/* ==================== MAIN CONTENT ==================== */}
            <div className="flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">

                {/* Top Bar */}
                <header className={`${activeTab === 'overview' && !isGuest ? 'min-h-[80px] lg:min-h-[100px] py-3 flex' : activeTab === 'job-board' ? 'lg:hidden min-h-[56px] py-2 flex' : 'lg:hidden min-h-[56px] py-2 flex'} items-center justify-between px-4 lg:px-6 bg-[#f4f6f9] dark:bg-gray-950 border-b border-gray-100 dark:border-gray-800 z-20 flex-shrink-0`}>
                    <div className="flex items-center gap-4 flex-1">
                        {/* Mobile logo */}
                        <div className="lg:hidden flex items-center gap-2">
                            <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
                                <Briefcase className="w-4 h-4 text-white" />
                            </div>
                        </div>

                        {/* Candidate Details Card - show only on Overview tab for non-guests */}
                        {activeTab === 'overview' && !isGuest && data?.basic_info && !viewResumeOpen && !setupWizardOpen && !pathname?.includes('resume') && (
                            // <div className="hidden sm:flex items-center gap-8 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl px-8 py-5 shadow-sm">
                            <div className="hidden sm:flex w-full items-center justify-between bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl px-8 py-5 shadow-sm">
                                {/* Greeting + Name + Email */}
                                {/* <div className="flex items-center gap-4 pr-6 border-r border-gray-100 dark:border-gray-700"> */}
                                <div className="flex items-center gap-4 pr-8 border-r border-gray-200 dark:border-gray-700 flex-shrink-0">
                                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-base flex-shrink-0 shadow-md">
                                        {data.basic_info.full_name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                                    </div>
                                    <div className="min-w-0">
                                        {activeTab === 'overview' ? (
                                            <>
                                                <p className="text-xs font-bold text-blue-500 uppercase tracking-widest mb-0.5">Welcome back</p>
                                                <h1 className="text-lg font-extrabold text-gray-900 dark:text-white leading-none whitespace-nowrap">Hi, {firstName}</h1>
                                            </>
                                        ) : (
                                            <h1 className="text-lg font-extrabold text-gray-900 dark:text-white leading-none whitespace-nowrap">{data.basic_info.full_name}</h1>
                                        )}
                                        <p className="text-xs text-gray-400 mt-1 truncate">{data.basic_info.email}</p>
                                    </div>
                                </div>

                                {/* Stats */}
                                {[
                                    { icon: Award, label: "Batch", value: data.basic_info.batch_name || "N/A", color: "text-purple-500" },
                                    { icon: Calendar, label: "Enrolled", value: data.basic_info.enrolled_date ? format(parseISO(data.basic_info.enrolled_date), "MMM dd, yyyy") : "N/A", color: "text-green-500" },
                                    { icon: Briefcase, label: "Fee Paid", value: `$${data.basic_info.fee_paid || 0}`, color: "text-emerald-500" },
                                    { icon: Activity, label: "Logins", value: `${userProfile?.login_count || 0}`, color: "text-orange-500" },
                                ].map(({ icon: Icon, label, value, color }) => (
                                    <div
                                        key={label}
                                        className={`hidden lg:flex flex-col items-center justify-center text-center flex-1 px-6 border-r border-gray-200 dark:border-gray-700 last:border-r-0`}
                                    >
                                        <span className="block w-full text-center text-[12px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
                                        {/* <div className="flex items-center gap-2"> */}
                                        <div className="flex items-center justify-center gap-2">
                                            <Icon className={`w-4 h-4 ${color} flex-shrink-0`} />
                                            <span className="text-sm font-bold text-gray-700 dark:text-gray-200 whitespace-nowrap">{value}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                    </div>

                </header>

                {/* Mobile Tab Bar */}
                <div className="lg:hidden flex gap-2 px-4 py-2 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 overflow-x-auto flex-shrink-0">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = tab.id === 'career-hub'
                            ? (activeTab === 'career-hub' || isCareerHubChild)
                            : activeTab === tab.id;
                        return (
                            <React.Fragment key={tab.id}>
                                <button
                                    onClick={() => goToTab(tab.id)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl whitespace-nowrap text-xs font-bold transition-all flex-shrink-0 ${isActive
                                        ? "bg-blue-600 text-white shadow-sm"
                                        : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                                        }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    {tab.name}
                                </button>

                            </React.Fragment>
                        );
                    })}

                    <button
                        type="button"
                        disabled={isMobile}
                        onClick={() => !isMobile && goToTab('aiprep')}
                        title={isMobile ? "AI Prep is only available on desktop" : undefined}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl whitespace-nowrap text-xs font-bold transition-all flex-shrink-0 ${
                            isMobile
                                ? "bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 opacity-50 cursor-not-allowed"
                                : (activeTab === 'wbl-smartprep' || activeTab === 'aiprep')
                                    ? "bg-indigo-600 text-white shadow-sm"
                                    : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                        }`}
                    >
                        <Sparkles className={`w-3.5 h-3.5 ${isMobile ? "text-gray-400 dark:text-gray-500" : ""}`} />
                        AI PrepTool
                    </button>
                </div>

                {/* Scrollable Content */}
                <main className="flex-1 min-h-0 overflow-hidden flex flex-col">



                    {/* ==================== TAB CONTENT ==================== */}
                    <div className="flex-1 min-h-0 overflow-hidden flex flex-col animate-fadeIn">
                        {setupWizardOpen ? (
                            <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 lg:p-6">
                                <CandidateSetupWizard
                                    variant="embedded"
                                    candidateId={candidateId ?? undefined}
                                    manageMode={setupWizardManageMode}
                                    prefetchedSession={prefetchedSession}
                                    onSetupComplete={async () => {
                                        await refreshSetupStatus();
                                        // Invalidate prefetch so next open re-fetches fresh data
                                        setPrefetchDone(false);
                                        setPrefetchedSession(null);
                                        goToTab("wbl-smartprep");
                                    }}
                                />
                            </div>
                        ) : (
                            <>
                                {activeTab === 'my-llm-setup' && (
                                    <div className="flex-1 overflow-y-auto h-full w-full">
                                        <AiSetupTab
                                            candidateId={candidateId ?? undefined}
                                            onFinishSetup={async () => {
                                                setupApi.clearCache?.();
                                                await refreshSetupStatus();
                                                goToTab('aiprep');
                                            }}
                                        />
                                    </div>
                                )}
                                {activeTab === 'career-hub' && (
                                    <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4 animate-fadeIn">
                                        {/* Header Banner */}
                                        <div className="w-full bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl px-6 py-4 shadow-sm flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Career Hub Overview Dashboard</p>
                                                <h1 className="text-xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                                                    <Briefcase className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                                    <span>Career Hub</span>
                                                </h1>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                    Your complete job search workspace
                                                </p>
                                            </div>
                                        </div>

                                        {/* 4 Cards Grid - 2x2 Option C Format */}
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                            {/* Card 1: My Resume */}
                                            <div className="bg-[#f0f7ff] dark:bg-blue-950/20 border-2 border-blue-200/80 dark:border-blue-900/60 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between min-h-[220px] shadow-sm hover:shadow-md transition-all group">
                                                <FileText className="absolute right-5 top-5 w-20 h-20 text-blue-400/20 dark:text-blue-500/10 pointer-events-none group-hover:scale-105 transition-transform" />
                                                <div className="relative z-10">
                                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                                                        My Resume
                                                    </h3>
                                                    <div className="inline-flex items-center gap-1.5 bg-blue-100/70 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-medium px-3 py-1 rounded-lg text-xs max-w-full truncate mb-2">
                                                        <FileText className="w-3.5 h-3.5 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                                                        <span className="truncate">
                                                            {setupStatus?.binary_resume_filename || prefetchedSession?.summaryData?.binary_resume_filename || (setupStatus?.has_binary_resume || setupStatus?.resume_uploaded ? "Resume Uploaded" : "No Resume Uploaded")}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                                                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                                                        <span>ATS Optimized & Recruiter Ready</span>
                                                    </p>
                                                </div>
                                                <div className="relative z-10 pt-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => goToTab('career-hub/my-resume')}
                                                        className="py-2.5 px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer w-fit"
                                                    >
                                                        <span>View Resume</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Card 2: Job Board */}
                                            <div className="bg-[#faf5ff] dark:bg-purple-950/20 border-2 border-purple-200/80 dark:border-purple-900/60 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between min-h-[220px] shadow-sm hover:shadow-md transition-all group">
                                                <Briefcase className="absolute right-5 top-5 w-20 h-20 text-purple-400/20 dark:text-purple-500/10 pointer-events-none group-hover:scale-105 transition-transform" />
                                                <div className="relative z-10">
                                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                                                        Job Board
                                                    </h3>
                                                    <p className="text-2xl font-extrabold text-gray-900 dark:text-white mb-1.5">
                                                        {positions.length > 0 ? positions.length : 496} Jobs Available
                                                    </p>
                                                    <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
                                                        {jobBoardClickCount} clicks today
                                                    </p>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                                        Curated positions matched to your profile
                                                    </p>
                                                </div>
                                                <div className="relative z-10 pt-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => goToTab('career-hub/job-board')}
                                                        className="py-2.5 px-5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer w-fit"
                                                    >
                                                        <span>Browse Jobs</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Card 3: My Applications */}
                                            <div className="bg-[#f0fdf4] dark:bg-emerald-950/20 border-2 border-emerald-200/80 dark:border-emerald-900/60 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between min-h-[220px] shadow-sm hover:shadow-md transition-all group">
                                                <ClipboardList className="absolute right-5 top-5 w-20 h-20 text-emerald-400/20 dark:text-emerald-500/10 pointer-events-none group-hover:scale-105 transition-transform" />
                                                <div className="relative z-10">
                                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                                                        My Applications
                                                    </h3>
                                                    <p className="text-2xl font-extrabold text-gray-900 dark:text-white mb-1.5">
                                                        CLICKS: {totalJobBoardClickCount}
                                                    </p>
                                                    <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                                                        OUTREACH: {data?.candidate_stats?.complete_outreach_count ?? 0}
                                                    </p>
                                                    <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                                        EASY APPLIES: {easyApplyApplications.length > 0 ? easyApplyApplications.length : (data?.candidate_stats?.easy_apply_counter ?? 0)}
                                                    </p>
                                                </div>
                                                <div className="relative z-10 pt-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => goToTab('career-hub/my-applications')}
                                                        className="py-2.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer w-fit"
                                                    >
                                                        <span>View Applications</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Card 4: My Interviews */}
                                            <div className="bg-[#fffbeb] dark:bg-amber-950/20 border-2 border-amber-200/80 dark:border-amber-900/60 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between min-h-[220px] shadow-sm hover:shadow-md transition-all group">
                                                <MessageSquare className="absolute right-5 top-5 w-20 h-20 text-amber-400/20 dark:text-amber-500/10 pointer-events-none group-hover:scale-105 transition-transform" />
                                                <div className="relative z-10">
                                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                                                        My Interviews
                                                    </h3>
                                                    <p className="text-2xl font-extrabold text-gray-900 dark:text-white mb-1.5">
                                                        {data?.interview_stats?.total ?? data?.interviews?.length ?? 0} Total Interviews
                                                    </p>
                                                    {data?.interviews && data.interviews.length > 0 ? (
                                                        <div className="text-xs text-gray-600 dark:text-gray-300 space-y-0.5">
                                                            {data.interviews.slice(0, 2).map((item: any, idx: number) => (
                                                                <p key={idx} className="truncate">
                                                                    {item.company || "Client"} - {item.type_of_interview || "Technical"}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                                            Upcoming mock and client interviews
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="relative z-10 pt-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => goToTab('career-hub/my-interviews')}
                                                        className="py-2.5 px-5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer w-fit"
                                                    >
                                                        <span>View Interviews</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                {activeTab === 'overview' && isGuest && (
                                    <div className="flex-1 overflow-y-auto px-4 lg:px-6 pt-3 pb-6 space-y-5">
                                        <div className="w-full bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-600 rounded-2xl p-6 text-white shadow-md">
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/20 text-white uppercase tracking-wider mb-2">
                                                        Starter Access
                                                    </span>
                                                    <h2 className="text-2xl font-extrabold">Welcome, {firstName}!</h2>
                                                    <p className="text-sm text-blue-100 mt-1">
                                                        Explore Whitebox Learning&apos;s AI Prep Tool and curated course resources.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <button
                                                type="button"
                                                onClick={() => goToTab('my-resume')}
                                                className="text-left bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all cursor-pointer"
                                            >
                                                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center mb-3">
                                                    <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                                <h3 className="text-base font-bold text-gray-900 dark:text-white">1. My Resume</h3>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                    Upload or edit your resume so AI Prep can tailor interview questions to your experience.
                                                </p>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => goToTab('my-llm-setup')}
                                                className="text-left bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-purple-300 transition-all cursor-pointer"
                                            >
                                                <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center mb-3">
                                                    <Settings className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                                                </div>
                                                <h3 className="text-base font-bold text-gray-900 dark:text-white">2. My LLM Setup</h3>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                    Add your OpenAI API key to power AI interview sessions.
                                                </p>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => goToTab('ai-prep')}
                                                className="text-left bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all cursor-pointer"
                                            >
                                                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center mb-3">
                                                    <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                                                </div>
                                                <h3 className="text-base font-bold text-gray-900 dark:text-white">3. AI Prep Tool</h3>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                    Practice AI-driven mock interviews once your resume and LLM key are configured.
                                                </p>
                                            </button>
                                        </div>

                                        <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-5 shadow-sm">
                                            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">What&apos;s Included</h3>
                                            <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1.5 list-disc list-inside">
                                                <li><strong>Class Recordings</strong>: Access featured class and Kumar recordings under <em>Resources → Recordings</em>.</li>
                                                <li><strong>Course Material</strong>: Access Presentations, Cheatsheets, and Git Repos under <em>Resources → Course Material</em>.</li>
                                                <li><strong>AI Prep Tool</strong>: Upload your resume, configure your OpenAI key, and run AI Prep interviews.</li>
                                            </ul>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
                                                Want full Candidate access (Latest classes, mock sessions, marketing, and placement support)? Contact Recruiting at <strong>+1 925-557-1053</strong> to enroll.
                                            </p>
                                        </div>
                                    </div>
                                )}
                                 {activeTab === 'overview' && !isGuest && data && (
                                    <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4">
                                        {/* Job Board Clicks Status Banner */}
                                        {(() => {
                                            const clickData = todayClickSummary ?? {
                                                job_board_clicks: jobBoardClickCount,
                                                target_clicks: 30,
                                                remaining_clicks: Math.max(0, 30 - jobBoardClickCount),
                                                status: jobBoardClickCount >= 30 ? 'TARGET_COMPLETED' : 'BELOW_TARGET',
                                                status_label: jobBoardClickCount >= 30 ? 'GOAL COMPLETED' : 'BELOW TARGET',
                                                message: jobBoardClickCount >= 30 ? "Today's goal completed." : `You need ${Math.max(0, 30 - jobBoardClickCount)} more clicks to reach today's goal.`,
                                            };
                                            const isGoalMet = clickData.status === 'TARGET_COMPLETED' || clickData.status === 'GOAL_MET' || clickData.status === 'goal_met' || clickData.job_board_clicks >= clickData.target_clicks;
                                            return (
                                                <div
                                                    onClick={handleJobBoardClicksCardClick}
                                                    className="w-full bg-[#FFF9EF] dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl p-4 sm:px-5 cursor-pointer transition-all hover:shadow-sm"
                                                >
                                                    <div className="flex items-center justify-between gap-4">
                                                        {/* Left Section */}
                                                        <div className="flex items-center gap-3.5">
                                                            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center flex-shrink-0">
                                                                <Zap className="w-5 h-5 text-amber-500 fill-amber-500" />
                                                            </div>
                                                            <div>
                                                                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                                                                    JOB BOARD CLICKS TODAY
                                                                </p>
                                                                <div className="flex items-baseline">
                                                                    <span className="text-3xl font-black text-gray-900 dark:text-white leading-none">
                                                                        {clickData.job_board_clicks}
                                                                    </span>
                                                                    <span className="text-xs font-medium text-gray-400 ml-1.5">
                                                                        / {clickData.target_clicks}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Right Section */}
                                                        <div className="text-right flex flex-col items-end justify-center">
                                                            <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full ${isGoalMet
                                                                ? 'text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/40'
                                                                : 'text-amber-600 bg-amber-100 dark:text-amber-300 dark:bg-amber-900/40'
                                                                }`}>
                                                                {clickData.status_label}
                                                            </span>
                                                            <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-1 flex items-center justify-end gap-1">
                                                                {isGoalMet
                                                                    ? <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0 inline" />
                                                                    : <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 inline" />
                                                                }
                                                                <span>{clickData.message}</span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Phase Cards Row */}
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                            <PhaseCard
                                                title="Enrolled"
                                                icon={<CheckCircle className="w-5 h-5" />}
                                                color="gray"
                                                completed={data.journey.enrolled.completed}
                                                daysSince={data.journey.enrolled.days_since}
                                                batchName={data.basic_info.batch_name}
                                                date={data.journey.enrolled.date ? format(parseISO(data.journey.enrolled.date), "MMM dd, yyyy") : undefined}
                                            />
                                            <PhaseCard
                                                title="Preparation"
                                                icon={<Target className="w-5 h-5" />}
                                                color="gray"
                                                active={data.journey.preparation.active}
                                                completed={data.journey.preparation.completed}
                                                durationDays={data.journey.preparation.duration_days}
                                            />
                                            <PhaseCard
                                                title="Marketing"
                                                icon={<TrendingUp className="w-5 h-5" />}
                                                color="gray"
                                                active={data.journey.marketing.active}
                                                completed={data.journey.marketing.completed}
                                                durationDays={data.journey.marketing.duration_days}
                                            />
                                            <PhaseCard
                                                title="Placement"
                                                icon={<Briefcase className="w-5 h-5" />}
                                                color="gray"
                                                active={data.journey.placement.active}
                                                completed={data.journey.placement.completed}
                                                company={data.phase_metrics.placement?.company}
                                                date={data.journey.placement.date ? format(parseISO(data.journey.placement.date), "MMM dd, yyyy") : undefined}
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                            {/* JOURNEY SECTION */}
                                            <div className="lg:col-span-8 bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5">
                                                <div className="mb-5">
                                                    <h2 className="text-base font-bold text-gray-900 dark:text-white">Your Career Journey</h2>
                                                    <p className="text-xs text-gray-400 mt-0.5">Track your progress from enrollment to placement.</p>
                                                </div>

                                                <div className="relative px-2 py-1">
                                                    {/* Line Background */}
                                                    <div className="hidden md:block absolute top-[18px] left-8 right-8 h-0.5 bg-gray-100 dark:bg-gray-800 rounded-full z-0" />
                                                    {/* Active Progress Line */}
                                                    <div
                                                        className="hidden md:block absolute top-[18px] left-8 h-0.5 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full z-0 transition-all duration-1000"
                                                        style={{
                                                            width: `calc(${(data.journey.placement.completed ? 100 :
                                                                data.journey.placement.active ? 87.5 :
                                                                    data.journey.marketing.completed ? 75 :
                                                                        data.journey.marketing.active ? 62.5 :
                                                                            data.journey.preparation.completed ? 50 :
                                                                                data.journey.preparation.active ? 37.5 :
                                                                                    data.journey.enrolled.completed ? 25 : 0)
                                                                }% - 4rem)`
                                                        }}
                                                    />
                                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 relative z-10">
                                                        {[
                                                            {
                                                                id: 'enrolled',
                                                                title: 'Enrolled',
                                                                date: data.journey.enrolled.date,
                                                                status: (data.journey.enrolled.completed || data.journey.preparation.active || data.journey.preparation.completed) ? 'completed' : 'active',
                                                                icon: CheckCircle,
                                                                description: data.basic_info.batch_name
                                                            },
                                                            {
                                                                id: 'preparation',
                                                                title: 'Preparation',
                                                                date: data.journey.preparation.start_date,
                                                                status: (data.journey.preparation.completed || data.journey.marketing.active || data.journey.marketing.completed) ? 'completed' : data.journey.preparation.active ? 'active' : 'upcoming',
                                                                icon: Target,
                                                                duration: data.journey.preparation.duration_days
                                                            },
                                                            {
                                                                id: 'marketing',
                                                                title: 'Marketing',
                                                                date: data.journey.marketing.start_date,
                                                                status: (data.journey.marketing.completed || data.journey.placement.active || data.journey.placement.completed) ? 'completed' : data.journey.marketing.active ? 'active' : 'upcoming',
                                                                icon: TrendingUp,
                                                                duration: data.journey.marketing.duration_days
                                                            },
                                                            {
                                                                id: 'placement',
                                                                title: 'Placement',
                                                                date: data.journey.placement.date,
                                                                status: data.journey.placement.completed ? 'completed' : data.journey.placement.active ? 'active' : 'upcoming',
                                                                icon: Briefcase,
                                                                company: data.phase_metrics?.placement?.company
                                                            }
                                                        ].map((step, idx) => (
                                                            <div key={idx} className="flex flex-row md:flex-col items-center group relative">
                                                                {idx !== 3 && (
                                                                    <div className="md:hidden absolute left-[15px] top-8 bottom-[-24px] w-0.5 bg-gray-100 dark:bg-gray-700 -z-10" />
                                                                )}
                                                                <div
                                                                    className={`w-9 h-9 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all duration-300 shadow-sm border-2 ${step.status === 'completed'
                                                                        ? 'bg-blue-500 border-blue-400 text-white group-hover:scale-110'
                                                                        : step.status === 'active'
                                                                            ? 'bg-white dark:bg-gray-900 border-blue-500 text-blue-500 ring-4 ring-blue-100 dark:ring-blue-900/30'
                                                                            : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-300'
                                                                        }`}
                                                                >
                                                                    <step.icon className={`w-4 h-4 ${step.status === 'active' ? 'animate-pulse' : ''}`} />
                                                                </div>
                                                                <div className="ml-4 md:ml-0 md:mt-3 text-left md:text-center flex-1">
                                                                    <div className={`text-[9px] font-bold uppercase tracking-widest mb-0.5 ${step.status === 'completed' ? 'text-blue-500' : step.status === 'active' ? 'text-blue-400' : 'text-gray-300'}`}>
                                                                        Step 0{idx + 1}
                                                                    </div>
                                                                    <h3 className={`text-xs font-bold mb-1 ${step.status === 'upcoming' ? 'text-gray-400' : 'text-gray-900 dark:text-white'}`}>
                                                                        {step.title}
                                                                    </h3>
                                                                    <div className="min-h-[28px] flex flex-col justify-start md:items-center">
                                                                        {step.date ? (
                                                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[9px] font-medium text-gray-500">
                                                                                <Calendar className="w-2.5 h-2.5" />
                                                                                {format(parseISO(step.date), "MMM dd, yyyy")}
                                                                            </span>
                                                                        ) : (
                                                                            <span className="text-[9px] text-gray-300 italic">{step.status === 'upcoming' ? 'Upcoming' : 'Pending'}</span>
                                                                        )}
                                                                        {step.status === 'active' && step.duration && (
                                                                            <span className="mt-0.5 text-[9px] font-bold text-orange-500 uppercase tracking-wide">Day {step.duration}</span>
                                                                        )}
                                                                        {step.company && (
                                                                            <span className="mt-0.5 text-[9px] font-bold text-blue-500 truncate">{step.company}</span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* MY TEAM SECTION */}
                                            <div className="lg:col-span-4 bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5">
                                                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">My Team</h2>
                                                <p className="text-xs text-gray-400 mb-4">Your professional support network.</p>

                                                <div className="space-y-4">
                                                    <div>
                                                        <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Instructors</h3>
                                                        <div className="space-y-2">
                                                            {data.team_info.preparation.instructors.map((instructor, idx) => (
                                                                <div key={idx} className="flex items-center gap-3 p-2.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-900/10 transition-colors group">
                                                                    <div className="w-8 h-8 bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900 dark:to-indigo-900 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-xs flex-shrink-0">
                                                                        {instructor.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                                                                    </div>
                                                                    <div className="flex-1 min-w-0">
                                                                        <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate">{instructor.name}</h4>
                                                                        <p className="text-[10px] text-gray-400 truncate">{instructor.role || "Instructor"}</p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    {data.team_info.marketing.manager && (
                                                        <div>
                                                            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Marketing</h3>
                                                            <div className="flex items-center gap-3 p-2.5 bg-gray-50 dark:bg-gray-800/60 rounded-xl hover:bg-green-50 dark:hover:bg-green-900/10 transition-colors">
                                                                <div className="w-8 h-8 bg-gradient-to-br from-green-100 to-teal-100 dark:from-green-900 dark:to-teal-900 rounded-xl flex items-center justify-center text-green-600 dark:text-green-400 font-bold text-xs flex-shrink-0">
                                                                    {data.team_info.marketing.manager.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate">{data.team_info.marketing.manager.name}</h4>
                                                                    <p className="text-[10px] text-gray-400">Marketing Manager</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                 {activeTab === 'my-sessions' && data && (
                                    <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                                        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5">
                                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                                                <div>
                                                    <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                                        <PlayCircle className="w-4 h-4 text-blue-500" />
                                                        Sessions
                                                    </h2>
                                                    <p className="text-xs text-gray-400 mt-0.5">Your recorded and upcoming sessions.</p>
                                                </div>
                                            </div>

                                            {/* Attendance Cards Grid in Sessions Tab */}
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
                                                {/* Card 1: Classes Attended */}
                                                <div className="relative overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-gray-800/40 dark:to-gray-900/40 border border-blue-100/50 dark:border-gray-700/50 rounded-2xl p-5 transition-all duration-300 hover:shadow-md hover:scale-[1.01] group">
                                                    <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-300">
                                                        <Video className="w-20 h-20 text-blue-500" />
                                                    </div>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="w-9 h-9 bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center">
                                                            <Video className="w-4 h-4" />
                                                        </div>
                                                        <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest bg-blue-500/10 px-2 py-0.5 rounded-full">Classes</span>
                                                    </div>
                                                    <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Classes Attended</h3>
                                                    <p className="text-2xl font-extrabold text-gray-900 dark:text-white">
                                                        {data?.candidate_stats?.classes_joined ?? 0}
                                                    </p>
                                                </div>

                                                {/* Card 2: Sessions Attended */}
                                                <div className="relative overflow-hidden bg-gradient-to-br from-rose-50 to-orange-50/50 dark:from-gray-800/40 dark:to-gray-900/40 border border-rose-100/50 dark:border-gray-700/50 rounded-2xl p-5 transition-all duration-300 hover:shadow-md hover:scale-[1.01] group">
                                                    <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-300">
                                                        <PlayCircle className="w-20 h-20 text-rose-500" />
                                                    </div>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="w-9 h-9 bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-lg flex items-center justify-center">
                                                            <PlayCircle className="w-4 h-4" />
                                                        </div>
                                                        <span className="text-[10px] font-bold text-rose-500 uppercase tracking-widest bg-rose-500/10 px-2 py-0.5 rounded-full">Sessions</span>
                                                    </div>
                                                    <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Sessions Attended</h3>
                                                    <p className="text-2xl font-extrabold text-gray-900 dark:text-white">
                                                        {data?.candidate_stats?.sessions_joined ?? 0}
                                                    </p>
                                                </div>

                                                {/* Card 3: Individual Sessions */}
                                                <div className="relative overflow-hidden bg-gradient-to-br from-amber-50 to-yellow-50/50 dark:from-gray-800/40 dark:to-gray-900/40 border border-amber-100/50 dark:border-gray-700/50 rounded-2xl p-5 transition-all duration-300 hover:shadow-md hover:scale-[1.01] group">
                                                    <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-300">
                                                        <Award className="w-20 h-20 text-amber-500" />
                                                    </div>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="w-9 h-9 bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center">
                                                            <Award className="w-4 h-4" />
                                                        </div>
                                                    </div>
                                                    <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Individual Sessions</h3>
                                                    <p className="text-2xl font-extrabold text-gray-900 dark:text-white">
                                                        {sessions.length}
                                                    </p>
                                                </div>
                                            </div>

                                            {sessionsLoading ? (
                                                <div className="text-center py-12">
                                                    <div className="inline-block w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
                                                    <p className="text-sm text-gray-400">Loading your sessions...</p>
                                                </div>
                                            ) : sessions.length === 0 ? (
                                                <div className="text-center py-16">
                                                    <PlayCircle className="w-14 h-14 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                                                    <h3 className="text-base font-bold text-gray-700 dark:text-gray-300 mb-1">No Sessions Found</h3>
                                                    <p className="text-sm text-gray-400">
                                                        {`No sessions found for ${firstName} yet`}
                                                    </p>
                                                </div>
                                            ) : (
                                                <>
                                                    <p className="text-xs text-gray-400 mb-3">Found <span className="font-bold text-blue-600">{sessions.length}</span> sessions</p>
                                                    <div className="overflow-hidden border border-gray-100 dark:border-gray-800 rounded-xl">
                                                        <table className="w-full text-left border-collapse">
                                                            <thead>
                                                                <tr className="bg-gray-50 dark:bg-gray-800/50 text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 dark:border-gray-800">
                                                                    <th className="px-4 py-2.5">Session Title</th>
                                                                    <th className="px-4 py-2.5 hidden sm:table-cell">Date</th>
                                                                    <th className="px-4 py-2.5 text-right">Action</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
                                                                {sessions.map((session) => (
                                                                    <tr key={session.sessionid} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                                                        <td className="px-4 py-2.5 max-w-xs sm:max-w-md">
                                                                            <div className="flex flex-col">
                                                                                <span className="text-xs font-bold text-gray-900 dark:text-white truncate">{session.title || "Untitled"}</span>
                                                                                <span className="text-[10px] text-gray-400 sm:hidden">
                                                                                    {session.sessiondate ? format(parseISO(session.sessiondate), "MMM dd, yyyy") : "N/A"}
                                                                                </span>
                                                                            </div>
                                                                        </td>
                                                                        <td className="px-4 py-2.5 hidden sm:table-cell text-xs text-gray-500">
                                                                            {session.sessiondate ? format(parseISO(session.sessiondate), "MMM dd, yyyy") : "N/A"}
                                                                        </td>
                                                                        <td className="px-4 py-2.5 text-right">
                                                                            {session.link ? (
                                                                                <a href={session.link} target="_blank" rel="noopener noreferrer"
                                                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl hover:bg-blue-100 transition-colors text-[11px] font-bold">
                                                                                    <PlayCircle size={13} />
                                                                                    Watch
                                                                                </a>
                                                                            ) : (
                                                                                <span className="text-[10px] text-gray-300">N/A</span>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'my-interviews' && data && (
                                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                                        {renderCareerHubBreadcrumb("My Interviews")}
                                        <div className="flex-1 overflow-y-auto p-0 space-y-4">
                                        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-2 sm:p-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center  gap-2 ">
                                                    <MessageSquare className="w-5 h-5 text-blue-600" />
                                                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">Interviews</h2>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {data?.interviews?.some((i: any) => i.interview_date && i.interview_date >= todayStr) && (
                                                        <>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                disabled={!selectedUpcomingInterview}
                                                                onClick={() => handleOpenView(selectedUpcomingInterview)}
                                                                className="h-8 w-8 p-0"
                                                                title={selectedUpcomingInterview ? `View selected interview (${selectedUpcomingInterview.company})` : "Select an upcoming round to view"}
                                                            >
                                                                <EyeIcon className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                disabled={!selectedUpcomingInterview}
                                                                onClick={() => handleOpenEdit(selectedUpcomingInterview)}
                                                                className="h-8 w-8 p-0"
                                                                title={selectedUpcomingInterview ? `Edit selected interview (${selectedUpcomingInterview.company})` : "Select an upcoming round to edit"}
                                                            >
                                                                <EditIcon className="h-4 w-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                    <button
                                                        onClick={() => loadDashboard()}
                                                        disabled={loading}
                                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 text-sm font-semibold rounded-xl transition-all active:scale-95 disabled:opacity-50"
                                                        title="Refresh interviews"
                                                    >
                                                        <svg className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                                        </svg>
                                                        Refresh
                                                    </button>
                                                    <button
                                                        onClick={() => setShowAddInterview(true)}
                                                        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600  hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-all shadow-md active:scale-95"
                                                    >
                                                        <Plus className="w-4 h-4" /> Add Interview
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Add Interview Modal Overlay */}
                                            {showAddInterview && (
                                                <div className="fixed inset-0 !z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4">
                                                    <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-blue-300 dark:border-blue-800 w-full max-w-6xl overflow-hidden sm:rounded-2xl max-h-[90vh] flex flex-col">

                                                        {/* Header: matches Employee UI exactly */}
                                                        <div className=" sticky top-0 flex items-center justify-between px-3 py-2 sm:px-4 sm:py-3 md:px-6 border-b border-blue-200 dark:border-blue-900 bg-gradient-to-r from-blue-50 via-purple-50 to-pink-50 dark:from-blue-900 dark:via-purple-900 dark:to-pink-900 z-10 shrink-0">
                                                            <h3 className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-sm font-semibold text-transparent sm:text-base md:text-lg">Add New Interviews</h3>
                                                            <button onClick={() => setShowAddInterview(false)} className="rounded-lg p-1 text-blue-400 transition hover:bg-blue-100 hover:text-blue-600 dark:hover:bg-blue-900 text-2xl font-light">×</button>
                                                        </div>

                                                        <div className="bg-white dark:bg-gray-900 p-3 sm:p-4 md:p-6 overflow-y-auto flex-1">
                                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                                                                {/* Column 1: Basic Information */}
                                                                <div className="space-y-4">
                                                                    <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4">
                                                                        <h4 className="text-sm font-bold text-blue-600">Company Information</h4>
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400  mb-1">Company <span className="text-red-500 font-bold">*</span></label>
                                                                        <input type="text" value={addInterviewForm.company} onChange={e => setAddInterviewForm(p => ({ ...p, company: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" placeholder="Search company..." />
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400 mb-1">Position Title</label>
                                                                        <input type="text" value={addInterviewForm.position_title} onChange={e => setAddInterviewForm(p => ({ ...p, position_title: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-100 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" />
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400 mb-1">Interview Date <span className="text-red-500 font-bold">*</span></label>
                                                                        <input type="date" value={addInterviewForm.interview_date} onChange={e => setAddInterviewForm(p => ({ ...p, interview_date: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" />
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400 mb-1">Interview Time <span className="text-red-500 font-bold">*</span></label>
                                                                        <TimePicker
                                                                            value={addInterviewForm.interview_time}
                                                                            onChange={(time) => setAddInterviewForm(p => ({ ...p, interview_time: time }))}
                                                                        />
                                                                    </div>
                                                                </div>



                                                                {/* Column 2: Contact Information */}
                                                                <div className="space-y-4">
                                                                    <div className="border-b border-blue-100 dark:border-blue-900 pb-2 mb-4">
                                                                        <h4 className="text-sm font-bold text-blue-600">Interviewer Information</h4>
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer Emails</label>
                                                                        <input type="email" value={addInterviewForm.interviewer_emails} onChange={e => setAddInterviewForm(p => ({ ...p, interviewer_emails: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" />
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer Contact</label>
                                                                        <input type="text" value={addInterviewForm.interviewer_contact} onChange={e => setAddInterviewForm(p => ({ ...p, interviewer_contact: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" />
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer LinkedIn</label>
                                                                        <input type="text" value={addInterviewForm.interviewer_linkedin} onChange={e => setAddInterviewForm(p => ({ ...p, interviewer_linkedin: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" />
                                                                    </div>
                                                                </div>

                                                                {/* Column 4: Other */}
                                                                <div className="space-y-4">
                                                                    <div className="border-b border-blue-100 dark:border-blue-900 pb-2 mb-4">
                                                                        <h4 className="text-[14px] font-bold text-blue-600">Interview Details</h4>
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1 sm:text-sm">Mode of Interview <span className="text-red-500 font-bold">*</span></label>
                                                                        <select value={addInterviewForm.mode_of_interview} onChange={e => setAddInterviewForm(p => ({ ...p, mode_of_interview: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm">
                                                                            <option>Virtual</option><option>In Person</option><option>Phone</option><option>Assessment</option><option>AI Interview</option>
                                                                        </select>
                                                                    </div>
                                                                    <div className="space-y-1 sm:space-y-1.5">
                                                                        <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1 sm:text-sm">Type of Interview <span className="text-red-500 font-bold">*</span></label>
                                                                        <select value={addInterviewForm.type_of_interview} onChange={e => setAddInterviewForm(p => ({ ...p, type_of_interview: e.target.value }))}
                                                                            className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm">
                                                                            <option>Recruiter Call</option><option>Technical</option><option>HR</option><option>Prep Call</option>
                                                                        </select>
                                                                    </div>
                                                                </div>

                                                            </div>
                                                            {/* Job Description Field */}
                                                            <div className="mt-8 border-t border-blue-100 dark:border-blue-900/50 pt-6">
                                                                <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-2 sm:text-sm">                                                                 Job Description
                                                                </label>
                                                                <textarea
                                                                    value={addInterviewForm.job_description}
                                                                    onChange={e => setAddInterviewForm(p => ({ ...p, job_description: e.target.value }))}
                                                                    placeholder="Enter Job Description..."
                                                                    className="w-full h-32 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm resize-none placeholder:text-gray-400" />
                                                            </div>
                                                        </div>

                                                        {/* Footer Buttons */}
                                                        <div className="mt-8 pt-4 border-t border-blue-100 dark:border-blue-900 flex justify-end gap-3 px-6 pb-6 bg-white dark:bg-gray-900">
                                                            <button onClick={() => setShowAddInterview(false)}
                                                                className="px-6 py-2 rounded-lg border border-blue-200 text-sm font-bold text-blue-600 hover:bg-blue-50 transition-all">
                                                                Cancel
                                                            </button>
                                                            <button onClick={handleAddInterview} disabled={addInterviewLoading}
                                                                className="px-6 py-2 rounded-lg ml-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-sm font-bold transition-all shadow-md disabled:opacity-50 mr-2">
                                                                {addInterviewLoading ? "Saving..." : "Add Interview"}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* View Interview Modal */}
                                            {mounted && viewData && createPortal(
                                                (
                                                    <div
                                                        className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
                                                        style={{ backgroundColor: 'rgba(0, 0, 0, 0.2)' }}
                                                    >
                                                        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-blue-300 dark:border-blue-800 w-full max-w-4xl overflow-hidden">
                                                            <div className="flex items-center justify-between px-6 py-2.5 border-b border-blue-200 dark:border-blue-900 bg-gradient-to-r from-blue-50 via-purple-50 to-pink-50 dark:from-darklight dark:via-dark dark:to-darklight">
                                                                <h3 className="text-base font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">View Interview</h3>
                                                                <button onClick={() => setViewData(null)} className="text-blue-300 hover:text-blue-500 transition-colors text-2xl font-light">×</button>
                                                            </div>
                                                            <div className="p-6 max-h-[80vh] overflow-y-auto">
                                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6">
                                                                    <div className="space-y-4">
                                                                        <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4"><h4 className="text-[14px] font-bold text-blue-600">Company Information</h4></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Company <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" readOnly value={viewData.company ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Position Title <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" readOnly value={viewData.position_title ?? ''} className="w-full rounded-lg border border-blue-100 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interview Date <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" readOnly value={viewData.interview_date ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interview Time <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" readOnly value={viewData.interview_time ? new Date(`1970-01-01T${viewData.interview_time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true, }) : ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                    </div>
                                                                    <div className="space-y-4">
                                                                        <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4"><h4 className="text-[14px] font-bold text-blue-600">Interviewer Information</h4></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer Email</label>
                                                                            <input type="email" readOnly value={viewData.interviewer_emails ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer Contact</label>
                                                                            <input type="text" readOnly value={viewData.interviewer_contact ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer LinkedIn</label>
                                                                            <input type="text" readOnly value={viewData.interviewer_linkedin ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                    </div>
                                                                    <div className="space-y-4">
                                                                        <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4"><h4 className="text-[14px] font-bold text-blue-600">Interview Details</h4></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Mode of Interview <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" readOnly value={viewData.mode_of_interview ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Type of Interview <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" readOnly value={viewData.type_of_interview ?? ''} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" /></div>
                                                                        <div>
                                                                            <label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Result</label>
                                                                            <input type="text" readOnly value={viewData.feedback ?? 'Pending'} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none cursor-default" />
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="mt-8 border-t border-blue-50 dark:border-blue-900/50 pt-6">
                                                                    <label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-2">Job Description</label>
                                                                    <textarea readOnly value={viewData.job_description ?? ''} className="w-full h-32 rounded-lg border border-blue-200 dark:border-blue-800 bg-gray-50 dark:bg-gray-800/50 px-4 py-3 text-sm focus:outline-none resize-none cursor-default" />
                                                                </div>
                                                                <div className="mt-10 pt-4 border-t border-blue-50 dark:border-blue-900 flex justify-end gap-3">
                                                                    <button onClick={() => setViewData(null)} className="px-8 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md">Close</button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ),
                                                document.body
                                            )}

                                            {/* Edit Interview Modal */}
                                            {mounted && editData && createPortal(
                                                (
                                                    <div
                                                        className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
                                                        style={{ backgroundColor: 'rgba(0, 0, 0, 0.2)' }}
                                                    >
                                                        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-blue-300 dark:border-blue-800 w-full max-w-4xl overflow-hidden">
                                                            <div className="flex items-center justify-between px-6 py-2.5 border-b border-blue-200 dark:border-blue-900 bg-gradient-to-r from-blue-50 via-purple-50 to-pink-50 dark:from-darklight dark:via-dark dark:to-darklight">
                                                                <h3 className="text-base font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">Edit Interview</h3>
                                                                <button onClick={() => setEditData(null)} className="text-blue-300 hover:text-blue-500 transition-colors text-2xl font-light">×</button>
                                                            </div>
                                                            <div className="p-6 max-h-[80vh] overflow-y-auto">
                                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6">
                                                                    <div className="space-y-4">
                                                                        <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4"><h4 className="text-[14px] font-bold text-blue-600">Company Information</h4></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Company <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" value={editInterviewForm.company ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, company: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Position Title <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="text" value={editInterviewForm.position_title ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, position_title: e.target.value }))} className="w-full rounded-lg border border-blue-100 dark:border-blue-800 bg-gray-50/50 dark:bg-gray-800/50 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interview Date <span className="text-red-600 font-black">*</span></label>
                                                                            <input type="date" value={editInterviewForm.interview_date ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, interview_date: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interview Time <span className="text-red-600 font-black">*</span></label>
                                                                            <TimePicker
                                                                                value={editInterviewForm.interview_time}
                                                                                onChange={(time) => setEditInterviewForm((p: any) => ({ ...p, interview_time: time }))}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                    <div className="space-y-4">
                                                                        <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4"><h4 className="text-[14px] font-bold text-blue-600">Interviewer Information</h4></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer Emails</label>
                                                                            <input type="email" value={editInterviewForm.interviewer_emails ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, interviewer_emails: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer Contact</label>
                                                                            <input type="text" value={editInterviewForm.interviewer_contact ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, interviewer_contact: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" /></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Interviewer LinkedIn</label>
                                                                            <input type="text" value={editInterviewForm.interviewer_linkedin ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, interviewer_linkedin: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm" /></div>
                                                                    </div>
                                                                    <div className="space-y-4">
                                                                        <div className="border-b border-blue-100 dark:border-blue-900 pb-1 mb-4"><h4 className="text-[14px] font-bold text-blue-600">Interview Details</h4></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Mode of Interview <span className="text-red-600 font-black">*</span></label>
                                                                            <select value={editInterviewForm.mode_of_interview ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, mode_of_interview: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm">
                                                                                <option>Virtual</option><option>In Person</option><option>Phone</option><option>Assessment</option><option>AI Interview</option>
                                                                            </select></div>
                                                                        <div><label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Type of Interview <span className="text-red-600 font-black">*</span></label>
                                                                            <select value={editInterviewForm.type_of_interview ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, type_of_interview: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm">
                                                                                <option>Recruiter Call</option><option>Technical</option><option>HR</option><option>Prep Call</option>
                                                                            </select></div>
                                                                        <div>
                                                                            <label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-1">Result</label>
                                                                            <select value={editInterviewForm.feedback ?? 'Pending'} onChange={e => setEditInterviewForm((p: any) => ({ ...p, feedback: e.target.value }))} className="w-full rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm">
                                                                                <option value="Pending">Pending</option>
                                                                                <option value="Positive">Positive</option>
                                                                                <option value="Negative">Negative</option>
                                                                            </select>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="mt-8 border-t border-blue-50 dark:border-blue-900/50 pt-6">
                                                                    <label className="block text-[14px] font-bold text-blue-600 dark:text-blue-400 mb-2">Job Description</label>
                                                                    <textarea value={editInterviewForm.job_description ?? ''} onChange={e => setEditInterviewForm((p: any) => ({ ...p, job_description: e.target.value }))} placeholder="Enter Job Description..." className="w-full h-32 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-gray-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition hover:border-blue-300 shadow-sm resize-none placeholder:text-gray-400" />
                                                                </div>
                                                                <div className="mt-10 pt-4 border-t border-blue-50 dark:border-blue-900 flex justify-end gap-3">
                                                                    <button onClick={() => setEditData(null)} className="px-6 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-500 hover:bg-gray-50 transition-all">Cancel</button>
                                                                    <button onClick={handleEditInterview} disabled={editInterviewLoading} className="px-6 py-2 rounded-xl bg-gradient-to-r from-[#4facfe] to-[#00f2fe] hover:shadow-lg hover:scale-[1.02] text-white text-sm font-bold transition-all shadow-md active:scale-95 disabled:opacity-50">
                                                                        {editInterviewLoading ? "Saving..." : "Save Changes"}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ),
                                                document.body
                                            )}

                                            <div className="space-y-4">
                                                {data.interviews.some(i => i.interview_date && i.interview_date >= todayStr) && (
                                                    <div>
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                                                            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">Upcoming Rounds</h3>
                                                        </div>
                                                        <div className="h-[300px]">
                                                            <CandidateGrid
                                                                rowData={data.interviews.filter(i => i.interview_date && i.interview_date >= todayStr).sort((a, b) => a.interview_date.localeCompare(b.interview_date))}
                                                                columnDefs={interviewColumnDefs.filter(col => col.field !== 'feedback_text')}
                                                                height="300px"
                                                                rowHeight={60}
                                                                onSelectionChanged={(rows) => setSelectedUpcomingInterview(rows.length > 0 ? rows[0] : null)}
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                <div>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Interview History</h3>
                                                        <div className="hidden sm:flex items-center gap-5">
                                                            <div className="flex items-center justify-center gap-2 w-full">
                                                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Upcoming</span>
                                                                <span className={`text-sm font-bold ${data.interviews.some((i: any) => i.interview_date && i.interview_date >= todayStr) ? "text-green-600" : "text-gray-300"}`}>
                                                                    {data.interviews.filter((i: any) => i.interview_date && i.interview_date >= todayStr).length}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="h-[400px]">
                                                        <CandidateGrid
                                                            rowData={data.interviews.filter((i: any) => !i.interview_date || i.interview_date < todayStr).sort((a: any, b: any) => (b.interview_date || "").localeCompare(a.interview_date || ""))}
                                                            columnDefs={interviewColumnDefs}
                                                            height="400px"
                                                            rowHeight={60}
                                                            onSelectionChanged={() => setSelectedUpcomingInterview(null)}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                )}

                                {activeTab === 'job-board' && (
                                    <div className="flex-1 flex flex-col w-full min-h-0 overflow-hidden">
                                        {renderCareerHubBreadcrumb("Job Board")}
                                        <div className="flex-1 flex flex-col px-4 lg:px-6 pt-4 pb-8 w-full min-h-0 overflow-y-auto">
                                        {/* TOP ROW: Warning Card (Left) + Resume JSON & Autofill Buttons (Right) */}
                                        <div className="flex flex-col sm:flex-row items-start justify-between gap-4 w-full mb-4">
                                            {showJobBoardWarningModal ? (
                                                <div
                                                    className="w-full max-w-[360px] min-h-0 bg-[#FFFBEB] dark:bg-amber-950/60 border border-[#FDE68A] dark:border-amber-800/80 rounded-[12px] p-4 transition-all animate-in fade-in zoom-in-95 duration-150 relative flex flex-col justify-between"
                                                    style={{ boxShadow: "0 6px 16px rgba(217,119,6,0.12)" }}
                                                >
                                                    <div>
                                                        {/* Header */}
                                                        <div className="flex items-center justify-between pb-2">
                                                            <div className="flex items-center gap-2">
                                                                <AlertTriangle className="w-5 h-5 text-[#D97706] flex-shrink-0" />
                                                                <h3 className="text-[15px] font-semibold text-[#92400E] dark:text-amber-200">
                                                                    Job Board Clicks Today
                                                                </h3>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={handleDismissJobBoardWarning}
                                                                className="text-[#B45309] hover:text-[#92400E] dark:text-amber-400 dark:hover:text-amber-200 transition-colors p-1 flex items-center justify-center cursor-pointer"
                                                                aria-label="Close"
                                                            >
                                                                <X className="w-[18px] h-[18px]" />
                                                            </button>
                                                        </div>

                                                        {/* Body */}
                                                        {(() => {
                                                            console.log("Today's Click Summary", todayClickSummary);

                                                            const completedClicks = todayClickSummary ? todayClickSummary.job_board_clicks : jobBoardClickCount;
                                                            const targetClicks = todayClickSummary ? todayClickSummary.target_clicks : 30;
                                                            const remainingClicks = todayClickSummary ? todayClickSummary.remaining_clicks : Math.max(0, targetClicks - completedClicks);
                                                            const isGoalAchieved = completedClicks >= targetClicks;

                                                            return (
                                                                <div className="py-1 text-[14px] leading-[1.4] text-[#78350F] dark:text-amber-100">
                                                                    <p>
                                                                        You have completed <span className="font-bold">{completedClicks}/{targetClicks}</span> clicks.
                                                                    </p>
                                                                    {isGoalAchieved ? (
                                                                        <p className="mt-1 font-bold">
                                                                            Today&apos;s goal completed.
                                                                        </p>
                                                                    ) : (
                                                                        <p className="mt-1">
                                                                            You need <span className="font-bold">{remainingClicks} more</span> clicks to reach today&apos;s goal.
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>

                                                    {/* Footer Buttons (Bottom-Left) */}
                                                    <div className="flex items-center gap-2.5 pt-3 justify-start">
                                                        <button
                                                            type="button"
                                                            onClick={handleDismissJobBoardWarning}
                                                            className="w-[80px] h-[34px] bg-[#FEF3C7] hover:bg-[#fde68a] active:bg-[#fcd34d] text-[#78350F] dark:bg-amber-900/60 dark:hover:bg-amber-800 dark:text-amber-200 text-xs font-semibold rounded-[8px] border-none transition-colors cursor-pointer flex items-center justify-center shadow-none"
                                                        >
                                                            Close
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={handleDismissJobBoardWarning}
                                                            className="w-[80px] h-[34px] bg-[#D97706] hover:bg-[#b45309] active:bg-[#92400E] text-white text-xs font-semibold rounded-[8px] border-none transition-colors cursor-pointer flex items-center justify-center shadow-none"
                                                        >
                                                            Got It
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : <div />}

                                            {/* Right Section: Resume JSON & Autofill Extension Action Buttons */}
                                            <div className="flex items-center gap-3 sm:ml-auto">
                                                <button
                                                    type="button"
                                                    onClick={openResumeJsonModal}
                                                    className="group relative flex items-center p-[2px] rounded-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 transition-all duration-300 hover:shadow-[0_8px_25px_-5px_rgba(168,85,247,0.7)] active:scale-95 cursor-pointer border-0"
                                                >
                                                    <div className="flex items-center gap-2.5 px-5 py-2 bg-purple-100 dark:bg-[#1c1822] rounded-full group-hover:bg-transparent transition-colors duration-300 w-full h-full">
                                                        <Code2 className="w-5 h-5 text-purple-600 group-hover:text-white transition-colors duration-300" />
                                                        <span className="font-medium text-purple-600 group-hover:text-white text-[15px] whitespace-nowrap transition-colors duration-300">
                                                            Resume JSON
                                                        </span>
                                                        <ChevronRight className="w-5 h-5 text-purple-600 group-hover:text-white transition-colors duration-300" />
                                                    </div>
                                                </button>

                                                <a
                                                    href="https://chromewebstore.google.com/detail/talentscreen-whitebox-lea/bebdlhhpgmegdebdballinfmfnlpmeio"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="group relative flex items-center p-[2px] rounded-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 transition-all duration-300 hover:shadow-[0_8px_25px_-5px_rgba(168,85,247,0.7)] active:scale-95"
                                                >
                                                    <div className="flex items-center gap-2.5 px-5 py-2 bg-purple-100 dark:bg-[#1c1822] rounded-full group-hover:bg-transparent transition-colors duration-300 w-full h-full">
                                                        <Sparkles className="w-5 h-5 text-purple-600 group-hover:text-white transition-colors duration-300" />
                                                        <span className="font-medium text-purple-600 group-hover:text-white text-[15px] whitespace-nowrap transition-colors duration-300">
                                                            Autofill Extension
                                                        </span>
                                                        <ChevronRight className="w-5 h-5 text-purple-600 group-hover:text-white transition-colors duration-300" />
                                                    </div>
                                                </a>
                                            </div>
                                        </div>
                                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between mb-6 pt-2 w-full">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-xl flex items-center justify-center">
                                                    <Briefcase className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                                    Jobs <span className="text-gray-400 font-medium">({positions.length})</span>
                                                </h2>
                                            </div>
                                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                                                <div className="relative w-full sm:w-[320px]">
                                                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                                    <Input
                                                        id="job-search"
                                                        type="text"
                                                        value={jobSearchTerm}
                                                        placeholder="Search by title, company, location..."
                                                        onChange={(e) => setJobSearchTerm(e.target.value)}
                                                        className="pl-10 h-10 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-blue-500/20 transition-all rounded-xl"
                                                    />
                                                </div>
                                            </div>

                                        </div>
                                        <div className="w-full bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800" style={{ height: '380px' }}>
                                            <CandidateGrid
                                                rowData={filteredPositions}
                                                columnDefs={jobColumnDefs}
                                                loading={positionsLoading}
                                                height="380px"
                                                paginationPageSize={100}
                                            />
                                        </div>
                                    </div>
                                </div>
                                )}

                                {(activeTab.startsWith('ai-prep') || activeTab.startsWith('aiprep') || activeTab === 'wbl-smartprep') && (
                                    isMobile ? (
                                        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-gray-900 animate-in fade-in duration-200">
                                            <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/50 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-4 shadow-sm border border-indigo-100 dark:border-indigo-900/50">
                                                <Laptop className="w-8 h-8" />
                                            </div>
                                            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Desktop Only Feature</h2>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mb-6 leading-relaxed">
                                                AI PrepTool is only available on desktop and laptop devices with camera and microphone support. Please access Whitebox from a desktop computer to practice.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => goToTab('overview')}
                                                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
                                            >
                                                Go to Overview
                                            </button>
                                        </div>
                                    ) : (
                                        <div className={`flex-1 min-h-0 min-w-0 flex flex-col ${isWizardActive ? 'overflow-hidden h-full p-0' : 'overflow-y-auto bg-slate-50/70 p-0 dark:bg-slate-950/40'}`}>
                                            {isWizardActive ? (
                                                <div className="w-full h-full flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
                                                    <DeviceCheckWizard
                                                        candidateId={candidateId || undefined}
                                                        initialStep="CONFIGURATION"
                                                        isSidebarCollapsed={isSidebarCollapsed}
                                                        onCancel={() => {
                                                            sessionStorage.removeItem('aiprep_wizard_step');
                                                            sessionStorage.removeItem('aiprep_history_initialized');
                                                            sessionStorage.removeItem('aiprep_jd_text');
                                                            sessionStorage.removeItem('aiprep_jd_filename');
                                                            sessionStorage.removeItem('aiprep_jd_role');
                                                            sessionStorage.removeItem('aiprep_jd_company');
                                                            sessionStorage.removeItem('aiprep_active_id');
                                                            sessionStorage.removeItem('aiprep_active_questions');
                                                            sessionStorage.removeItem('aiprep_active_type');
                                                            sessionStorage.removeItem('aiprep_active_mode');
                                                            sessionStorage.removeItem('aiprep_video_enabled');
                                                            sessionStorage.removeItem('aiprep_consent_analytics');
                                                            sessionStorage.removeItem('aiprep_consent_recording');
                                                            sessionStorage.removeItem('aiprep_consent_transcript');
                                                            sessionStorage.removeItem('aiprep_hardware_check');
                                                            sessionStorage.removeItem('aiprep_pending_setup_results');
                                                            sessionStorage.removeItem('aiprep_pending_assessment_creation');
                                                            localStorage.removeItem('aiprep_hardware_check');
                                                            setIsAiPrepWizardActive(false);
                                                            setCurrentSubPath('/user_dashboard/ai-prep');
                                                            setActiveTab('ai-prep');
                                                            window.dispatchEvent(
                                                                new CustomEvent("aiprep-layout-mode", {
                                                                    detail: {
                                                                        headerCollapsed: false,
                                                                        sidebarCollapsed: false,
                                                                        isWizardActive: false,
                                                                        activeTab: 'ai-prep',
                                                                        active: false,
                                                                        fullscreen: false,
                                                                    },
                                                                })
                                                            );
                                                            if (typeof window !== "undefined" && window.location.pathname.toLowerCase() !== '/user_dashboard/ai-prep') {
                                                                goToTab('ai-prep');
                                                            }
                                                        }}
                                                    />
                                                </div>
                                            ) : (
                                                <div className="p-4 lg:p-6">
                                                    <AIPrepDashboard
                                                        view={currentSubPath.includes('/assessments') ? 'assessments' : 'home'}
                                                        setupStatus={setupStatus ? {
                                                            resume_uploaded: Boolean(
                                                                setupStatus?.resume_uploaded ||
                                                                setupStatus?.has_binary_resume ||
                                                                prefetchedSession?.summaryData?.resume_json ||
                                                                prefetchedSession?.summaryData?.resume_text === "Exists"
                                                            ),
                                                            api_keys_configured: Boolean(setupStatus?.api_keys_configured),
                                                            setup_complete: Boolean(setupStatus?.setup_complete),
                                                        } : undefined}
                                                        onStartAssessment={() => {
                                                            sessionStorage.setItem('aiprep_wizard_step', 'CONFIGURATION');
                                                            sessionStorage.removeItem('aiprep_jd_text');
                                                            sessionStorage.removeItem('aiprep_jd_filename');
                                                            sessionStorage.removeItem('aiprep_jd_role');
                                                            sessionStorage.removeItem('aiprep_jd_company');
                                                            sessionStorage.removeItem('aiprep_active_id');
                                                            sessionStorage.removeItem('aiprep_active_questions');
                                                            sessionStorage.removeItem('aiprep_active_type');
                                                            sessionStorage.removeItem('aiprep_active_mode');
                                                            sessionStorage.removeItem('aiprep_video_enabled');
                                                            sessionStorage.removeItem('aiprep_consent_analytics');
                                                            sessionStorage.removeItem('aiprep_consent_recording');
                                                            sessionStorage.removeItem('aiprep_consent_transcript');
                                                            sessionStorage.removeItem('aiprep_hardware_check');
                                                            sessionStorage.removeItem('aiprep_pending_setup_results');
                                                            sessionStorage.removeItem('aiprep_pending_assessment_creation');
                                                            localStorage.removeItem('aiprep_hardware_check');
                                                            setIsAiPrepWizardActive(true);
                                                            goToTab('ai-prep/assessment-type');
                                                        }}
                                                        onViewAssessments={() => {
                                                            goToTab('ai-prep/assessments');
                                                        }}
                                                        onBackToHome={() => {
                                                            goToTab('ai-prep');
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )
                                )}



                                {activeTab === 'my-llm-key' && <CandidateLlmKeysPanel />}

                                {activeTab === 'my-applications' && data && (
                                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                                        {renderCareerHubBreadcrumb("My Applications")}
                                        <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">
                                        <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 lg:p-8">
                                            {/* Header */}
                                            <div className="mb-8">
                                                <h2 className="text-xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                                                    <BarChart3 className="w-5 h-5 text-blue-500" />
                                                    Application Analytics
                                                </h2>
                                                <p className="text-xs text-gray-400 mt-1">Real-time statistics for your job search, outreaches, and applications.</p>
                                            </div>

                                            {/* Cards Grid */}
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                {/* Card 1: Job Listing Clicked */}
                                                <div
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={openJobClicksModal}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" || e.key === " ") {
                                                            e.preventDefault();
                                                            openJobClicksModal();
                                                        }
                                                    }}
                                                    className="relative overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-gray-800/40 dark:to-gray-900/40 border border-blue-100/50 dark:border-gray-700/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-md hover:scale-[1.02] group cursor-pointer"
                                                >
                                                    <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-300">
                                                        <MousePointerClick className="w-24 h-24 text-blue-500" />
                                                    </div>
                                                    <div className="flex items-center justify-between mb-4">
                                                        <div className="w-10 h-10 bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl flex items-center justify-center">
                                                            <MousePointerClick className="w-5 h-5" />
                                                        </div>
                                                        <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest bg-blue-500/10 px-2 py-0.5 rounded-full">Clicks</span>
                                                    </div>
                                                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Job Board Clicks</h3>
                                                    <p className="text-3xl font-extrabold text-gray-900 dark:text-white">
                                                        {totalJobBoardClickCount}
                                                    </p>
                                                    <p className="text-[10px] text-gray-400 mt-2">Total clicks on job listings from the Job Board</p>
                                                </div>

                                                {/* Card 2: Outreach Counter */}
                                                <div className="relative overflow-hidden bg-gradient-to-br from-purple-50 to-pink-50/50 dark:from-gray-800/40 dark:to-gray-900/40 border border-purple-100/50 dark:border-gray-700/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-md hover:scale-[1.02] group">
                                                    <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-300">
                                                        <Send className="w-24 h-24 text-purple-500" />
                                                    </div>
                                                    <div className="flex items-center justify-between mb-4">
                                                        <div className="w-10 h-10 bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center">
                                                            <Send className="w-5 h-5" />
                                                        </div>
                                                        <span className="text-[10px] font-bold text-purple-500 uppercase tracking-widest bg-purple-500/10 px-2 py-0.5 rounded-full">Outreach</span>
                                                    </div>
                                                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Campaign Outreaches</h3>
                                                    <div className="flex items-center justify-between gap-2 mt-2 pr-2">
                                                        <div className="flex flex-col items-center flex-1">
                                                            <p className="text-[10px] font-bold text-purple-500 uppercase tracking-widest mb-1 whitespace-nowrap">Daily Outreach</p>
                                                            <p className="text-3xl font-extrabold text-gray-900 dark:text-white">
                                                                {data?.candidate_stats?.daily_outreach_count ?? 0}
                                                            </p>
                                                        </div>
                                                        <div className="w-px h-10 bg-purple-100 dark:bg-purple-900/30"></div>
                                                        <div className="flex flex-col items-center flex-1">
                                                            <p className="text-[10px] font-bold text-purple-500 uppercase tracking-widest mb-1 whitespace-nowrap">Complete Outreach</p>
                                                            <p className="text-3xl font-extrabold text-gray-900 dark:text-white">
                                                                {data?.candidate_stats?.complete_outreach_count ?? 0}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <p className="text-[10px] text-gray-400 mt-2">Emails sent to vendors and hiring managers</p>
                                                </div>

                                                {/* Card 3: Easy Apply Counter */}
                                                {(() => {
                                                    const easyApplyCount = easyApplyApplications.length > 0 ? easyApplyApplications.length : (data?.candidate_stats?.easy_apply_counter ?? 0);
                                                    return (
                                                        <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50/60 to-teal-50/40 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl p-6 shadow-sm transition-all hover:shadow-md group">
                                                            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:scale-110 transition-transform duration-300 pointer-events-none">
                                                                <Zap className="w-24 h-24 text-emerald-500" />
                                                            </div>
                                                            <div className="flex items-center justify-between mb-4">
                                                                <div className="w-10 h-10 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center">
                                                                    <Zap className="w-5 h-5" />
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-2 py-0.5 rounded-full">
                                                                        Easy Apply
                                                                    </span>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setEasyApplyPopupOpen(true);
                                                                        }}
                                                                        className="p-1 rounded-full hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors"
                                                                        title="View Easy Apply Details"
                                                                    >
                                                                        <EyeIcon className="w-4 h-4" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Easy Applies</h3>
                                                            <p className="text-3xl font-extrabold text-gray-900 dark:text-white">
                                                                {easyApplyCount}
                                                            </p>
                                                            <p className="text-[10px] text-gray-400 mt-2">Auto-filled forms and quick-applied positions</p>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                )}

                                {activeTab === 'my-resume' && (
                                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                                        {renderCareerHubBreadcrumb("My Resume")}
                                        <div className={`flex-1 overflow-y-auto space-y-6 ${showTemplates && !isEditingJson ? 'p-0' : 'p-4 lg:p-6'}`}>
                                        <div className={`bg-white dark:bg-gray-900 rounded-3xl animate-in fade-in duration-200 ${showTemplates && !isEditingJson ? 'p-2 lg:p-4 rounded-none border-0 shadow-none' : 'p-6 lg:p-8 shadow-lg border border-gray-100 dark:border-gray-800'}`}>
                                            {!showTemplates ? (
                                                <div className="space-y-6 animate-in fade-in duration-200">
                                                    {/* Header */}
                                                    <div className="mb-6">
                                                        <h2 className="text-xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
                                                            Upload Resume
                                                        </h2>
                                                        <p className="text-xs text-gray-400 mt-1">
                                                            Provide your resume in pdf, doc, docx format.
                                                        </p>
                                                    </div>

                                                    {/* Conditional display based on LLM setup status */}
                                                    {!(userRole === 'employee' || setupStatus?.api_keys_configured || prefetchedSession?.summaryData?.has_api_key || (prefetchedSession?.summaryData?.llm_keys && prefetchedSession.summaryData.llm_keys.length > 0)) ? (
                                                        <div className="flex flex-col items-center justify-center border border-dashed border-red-200 dark:border-red-900/50 rounded-2xl p-10 min-h-[300px] bg-red-50/5 dark:bg-red-950/5 text-center">
                                                            <div className="w-12 h-12 bg-red-100 dark:bg-red-950/40 text-red-500 rounded-full flex items-center justify-center mb-4">
                                                                <KeyRound size={22} className="text-red-600 dark:text-red-400" />
                                                            </div>
                                                            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-2">
                                                                LLM API Key Required
                                                            </h3>
                                                            <p className="text-xs text-gray-400 dark:text-gray-400 max-w-md mb-6 leading-relaxed">
                                                                To upload and parse your resume using AI, you must configure at least one active API key in the LLM setup tab first.
                                                            </p>
                                                            <button
                                                                onClick={() => goToTab('my-llm-setup')}
                                                                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-colors rounded-xl shadow-md cursor-pointer"
                                                            >
                                                                <Settings size={14} />
                                                                <span>Configure LLM Key</span>
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        /* Full-width dashed uploader zone */
                                                        <div className="w-full">
                                                            <div
                                                                onDragOver={(e) => { e.preventDefault(); setResumeDragOver(true); }}
                                                                onDragLeave={() => setResumeDragOver(false)}
                                                                onDrop={(e) => {
                                                                    e.preventDefault();
                                                                    setResumeDragOver(false);
                                                                    if (resumeUploadLoading || setupStatus?.has_binary_resume) return;
                                                                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                                                        const droppedFile = e.dataTransfer.files[0];
                                                                        if (handleInlineFileValidate(droppedFile)) {
                                                                            void handleInlineUpload(droppedFile);
                                                                        }
                                                                    }
                                                                }}
                                                                onClick={() => {
                                                                    if (resumeUploadLoading || setupStatus?.has_binary_resume) return;
                                                                    inlineFileInputRef.current?.click();
                                                                }}
                                                                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-20 min-h-[350px] transition-all duration-200 group ${setupStatus?.has_binary_resume
                                                                    ? "border-emerald-500/80 bg-emerald-50/10 dark:bg-emerald-900/5 cursor-default"
                                                                    : resumeDragOver
                                                                        ? "border-blue-500 bg-blue-50/50 dark:bg-blue-900/10 cursor-pointer"
                                                                        : "border-gray-300 dark:border-gray-700 hover:border-blue-500 hover:bg-gray-50/50 dark:hover:bg-gray-800/20 cursor-pointer"
                                                                    }`}
                                                            >
                                                                <input
                                                                    type="file"
                                                                    ref={inlineFileInputRef}
                                                                    onChange={handleInlineFileChange}
                                                                    accept=".pdf,.doc,.docx"
                                                                    className="hidden"
                                                                />

                                                                {resumeUploadLoading ? (
                                                                    <div className="flex flex-col items-center text-center animate-in fade-in duration-150">
                                                                        <Loader2 className="w-10 h-10 text-blue-500 animate-spin mb-4" />
                                                                        <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">
                                                                            Uploading resume...
                                                                        </p>
                                                                        <p className="text-xs text-gray-400 mt-1">
                                                                            Please wait while we store your resume.
                                                                        </p>
                                                                    </div>
                                                                ) : setupStatus?.has_binary_resume ? (
                                                                    <div className="flex flex-col items-center text-center animate-in fade-in duration-200">
                                                                        <div className="relative mb-4">
                                                                            <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/30 text-blue-500 rounded-2xl flex items-center justify-center">
                                                                                <FileText className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                                                                            </div>
                                                                            <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-white dark:border-gray-900 flex items-center justify-center text-white text-[10px] font-bold shadow-sm">
                                                                                ✓
                                                                            </div>
                                                                        </div>

                                                                        <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100 mb-3">
                                                                            Selected file uploaded
                                                                        </p>

                                                                        <div className="inline-flex items-center bg-blue-50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-450 font-semibold px-4 py-1.5 rounded-full text-xs border border-blue-100 dark:border-blue-800/60 mb-6 max-w-xs truncate">
                                                                            {setupStatus.binary_resume_filename || "Uploaded Resume"}
                                                                        </div>

                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                setSetupStatus(prev => prev ? { ...prev, has_binary_resume: false } : null);
                                                                                setShowTemplates(false);
                                                                                setResumeFile(null);
                                                                                setTimeout(() => inlineFileInputRef.current?.click(), 50);
                                                                            }}
                                                                            className="flex items-center gap-1.5 px-6 py-2.5 border border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 rounded-xl text-xs font-bold text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900 hover:bg-gray-50/50 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-sm cursor-pointer"
                                                                        >
                                                                            <Upload size={14} className="text-gray-405" />
                                                                            Upload another file
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                setSetupStatus(prev => prev ? { ...prev, has_binary_resume: false } : null);
                                                                                setShowTemplates(false);
                                                                                setResumeFile(null);
                                                                            }}
                                                                            className="text-xs font-semibold text-gray-400 hover:text-gray-500 dark:text-gray-500 hover:dark:text-gray-455 underline cursor-pointer mt-4"
                                                                        >
                                                                            Start over or upload a different file
                                                                        </button>
                                                                    </div>
                                                                ) : (
                                                                    <div className="flex flex-col items-center text-center">
                                                                        <div className="p-4 bg-blue-50/40 dark:bg-blue-950/20 text-blue-500 rounded-2xl mb-4 group-hover:scale-110 transition-transform">
                                                                            <Upload className="w-8 h-8" />
                                                                        </div>
                                                                        <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">
                                                                            Upload pdf, doc, docx
                                                                        </p>
                                                                        <p className="text-xs text-gray-400 mt-1">
                                                                            Click to browse your computer
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Bottom Navigation Buttons */}
                                                    <div className="flex justify-between items-center pt-4 border-t border-gray-150 dark:border-gray-800/80 mt-6">
                                                        <div>
                                                            {(setupStatus?.has_binary_resume || setupStatus?.resume_uploaded) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setShowTemplates(true)}
                                                                    disabled={resumeUploadLoading}
                                                                    className="flex items-center gap-1.5 px-4 py-2 border border-gray-300 dark:border-gray-700 hover:border-blue-500 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900 hover:bg-gray-50/50 transition-colors shadow-sm cursor-pointer"
                                                                >
                                                                    <span>Customize Template</span>
                                                                    <span>&gt;</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                type="button"
                                                                onClick={async () => {
                                                                    setupApi.clearCache?.();
                                                                    await refreshSetupStatus();
                                                                    toast.success("Resume setup completed!");
                                                                    goToTab('aiprep');
                                                                }}
                                                                disabled={(!setupStatus?.has_binary_resume && !setupStatus?.resume_uploaded) || resumeUploadLoading}
                                                                className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-blue-400 disabled:to-indigo-400 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm shadow-md shadow-blue-500/10 hover:shadow-blue-500/20 transition-all cursor-pointer"
                                                            >
                                                                <span>Complete Setup</span>
                                                                <ArrowRight className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : isEditingJson ? (
                                                <div className="space-y-6 animate-in fade-in duration-200">
                                                    {/* Editor Header */}
                                                    <div className="flex items-center justify-between border-b border-gray-150 dark:border-gray-800 pb-4">
                                                        <div>
                                                            <h2 className="text-xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
                                                                Edit Resume JSON
                                                            </h2>
                                                            <p className="text-xs text-gray-400 mt-1">
                                                                Edit your structured resume fields directly. Changes will update the template rendering in real-time.
                                                            </p>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                type="button"
                                                                onClick={handleValidateJson}
                                                                className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-gradient-to-br from-indigo-900 to-purple-400 hover:opacity-90 active:opacity-85 transition-all rounded-xl shadow-md cursor-pointer"
                                                            >
                                                                <ClipboardCheck size={14} />
                                                                <span>Validate JSON</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setIsEditingJson(false)}
                                                                disabled={editJsonSaving}
                                                                className="px-4 py-2 border border-gray-300 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-600 disabled:opacity-50 rounded-xl text-sm font-bold text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900 hover:bg-gray-50/50 dark:hover:bg-gray-800 transition-all shadow-sm cursor-pointer"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={handleSaveEditedJson}
                                                                disabled={editJsonSaving}
                                                                className="flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 transition-colors rounded-xl shadow-md cursor-pointer"
                                                            >
                                                                {editJsonSaving ? (
                                                                    <>
                                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                                        <span>Saving...</span>
                                                                    </>
                                                                ) : (
                                                                    <span>Save Changes</span>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {editJsonError && (
                                                        <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-2xl text-xs font-bold text-red-650 dark:text-red-400 flex items-center gap-2">
                                                            <span>⚠️</span>
                                                            <span>{editJsonError}</span>
                                                        </div>
                                                    )}

                                                    <div className="border border-gray-200 dark:border-gray-800 rounded-3xl overflow-hidden shadow-inner">
                                                        <textarea
                                                            value={editJsonText}
                                                            onChange={(e) => {
                                                                setEditJsonText(e.target.value);
                                                                setEditJsonError(null);
                                                            }}
                                                            disabled={editJsonSaving}
                                                            className="w-full min-h-[500px] text-xs font-mono p-6 bg-white text-sky-600 dark:bg-white dark:text-sky-600 focus:outline-none resize-y leading-relaxed"
                                                            placeholder="{}"
                                                        />
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {/* Control bar */}
                                                    <div className="flex flex-wrap items-center justify-between gap-4 bg-gray-50 dark:bg-gray-800/40 py-2 px-4 rounded-2xl border border-gray-100 dark:border-gray-800/80">
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                                Template Layout:
                                                            </span>
                                                            <select
                                                                value={selectedTemplate}
                                                                onChange={(e) => setSelectedTemplate(e.target.value)}
                                                                className="text-sm font-semibold bg-white dark:bg-gray-900 text-gray-850 dark:text-gray-250 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-sm"
                                                            >
                                                                {[
                                                                    { id: "academic", name: "Academic" },
                                                                    { id: "classy", name: "Classy" },
                                                                    { id: "elegant", name: "Elegant" },
                                                                    { id: "even", name: "Even" },
                                                                    { id: "flat", name: "Flat" },
                                                                    { id: "lowmess", name: "Lowmess" },
                                                                    { id: "macchiato", name: "Macchiato" },
                                                                    { id: "onepage-plus", name: "Onepage Plus" },
                                                                    { id: "professional", name: "Professional" },
                                                                    { id: "ats-friendly", name: "ATS Friendly" },
                                                                    { id: "stackoverflow", name: "Stackoverflow" },
                                                                    { id: "stackoverflowed", name: "Stackoverflowed" },
                                                                    { id: "straightforward", name: "Straightforward" },
                                                                    { id: "waterfall", name: "Waterfall" },
                                                                    { id: "raw", name: "Raw JSON" }
                                                                ].map((t) => (
                                                                    <option key={t.id} value={t.id}>
                                                                        {t.name}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>

                                                        <div className="flex items-center gap-2.5">
                                                            {prefetchedSession?.summaryData?.resume_json && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setEditJsonText(JSON.stringify(prefetchedSession?.summaryData?.resume_json || {}, null, 2));
                                                                            setEditJsonError(null);
                                                                            setIsEditingJson(true);
                                                                        }}
                                                                        className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-gray-755 dark:text-gray-305 hover:bg-gray-105 dark:hover:bg-gray-805 border border-gray-200 dark:border-gray-700 transition-colors rounded-xl shadow-sm"
                                                                    >
                                                                        <Edit3 size={15} className="text-blue-500" />
                                                                        <span>Edit JSON</span>
                                                                    </button>

                                                                    {selectedTemplate === "raw" ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={handleDownloadJson}
                                                                            className="flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-colors rounded-xl shadow-md shadow-blue-500/10 hover:shadow-blue-500/20"
                                                                        >
                                                                            <Download size={15} />
                                                                            <span>Download JSON</span>
                                                                        </button>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={handleInlineDownload}
                                                                            className="flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-colors rounded-xl shadow-md shadow-blue-500/10 hover:shadow-blue-500/20"
                                                                        >
                                                                            <Download size={15} />
                                                                            <span>Download PDF</span>
                                                                        </button>
                                                                    )}

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setShowDeleteConfirm(true)}
                                                                        className="flex items-center justify-center p-2 text-red-500 bg-red-50 hover:bg-red-100 hover:text-red-600 border border-red-200 transition-colors rounded-xl shadow-sm"
                                                                        title="Delete Resume"
                                                                    >
                                                                        <Trash2 size={18} />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Main viewer block */}
                                                    {!prefetchedSession?.summaryData?.resume_json ? (
                                                        <div className="text-center py-16 bg-gray-50/50 dark:bg-gray-900/10 border border-dashed border-gray-200 dark:border-gray-800 rounded-3xl text-gray-400 dark:text-gray-500 text-sm">
                                                            No structured resume data found.
                                                        </div>
                                                    ) : selectedTemplate === "raw" ? (
                                                        <div className="space-y-4">
                                                            <pre className="w-full text-xs font-mono bg-gray-50/80 dark:bg-darklight p-5 rounded-2xl border border-gray-100 dark:border-gray-850 overflow-auto max-h-[70vh] text-gray-700 dark:text-gray-250 whitespace-pre-wrap">
                                                                {JSON.stringify(prefetchedSession.summaryData.resume_json, null, 2)}
                                                            </pre>
                                                        </div>
                                                    ) : (
                                                        <div className="border border-gray-200 dark:border-gray-800/80 rounded-3xl overflow-hidden bg-white max-h-[85vh] overflow-y-auto p-4 md:p-6 shadow-inner">
                                                            <div ref={inlineResumeRef} className="origin-top transform scale-[0.95] w-full">
                                                                <ResumeRenderer
                                                                    data={(() => {
                                                                        try {
                                                                            return normalizeResume(prefetchedSession.summaryData.resume_json);
                                                                        } catch (e) {
                                                                            return null;
                                                                        }
                                                                    })()}
                                                                    templateId={selectedTemplate}
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                    {/* Template View Bottom Navigation */}
                                                    <div className="flex justify-between items-center pt-4 border-t border-gray-150 dark:border-gray-800/80 mt-4">
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowTemplates(false)}
                                                            className="flex items-center gap-1.5 px-4 py-2 border border-gray-300 dark:border-gray-700 hover:border-gray-400 text-gray-700 dark:text-gray-300 font-semibold rounded-xl text-xs transition-all cursor-pointer"
                                                        >
                                                            <span>&lt;</span>
                                                            <span>Back to Upload</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={async () => {
                                                                setupApi.clearCache?.();
                                                                await refreshSetupStatus();
                                                                toast.success("Resume setup completed!");
                                                                goToTab('aiprep');
                                                            }}
                                                            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl text-sm shadow-md shadow-blue-500/10 hover:shadow-blue-500/20 transition-all cursor-pointer"
                                                        >
                                                            <span>Complete Setup</span>
                                                            <ArrowRight className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                )}
                            </>
                        )}
                    </div>
                </main>
            </div>
            {viewResumeOpen && (
                <ViewModal
                    isOpen={true}
                    onClose={() => setViewResumeOpen(false)}
                    data={{
                        resume_json: prefetchedSession?.summaryData?.resume_json || {}
                    }}
                    title="View Resume"
                    onReupload={() => {
                        setViewResumeOpen(false);
                        setSetupStatus(prev => prev ? { ...prev, has_binary_resume: false } : null);
                        setShowTemplates(false);
                        setResumeFile(null);
                        setActiveTab('my-resume');
                    }}
                />
            )}

            {isResumeJsonModalOpen && (
                <Dialog open={isResumeJsonModalOpen} onOpenChange={setIsResumeJsonModalOpen}>
                    <DialogPrimitive.Portal>
                        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                        <DialogPrimitive.Content className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] max-w-[min(60rem,95vw)] w-full h-[90vh] flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl">
                            <DialogPrimitive.Close className="absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground z-10">
                                <X className="h-4 w-4 text-gray-500 hover:text-gray-750 dark:text-gray-400 dark:hover:text-gray-200" />
                                <span className="sr-only">Close</span>
                            </DialogPrimitive.Close>
                            {/* ── Header ── */}
                            <div className="pl-6 pr-12 pt-5 pb-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between shrink-0">
                                <div className="space-y-0.5">
                                    <div className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                        <FileJson className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                        Resume JSON
                                    </div>
                                    <div className="text-sm text-gray-400 dark:text-gray-500">
                                        View, edit, and copy your resume JSON for use with the Autofill Extension.
                                    </div>
                                </div>
                                <div className="flex items-center justify-center gap-2 w-full">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="flex items-center gap-1.5 h-8 font-semibold text-xs rounded-lg"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Upload className="w-3.5 h-3.5" />
                                        Upload JSON
                                    </Button>
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        onChange={handleFileUpload}
                                        accept=".json"
                                        className="hidden"
                                    />
                                </div>
                            </div>

                            {/* ── Body — grows to fill remaining height ── */}
                            <div className="flex-1 overflow-hidden flex flex-col px-6 py-5 gap-3 min-h-0">
                                {resumeJsonError && (
                                    <div className="p-3 text-xs bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/50 text-red-600 dark:text-red-400 rounded-lg shrink-0">
                                        {resumeJsonError}
                                    </div>
                                )}

                                <div className="flex-1 flex flex-col border border-blue-100 dark:border-blue-900 rounded-xl overflow-hidden bg-blue-50/20 dark:bg-gray-950/40 shadow-sm min-h-0">
                                    {resumeJsonText ? (
                                        <textarea
                                            value={resumeJsonText}
                                            onChange={(e) => setResumeJsonText(e.target.value)}
                                            className="flex-1 w-full h-full bg-transparent border-0 outline-none focus:ring-0 p-4 font-mono text-xs leading-6 text-gray-700 dark:text-gray-200 resize-none overflow-y-auto"
                                            spellCheck={false}
                                        />
                                    ) : (
                                        <div className="flex-1 flex flex-col items-center justify-center p-12 text-gray-400">
                                            <FileJson className="w-14 h-14 text-gray-300 dark:text-gray-600 mb-3" />
                                            <p className="text-base font-semibold text-gray-500">Resume JSON is not available yet.</p>
                                            <p className="text-sm text-gray-400 mt-1">Upload a JSON file or use the Setup Wizard to generate one.</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* ── Footer ── */}
                            <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-950/20 flex items-center justify-between gap-3 shrink-0">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-9 px-4 text-sm font-semibold rounded-lg"
                                    onClick={() => setIsResumeJsonModalOpen(false)}
                                >
                                    Close
                                </Button>

                                <div className="flex items-center justify-center gap-2 w-full">
                                    {resumeJsonText && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="flex items-center gap-1.5 h-9 px-4 text-sm font-semibold rounded-lg"
                                            onClick={() => {
                                                navigator.clipboard.writeText(resumeJsonText)
                                                    .then(() => toast.success("Resume JSON copied successfully."))
                                                    .catch(() => toast.error("Failed to copy JSON to clipboard."));
                                            }}
                                        >
                                            <Copy className="w-4 h-4" />
                                            Copy JSON
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-9 px-5 text-sm rounded-lg"
                                        disabled={isSavingResumeJson}
                                        onClick={handleSaveResumeJson}
                                    >
                                        {isSavingResumeJson ? "Saving..." : "Save Changes"}
                                    </Button>
                                </div>
                            </div>
                        </DialogPrimitive.Content>
                    </DialogPrimitive.Portal>
                </Dialog>
            )}

            {
                isJobClicksModalOpen && (
                    <Dialog open={isJobClicksModalOpen} onOpenChange={setIsJobClicksModalOpen}>
                        <DialogPrimitive.Portal>
                            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                            <DialogPrimitive.Content className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] max-w-[min(48rem,95vw)] w-full max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl">
                                <DialogPrimitive.Close className="absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground z-10">
                                    <X className="h-4 w-4 text-gray-500 hover:text-gray-750 dark:text-gray-400 dark:hover:text-gray-200" />
                                    <span className="sr-only">Close</span>
                                </DialogPrimitive.Close>
                                {/* ── Header ── */}
                                <div className="pl-6 pr-12 pt-5 pb-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
                                    <DialogPrimitive.Title className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                        <MousePointerClick className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                        Job Listings Tracking
                                    </DialogPrimitive.Title>
                                    <DialogPrimitive.Description className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                                        Jobs you&apos;ve clicked on from the Job Board.
                                    </DialogPrimitive.Description>
                                </div>

                                {/* ── Body ── */}
                                <div className="flex-1 overflow-y-auto min-h-0">
                                    {loadingJobClickDetails ? (
                                        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                            <Loader2 className="w-6 h-6 animate-spin mb-2" />
                                            <span className="text-sm">Loading...</span>
                                        </div>
                                    ) : jobClickDetailsError ? (
                                        <div className="p-6 text-sm text-red-500 text-center">{jobClickDetailsError}</div>
                                    ) : jobClickDetails.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                            <MousePointerClick className="w-10 h-10 text-gray-300 dark:text-gray-600 mb-2" />
                                            <p className="text-sm font-medium text-gray-500">No job clicks tracked yet.</p>
                                        </div>
                                    ) : (
                                        <table className="w-full text-sm">
                                            <thead className="sticky top-0 bg-gray-50 dark:bg-gray-950/60 border-b border-gray-100 dark:border-gray-800">
                                                <tr>
                                                    <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Job Title</th>
                                                    <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Company Name</th>
                                                    <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Activity</th>
                                                    <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Last Clicked At</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                                {jobClickDetails.map((row) => (
                                                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                                                        <td className="px-6 py-3 text-gray-800 dark:text-gray-200">{row.job_title || "—"}</td>
                                                        <td className="px-6 py-3 text-gray-600 dark:text-gray-400">{row.company_name || "—"}</td>
                                                        <td className="px-6 py-3 text-gray-800 dark:text-gray-200">{row.click_count} click{row.click_count === 1 ? "" : "s"}</td>
                                                        <td className="px-6 py-3 text-gray-500 dark:text-gray-400">
                                                            {row.last_clicked_at ? new Date(row.last_clicked_at.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(row.last_clicked_at) ? row.last_clicked_at : row.last_clicked_at.replace(" ", "T") + "Z").toLocaleString("en-US", {
                                                                month: "short",
                                                                day: "numeric",
                                                                year: "numeric",
                                                                hour: "2-digit",
                                                                minute: "2-digit",
                                                                hour12: true,
                                                            }) : "—"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </DialogPrimitive.Content>
                        </DialogPrimitive.Portal>
                    </Dialog>
                )}

            {/* Easy Apply Applications Modal */}
            {easyApplyPopupOpen && (
                <Dialog open={easyApplyPopupOpen} onOpenChange={setEasyApplyPopupOpen}>
                    <DialogPrimitive.Portal>
                        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                        <DialogPrimitive.Content className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] max-w-[min(48rem,95vw)] w-full max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl">
                            <DialogPrimitive.Close className="absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground z-10">
                                <X className="h-4 w-4 text-gray-500 hover:text-gray-750 dark:text-gray-400 dark:hover:text-gray-200" />
                                <span className="sr-only">Close</span>
                            </DialogPrimitive.Close>
                            {/* ── Header ── */}
                            <div className="pl-6 pr-12 pt-5 pb-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
                                <DialogPrimitive.Title className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                    <Zap className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                                    My Applications (Easy Apply)
                                    {!loadingEasyApply && easyApplyApplications && (
                                        <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-sm font-bold border border-emerald-200 dark:border-emerald-800">
                                            {easyApplyApplications.length} {easyApplyApplications.length === 1 ? 'Application' : 'Applications'}
                                        </span>
                                    )}
                                </DialogPrimitive.Title>
                                <DialogPrimitive.Description className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                                    Applications you&apos;ve submitted via Easy Apply.
                                </DialogPrimitive.Description>
                            </div>

                            {/* ── Body ── */}
                            <div className="flex-1 overflow-y-auto min-h-0">
                                {loadingEasyApply ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                        <Loader2 className="w-6 h-6 animate-spin mb-2" />
                                        <span className="text-sm">Loading...</span>
                                    </div>
                                ) : easyApplyError ? (
                                    <div className="p-6 text-sm text-red-500 text-center">{easyApplyError}</div>
                                ) : (!easyApplyApplications || easyApplyApplications.length === 0) ? (
                                    <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                        <Zap className="w-10 h-10 text-gray-300 dark:text-gray-600 mb-2" />
                                        <p className="text-sm font-medium text-gray-500">No easy apply applications yet.</p>
                                    </div>
                                ) : (
                                    <table className="w-full text-sm">
                                        <thead className="sticky top-0 bg-gray-50 dark:bg-gray-950/60 border-b border-gray-100 dark:border-gray-800">
                                            <tr>
                                                <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Company Name</th>
                                                <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Role</th>
                                                <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Date</th>
                                                <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-6 py-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                            {easyApplyApplications.map((row, idx) => (
                                                <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                                                    <td className="px-6 py-3 text-gray-800 dark:text-gray-200">{row.company_name || "—"}</td>
                                                    <td className="px-6 py-3 text-gray-600 dark:text-gray-400">{row.role || "—"}</td>
                                                    <td className="px-6 py-3 text-gray-500 dark:text-gray-400">{row.application_date || "—"}</td>
                                                    <td className="px-6 py-3 text-gray-800 dark:text-gray-200">
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-widest bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                                            {row.application_status || "—"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </DialogPrimitive.Content>
                    </DialogPrimitive.Portal>
                </Dialog>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm shadow-xl border border-gray-200 dark:border-gray-800 animate-in zoom-in-95 duration-200">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Resume</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">Are you sure you want to delete this resume?</p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700 dark:hover:bg-gray-700 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    setSetupStatus(prev => prev ? { ...prev, has_binary_resume: false } : null);
                                    setShowTemplates(false);
                                    setResumeFile(null);
                                    setShowDeleteConfirm(false);
                                }}
                                className="px-4 py-2 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-700 active:bg-red-800 shadow-md shadow-red-500/20 transition-colors"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
const PhaseCard = ({
    title, icon, color, completed, active, daysSince, durationDays, batchName, rating, company, date,
}: {
    title: string; icon: React.ReactNode; color: string; completed?: boolean; active?: boolean; daysSince?: number;
    durationDays?: number; batchName?: string; rating?: string; company?: string; date?: string;
}) => {
    // Highly simplified color mapping - just for the icon/line color
    const accentColor = active ? "text-blue-600 dark:text-blue-400" : "text-gray-400 dark:text-gray-500";
    const borderColor = active ? "border-blue-200 dark:border-blue-800" : "border-gray-100 dark:border-gray-800";

    return (
        <div className={`bg-white dark:bg-gray-800 border ${borderColor} rounded-xl p-3 shadow-sm transition-all duration-200`}>
            <div className="flex items-center gap-2.5 mb-3">
                <div className={`${accentColor}`}>{icon}</div>
                <h3 className="text-xs font-extrabold text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-tight">{title}</h3>
            </div>

            <div className="space-y-3">
                <div className="flex items-center h-5">
                    {active ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-widest bg-blue-500 text-white shadow-sm shadow-blue-500/20 animate-pulse">
                            Active Now
                        </span>
                    ) : completed ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-widest bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800">
                            Completed
                        </span>
                    ) : (
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-300 dark:text-gray-600">
                            Upcoming Step
                        </span>
                    )}
                </div>

                <div className="pt-2 border-t border-gray-50 dark:border-gray-700 space-y-1.5">
                    {daysSince !== undefined && daysSince !== null && (
                        <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{daysSince} days total</p>
                    )}
                    {durationDays !== undefined && durationDays !== null && (
                        <p className="text-xs font-bold text-gray-700 dark:text-gray-300">{durationDays} days duration</p>
                    )}
                    {date && (
                        <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                            <Calendar className="w-3 h-3" />
                            {date}
                        </p>
                    )}
                    {batchName && <p className="text-xs font-bold text-gray-600 dark:text-gray-400 truncate flex items-center gap-1.5">
                        <span className="text-blue-500"></span> {batchName}
                    </p>}
                    {company && (
                        <p className="text-xs font-extrabold text-blue-700 dark:text-blue-300 mt-2 p-2 bg-blue-50/50 dark:bg-blue-900/20 rounded-xl truncate flex items-center gap-1.5">
                            <span></span> {company}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};
