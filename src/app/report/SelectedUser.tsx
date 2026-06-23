"use client";

import { useEffect, useState, useRef } from "react";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { Line } from "react-chartjs-2";
import { motion } from "framer-motion";
import { TrendingUp, User } from "lucide-react";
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
import ChartExportMenu from "./_components/ChartExportMenu";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Title, Tooltip, Legend);

const db = getFirestore();

interface SelectedUserProps {
    email: string;
    selectedParam: string;
}

interface HighestValueParams {
    [param: string]: number[];
}

interface UserPerformanceData {
    [param: string]: number;
}

const SelectedUser: React.FC<SelectedUserProps> = ({ email, selectedParam }) => {
    const [data, setData] = useState<HighestValueParams | null>(null);
    const [userPerformance, setUserPerformance] = useState<UserPerformanceData | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            const highestRef = doc(db, "Monthly_Data", "Highest_value_Parameters");
            const userRef = doc(db, "Monthly_Data", "Monthly_User_Performance");

            const [highSnap, userSnap] = await Promise.all([getDoc(highestRef), getDoc(userRef)]);

            if (highSnap.exists()) setData(highSnap.data() as HighestValueParams);

            if (userSnap.exists()) {
                const users = userSnap.data() as Record<string, UserPerformanceData>;
                if (users[email]) setUserPerformance(users[email]);
            }
        };

        fetchData();
    }, [email]);

    const getChartData = () => {
        if (!data || !userPerformance || !Array.isArray(data[selectedParam])) return null;

        const rawValues = data[selectedParam].filter((v: number) => typeof v === "number" && v > 0 && !isNaN(v));
        const values = [...new Set(rawValues)].sort((a, b) => a - b);
        if (!values.length) return null;

        const topValue = values[values.length - 1];
        const userValue = userPerformance[selectedParam];

        const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
        const stdDev = Math.sqrt(values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length);
        const threshold = stdDev * 0.4;

        const importantPoints = new Map<number, string>();
        if (typeof topValue === "number") importantPoints.set(topValue, "Top Performer");
        if (typeof userValue === "number" && userValue > 0 && !isNaN(userValue)) {
            importantPoints.set(userValue, email);
        }

        const clustered: { value: number; label: string; radius: number }[] = [];
        const added = new Set<number>();
        let lastAdded: number | null = null;

        for (const [val, label] of importantPoints.entries()) {
            if (typeof val === "number" && !isNaN(val)) {
                clustered.push({ value: val, label, radius: 7 });
                added.add(val);
            }
        }

        values.forEach((val) => {
            if (added.has(val)) return;
            if (lastAdded === null || Math.abs(val - lastAdded) > threshold) {
                clustered.push({ value: val, label: "", radius: 3 });
                lastAdded = val;
            }
        });

        const finalData = clustered.filter(d => typeof d.value === "number" && !isNaN(d.value)).sort((a, b) => a.value - b.value);

        const median = values[Math.floor(values.length / 2)];

        return {
            labels: finalData.map((d) => d.label),
            datasets: [
                // Main performance area
                {
                    label: "Performance Distribution",
                    data: finalData.map((d) => d.value),
                    borderColor: "#3b82f6",
                    backgroundColor: "rgba(59, 130, 246, 0.2)",
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: finalData.map((d) => d.radius),
                    pointBackgroundColor: finalData.map(d => {
                        if (d.label === email) return "#10b981";
                        if (d.label === "Top Performer") return "#22c55e";
                        return "#3b82f6";
                    }),
                    pointBorderColor: "#fff",
                    pointBorderWidth: 2,
                    pointHoverRadius: 10,
                },
                // Average line
                {
                    label: `Average (${mean.toFixed(1)})`,
                    data: finalData.map(() => mean),
                    borderColor: "rgba(251, 146, 60, 0.8)",
                    backgroundColor: "transparent",
                    fill: false,
                    tension: 0,
                    pointRadius: 0,
                    borderWidth: 2,
                    borderDash: [5, 5],
                },
                // Median line
                {
                    label: `Median (${median.toFixed(1)})`,
                    data: finalData.map(() => median),
                    borderColor: "rgba(139, 92, 246, 0.8)",
                    backgroundColor: "transparent",
                    fill: false,
                    tension: 0,
                    pointRadius: 0,
                    borderWidth: 2,
                    borderDash: [10, 5],
                },
            ],
            stats: {
                mean: mean.toFixed(1),
                median: median.toFixed(1),
                topPerformer: topValue.toFixed(1),
                userValue: userValue !== null && userValue > 0 ? userValue.toFixed(1) : "N/A",
                totalUsers: values.length,
                userRank: userValue !== null && userValue > 0
                    ? values.filter(v => v >= userValue).length
                    : null,
            }
        };
    };

    const chartRef = useRef<HTMLDivElement>(null);
    const chartData = getChartData();

    // Convert chart data to exportable format
    const exportData = chartData ? chartData.datasets[0].data.map((value, index) => ({
        label: chartData.labels[index],
        value,
        parameter: selectedParam,
        email: email
    })) : [];

    if (!data || !userPerformance || !chartData) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center mt-16 text-zinc-500 bg-zinc-800/50 border border-zinc-700/50 rounded-xl py-16"
            >
                <User className="w-16 h-16 mx-auto mb-4 text-zinc-600" />
                <p className="text-lg">Select a Parameter for Results...</p>
            </motion.div>
        );
    }

    return (
        <motion.div
            ref={chartRef}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="relative bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6 group"
            style={{ height: "70vh" }}
        >
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-blue-400" />
                        <h3 className="text-lg font-semibold text-zinc-100">
                            Performance Curve: <span className="text-blue-400">{selectedParam}</span>
                        </h3>
                    </div>
                    <div className="flex gap-4 text-xs text-zinc-400">
                        <span className="flex items-center gap-1">
                            <span className="text-zinc-500">Total Users:</span>
                            <span className="text-zinc-300 font-semibold">{chartData.stats.totalUsers}</span>
                        </span>
                        {chartData.stats.userRank && (
                            <span className="flex items-center gap-1">
                                <span className="text-zinc-500">User Rank:</span>
                                <span className="text-green-400 font-semibold">#{chartData.stats.userRank}</span>
                            </span>
                        )}
                    </div>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <ChartExportMenu
                        title={`${email}-${selectedParam}`}
                        chartRef={chartRef as React.RefObject<HTMLElement>}
                        data={exportData}
                        filename={`${email}-${selectedParam}`}
                    />
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-4 gap-3 mb-4">
                <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                    <p className="text-xs text-zinc-500 mb-1">User Score</p>
                    <p className="text-lg text-green-400 font-bold">{chartData.stats.userValue}</p>
                </div>
                <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                    <p className="text-xs text-zinc-500 mb-1">Average</p>
                    <p className="text-lg text-orange-400 font-bold">{chartData.stats.mean}</p>
                </div>
                <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                    <p className="text-xs text-zinc-500 mb-1">Median</p>
                    <p className="text-lg text-purple-400 font-bold">{chartData.stats.median}</p>
                </div>
                <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                    <p className="text-xs text-zinc-500 mb-1">Top Score</p>
                    <p className="text-lg text-green-500 font-bold">{chartData.stats.topPerformer}</p>
                </div>
            </div>

            <div style={{ height: "calc(100% - 12rem)" }}>
                <Line
                    data={chartData}
                    options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: "top",
                                labels: {
                                    color: "rgba(255, 255, 255, 0.8)",
                                    font: { size: 12 },
                                    padding: 15,
                                },
                            },
                            tooltip: {
                                backgroundColor: "rgba(0, 0, 0, 0.9)",
                                titleColor: "rgba(255, 255, 255, 0.95)",
                                bodyColor: "rgba(255, 255, 255, 0.95)",
                                borderColor: "rgba(255, 255, 255, 0.1)",
                                borderWidth: 1,
                                padding: 12,
                                displayColors: true,
                                titleFont: { size: 13, weight: 'bold' },
                                bodyFont: { size: 12 },
                            },
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                grid: {
                                    color: "rgba(255, 255, 255, 0.05)",
                                    drawTicks: false,
                                },
                                ticks: {
                                    color: "rgba(255, 255, 255, 0.6)",
                                    font: { size: 11 },
                                    padding: 8,
                                    precision: 0,
                                },
                                border: {
                                    color: "rgba(255, 255, 255, 0.1)",
                                },
                                title: {
                                    display: true,
                                    text: selectedParam,
                                    color: "rgba(255, 255, 255, 0.8)",
                                    font: { size: 12 },
                                },
                            },
                            x: {
                                grid: {
                                    color: "rgba(255, 255, 255, 0.05)",
                                    drawTicks: false,
                                },
                                ticks: {
                                    color: "rgba(255, 255, 255, 0.6)",
                                    font: { size: 11 },
                                    padding: 8,
                                },
                                border: {
                                    color: "rgba(255, 255, 255, 0.1)",
                                },
                            },
                        },
                    }}
                />
            </div>
        </motion.div>
    );
};

export default SelectedUser;