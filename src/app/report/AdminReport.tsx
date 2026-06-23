"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import {
    Chart as ChartJS,
    LineElement,
    PointElement,
    LinearScale,
    CategoryScale,
    Title,
    Tooltip,
    Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { doc, getDoc } from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart3 } from "lucide-react";
import SelectedUser from "./SelectedUser";
import EmailSearchDropdown from "./EmailSearchDropdown";
import ParameterDropdown from "./ParameterDropdown";
import { db } from "../utils/init-firebase";
import ChartExportMenu from "./_components/ChartExportMenu";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Title, Tooltip, Legend);

// Skeleton Component
const ChartSkeleton = () => (
    <div className="space-y-8">
        {[1, 2, 3].map((i) => (
            <motion.div
                key={i}
                initial={{ opacity: 0.6 }}
                animate={{ opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6"
            >
                <div className="h-6 bg-zinc-700/50 rounded w-48 mb-4" />
                <div className="h-[40vh] bg-zinc-700/50 rounded" />
            </motion.div>
        ))}
    </div>
);

export default function AdminReport() {
    const [allData, setAllData] = useState<Record<string, Record<string, number>>>({});
    const [selectedEmail, setSelectedEmail] = useState("");
    const [selectedParam, setSelectedParam] = useState("");
    const [dataLoaded, setDataLoaded] = useState(false);

    const highChartRef = useRef<HTMLDivElement>(null);
    const midChartRef = useRef<HTMLDivElement>(null);
    const lowChartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const fetchData = async () => {
            const docRef = doc(db, "Monthly_Data", "Monthly_User_Performance");
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const rawData = docSnap.data() as Record<string, Record<string, number>>;
                const cleaned: typeof rawData = {};
                for (const [user, values] of Object.entries(rawData)) {
                    const nonZero = Object.fromEntries(
                        Object.entries(values).filter(([, v]) => v > 0 && typeof v === "number" && !isNaN(v))
                    );
                    if (Object.keys(nonZero).length) cleaned[user] = nonZero;
                }
                setAllData(cleaned);
            }
            setDataLoaded(true);
        };
        fetchData();
    }, []);

    useEffect(() => {
        const storedEmail = sessionStorage.getItem("selectedEmail");
        const storedParam = sessionStorage.getItem("selectedParam");
        if (storedEmail) setSelectedEmail(storedEmail);
        if (storedParam) setSelectedParam(storedParam);
    }, []);

    // Calculate overall statistics once when the selected parameter changes
    const overallStats = useMemo(() => {
        if (!selectedParam || !Object.keys(allData).length) return null;

        const users = Object.entries(allData)
            .filter(([, vals]) => vals[selectedParam] > 0)
            .map(([email, vals]) => ({ email, value: vals[selectedParam] }))
            .filter((u) => typeof u.value === "number" && !isNaN(u.value));

        if (users.length < 1) return null;

        const allSorted = [...users].sort((a, b) => a.value - b.value);
        const overallAvg = users.reduce((sum, u) => sum + u.value, 0) / users.length;
        const overallMin = allSorted[0].value;
        const overallMax = allSorted[allSorted.length - 1].value;

        return {
            users,
            overallAvg,
            overallMin,
            overallMax,
            overallTopPerformer: allSorted[allSorted.length - 1],
            overallBottomPerformer: allSorted[0],
        };
    }, [allData, selectedParam]);

    const getTierData = (tier: "low" | "mid" | "high") => {
        if (!overallStats) return null;

        const { users, overallMin, overallMax, overallAvg } = overallStats;
        const normalize = (val: number) => (overallMin === overallMax ? 100 : ((val - overallMin) / (overallMax - overallMin)) * 100);

        const sorted = users
            .map((u) => ({ ...u, norm: normalize(u.value) }))
            .filter((u) =>
                tier === "low" ? u.norm < 33 :
                    tier === "mid" ? u.norm >= 33 && u.norm < 66 :
                        u.norm >= 66
            )
            .sort((a, b) => a.value - b.value);

        if (!sorted.length) return null;

        const tierMin = sorted[0].value;
        const tierMax = sorted[sorted.length - 1].value;
        const tierAvg = sorted.reduce((sum, u) => sum + u.value, 0) / sorted.length;

        const tierColors = {
            low: { main: "rgb(239, 68, 68)", mainBg: "rgba(239, 68, 68, 0.2)", avg: "rgb(251, 146, 60)" },
            mid: { main: "rgb(251, 146, 60)", mainBg: "rgba(251, 146, 60, 0.2)", avg: "rgb(59, 130, 246)" },
            high: { main: "rgb(34, 197, 94)", mainBg: "rgba(34, 197, 94, 0.2)", avg: "rgb(59, 130, 246)" },
        };

        return {
            labels: sorted.map((u) => u.email),
            datasets: [
                {
                    label: `${tier.toUpperCase()} Tier Performance`,
                    data: sorted.map((u) => u.value),
                    borderColor: tierColors[tier].main,
                    backgroundColor: tierColors[tier].mainBg,
                    fill: true, tension: 0.4, pointRadius: 5, pointHoverRadius: 7,
                    pointBackgroundColor: tierColors[tier].main, pointBorderColor: "rgba(255, 255, 255, 0.9)",
                    pointBorderWidth: 2, borderWidth: 3,
                },
                {
                    label: `${tier.toUpperCase()} Tier Average (${tierAvg.toFixed(1)})`,
                    data: sorted.map(() => tierAvg),
                    borderColor: tierColors[tier].avg,
                    backgroundColor: "transparent", fill: false, tension: 0,
                    pointRadius: 0, borderWidth: 2, borderDash: [5, 5],
                },
                {
                    label: `Overall Average (${overallAvg.toFixed(1)})`,
                    data: sorted.map(() => overallAvg),
                    borderColor: "rgba(156, 163, 175, 0.8)",
                    backgroundColor: "transparent", fill: false, tension: 0,
                    pointRadius: 0, borderWidth: 2, borderDash: [10, 5],
                },
            ],
            stats: {
                tierAvg: tierAvg.toFixed(1),
                userCount: sorted.length,
                tierMin: tierMin.toFixed(1),
                tierMax: tierMax.toFixed(1),
            }
        };
    };

    const renderChart = (tier: "low" | "mid" | "high") => {
        const chartData = getTierData(tier);
        if (!chartData) return null;

        const tierColors = { low: "text-red-500", mid: "text-orange-500", high: "text-green-500" };
        const chartId = `chart-${tier}`;
        const chartRef = tier === "high" ? highChartRef : tier === "mid" ? midChartRef : lowChartRef;
        const exportData = chartData.labels.map((email, index) => ({
            email,
            [selectedParam]: chartData.datasets[0].data[index],
            tier: tier.toUpperCase(),
        }));

        return (
            <motion.div
                key={tier}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="mb-8"
            >
                <motion.div
                    ref={chartRef}
                    id={chartId}
                    whileHover={{ scale: 1.005 }}
                    transition={{ duration: 0.2 }}
                    className="relative bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6 group"
                    style={{ height: "50vh" }}
                >
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                                <BarChart3 className="w-5 h-5 text-zinc-400" />
                                <h3 className="text-white text-lg font-semibold">
                                    {tier.toUpperCase()} Tier: <span className={tierColors[tier]}>{selectedParam}</span>
                                </h3>
                            </div>
                            <div className="flex gap-4 text-xs text-zinc-400">
                                <span className="flex items-center gap-1">
                                    <span className="text-zinc-500">Users:</span>
                                    <span className="text-zinc-300 font-semibold">{chartData.stats.userCount}</span>
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="text-zinc-500">Tier Avg:</span>
                                    <span className="text-blue-400 font-semibold">{chartData.stats.tierAvg}</span>
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="text-zinc-500">Tier Range:</span>
                                    <span className="text-zinc-300 font-semibold">{chartData.stats.tierMin} - {chartData.stats.tierMax}</span>
                                </span>
                            </div>
                        </div>
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <ChartExportMenu
                                title={`${tier}-tier-${selectedParam}`}
                                chartRef={chartRef as React.RefObject<HTMLElement>}
                                data={exportData}
                                filename={`${tier}-tier-${selectedParam}`}
                            />
                        </div>
                    </div>
                    <div style={{ height: "calc(100% - 3rem)" }}>
                        <Line data={chartData} options={{
                            responsive: true, maintainAspectRatio: false,
                            plugins: {
                                legend: { position: "top", labels: { color: "rgba(255, 255, 255, 0.8)", font: { size: 12 }, padding: 15 } },
                                tooltip: {
                                    backgroundColor: "rgba(0, 0, 0, 0.9)", titleColor: "rgba(255, 255, 255, 0.95)",
                                    bodyColor: "rgba(255, 255, 255, 0.95)", borderColor: "rgba(255, 255, 255, 0.1)",
                                    borderWidth: 1, padding: 12, displayColors: true,
                                    titleFont: { size: 13, weight: 'bold' }, bodyFont: { size: 12 },
                                },
                            },
                            scales: {
                                x: {
                                    grid: { color: "rgba(255, 255, 255, 0.05)", drawTicks: false },
                                    ticks: { color: "rgba(255, 255, 255, 0.6)", font: { size: 11 }, padding: 8 },
                                    border: { color: "rgba(255, 255, 255, 0.1)" },
                                },
                                y: {
                                    beginAtZero: true, grid: { color: "rgba(255, 255, 255, 0.05)", drawTicks: false },
                                    ticks: { color: "rgba(255, 255, 255, 0.6)", font: { size: 11 }, padding: 8, precision: 0 },
                                    border: { color: "rgba(255, 255, 255, 0.1)" },
                                },
                            },
                        }} />
                    </div>
                </motion.div>
            </motion.div>
        );
    };

    return (
        <div className="w-full relative z-0">
            <div className="h-[92vh] w-full overflow-y-auto px-12 py-6 scrollbar-none">
                <div className="max-w-7xl mx-auto">
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                        className="flex justify-between items-center mb-6"
                    >

                        <div className="flex gap-3">
                            <ParameterDropdown allData={allData} selectedEmail={selectedEmail} selectedParam={selectedParam} setSelectedParam={setSelectedParam} />
                            <EmailSearchDropdown emails={Object.keys(allData)} selectedEmail={selectedEmail} setSelectedEmail={setSelectedEmail} />
                        </div>
                    </motion.div>

                    {/* MOVED: Overall Stats Cards */}
                    {selectedParam && overallStats && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, delay: 0.1 }}
                            className="grid grid-cols-2 gap-3 mb-6"
                        >
                            <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                                <p className="text-xs text-zinc-500 mb-1">Overall Top Performer</p>
                                <p className="text-sm text-green-400 font-semibold truncate" title={overallStats.overallTopPerformer.email}>
                                    {overallStats.overallTopPerformer.email}
                                </p>
                                <p className="text-xs text-zinc-400 mt-1">Score: {overallStats.overallTopPerformer.value.toFixed(1)}</p>
                            </div>
                            <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                                <p className="text-xs text-zinc-500 mb-1">Overall Bottom Performer</p>
                                <p className="text-sm text-red-400 font-semibold truncate" title={overallStats.overallBottomPerformer.email}>
                                    {overallStats.overallBottomPerformer.email}
                                </p>
                                <p className="text-xs text-zinc-400 mt-1">Score: {overallStats.overallBottomPerformer.value.toFixed(1)}</p>
                            </div>
                        </motion.div>
                    )}

                    <AnimatePresence mode="wait">
                        {selectedEmail ? (
                            <motion.div
                                key="selected-user"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                transition={{ duration: 0.4 }}
                            >
                                <SelectedUser email={selectedEmail} selectedParam={selectedParam} />
                            </motion.div>
                        ) : !dataLoaded ? (
                            <motion.div key="skeleton" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                <ChartSkeleton />
                            </motion.div>
                        ) : selectedParam ? (
                            <motion.div key="charts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                                {["high", "mid", "low"].map((tier) => renderChart(tier as "low" | "mid" | "high")).filter(Boolean)}
                            </motion.div>
                        ) : (
                            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                className="text-center mt-16 text-zinc-500 bg-zinc-800/50 border border-zinc-700/50 rounded-xl py-16">
                                <BarChart3 className="w-16 h-16 mx-auto mb-4 text-zinc-600" />
                                <p className="text-lg">Select a parameter to view the charts</p>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}