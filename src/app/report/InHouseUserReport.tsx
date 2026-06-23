"use client";

import { useEffect, useRef, useState } from "react";
import { doc, getDoc, DocumentData } from "firebase/firestore";
import { Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Title, Tooltip, Legend } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { motion, AnimatePresence } from "framer-motion";
import { BarChart3, TrendingUp } from "lucide-react";
import { db } from "../utils/init-firebase";
import ChartExportMenu from "./_components/ChartExportMenu";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Title, Tooltip, Legend);


export default function FirestoreDocument() {
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [data, setData] = useState<DocumentData | null>(null);
    const [userPerformance, setUserPerformance] = useState<DocumentData | null>(null);
    const [selectedKey, setSelectedKey] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(true);

    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [animateDropdown, setAnimateDropdown] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [popupMessage, setPopupMessage] = useState("");
    const [showPopup, setShowPopup] = useState(false);
    const popupTimeoutRef = useRef<NodeJS.Timeout | null>(null);


    useEffect(() => {
        const storedUserEmail = sessionStorage.getItem("userEmail");
        if (storedUserEmail) setUserEmail(storedUserEmail);
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const docRef = doc(db, "Monthly_Data", "Highest_value_Parameters");
            const docSnap = await getDoc(docRef);

            if (docSnap.exists()) {
                const fetchedData = docSnap.data();
                setData(fetchedData);
            }

            if (userEmail) {
                const userDocRef = doc(db, "Monthly_Data", "Monthly_User_Performance");
                const userDocSnap = await getDoc(userDocRef);

                if (userDocSnap.exists()) {
                    const performanceData = userDocSnap.data()[userEmail];
                    setUserPerformance(performanceData);
                }
            }
        } catch (error) {
            console.error("Error fetching data: ", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (userEmail) {
            fetchData();
        }
    }, [userEmail]);

    useEffect(() => {
        if (data && userPerformance) {
            const validKeys = Object.keys(data).filter(
                key => Array.isArray(data[key]) && userPerformance[key] !== 0
            );
            if (validKeys.length > 0) {
                setSelectedKey(validKeys[0]);
            }
        }
    }, [data, userPerformance]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (!data || !selectedKey || !userPerformance) return;

        const values = data[selectedKey];
        if (!Array.isArray(values)) return;

        const uniqueValues = [...new Set(values.filter((val: number) => val !== 0))].sort((a, b) => a - b);
        if (uniqueValues.length === 0) return;

        const topPerformer = uniqueValues[uniqueValues.length - 1];
        const myPerformance = userPerformance[selectedKey];

        if (myPerformance !== null && myPerformance !== undefined) {
            if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);

            const top10Threshold = topPerformer * 0.9;
            const bottom10Threshold = topPerformer * 0.1;

            setShowPopup(false);
            setPopupMessage("");
            if (myPerformance >= top10Threshold) {
                setPopupMessage("You are in the top 10% performers!");
                setShowPopup(true);
            } else if (myPerformance <= bottom10Threshold) {
                setPopupMessage("You are in the bottom 10% performers!");
                setShowPopup(true);
            }
        }
    }, [selectedKey, data, userPerformance]);


    const getChartData = () => {
        if (!data || !selectedKey || !Array.isArray(data[selectedKey])) return null;

        const uniqueValues = [...new Set((data[selectedKey] as number[]).filter((val) => val !== 0))].sort((a, b) => a - b);

        if (uniqueValues.length === 0) return null;

        const topPerformer = uniqueValues[uniqueValues.length - 1];
        const bottomPerformer = uniqueValues[0];
        const myPerformance = userPerformance ? userPerformance[selectedKey] : null;

        const mean = uniqueValues.reduce((a, b) => a + b, 0) / uniqueValues.length;
        const median = uniqueValues[Math.floor(uniqueValues.length / 2)];
        const sd = Math.sqrt(uniqueValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / uniqueValues.length);
        const threshold = sd * 0.4;

        const importantPointsMap = new Map<number, string>();
        importantPointsMap.set(topPerformer, "Top Performer");
        importantPointsMap.set(bottomPerformer, "Bottom Performer");
        if (myPerformance !== null && myPerformance > 0) {
            importantPointsMap.set(myPerformance, "My Performance");
        }

        const clusteredValues: number[] = [];
        const labels: string[] = [];
        const pointRadius: number[] = [];

        const addedPoints = new Set<number>();
        let lastAddedValue: number | null = null;

        for (const [value, label] of importantPointsMap.entries()) {
            clusteredValues.push(value);
            labels.push(label);
            pointRadius.push(8);
            addedPoints.add(value);
        }

        uniqueValues.forEach((value) => {
            if (addedPoints.has(value)) return;

            if (lastAddedValue === null || Math.abs(value - lastAddedValue) > threshold) {
                clusteredValues.push(value);
                labels.push("");
                pointRadius.push(3);
                lastAddedValue = value;
            }
        });

        const combined = clusteredValues.map((val, i) => ({
            value: val,
            label: labels[i],
            radius: pointRadius[i],
        })).sort((a, b) => a.value - b.value);

        // Create datasets
        const datasets = [
            // Main performance area
            {
                label: "Performance Distribution",
                data: combined.map(d => d.value),
                borderColor: "#3b82f6",
                backgroundColor: "rgba(59, 130, 246, 0.2)",
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: combined.map(d => {
                    if (d.label === "My Performance") return "#10b981";
                    if (d.label === "Top Performer") return "#22c55e";
                    if (d.label === "Bottom Performer") return "#ef4444";
                    return "#3b82f6";
                }),
                pointBorderColor: "#fff",
                pointBorderWidth: 2,
                pointRadius: combined.map(d => d.radius),
                pointHoverRadius: 10,
            },
            // Average line
            {
                label: `Average (${mean.toFixed(1)})`,
                data: combined.map(() => mean),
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
                data: combined.map(() => median),
                borderColor: "rgba(139, 92, 246, 0.8)",
                backgroundColor: "transparent",
                fill: false,
                tension: 0,
                pointRadius: 0,
                borderWidth: 2,
                borderDash: [10, 5],
            },
        ];

        return {
            labels: combined.map(d => d.label),
            datasets,
            stats: {
                mean: mean.toFixed(1),
                median: median.toFixed(1),
                topPerformer: topPerformer.toFixed(1),
                bottomPerformer: bottomPerformer.toFixed(1),
                myPerformance: myPerformance !== null ? myPerformance.toFixed(1) : "N/A",
                totalUsers: uniqueValues.length,
                myRank: myPerformance !== null
                    ? uniqueValues.filter(v => v >= myPerformance).length
                    : null,
            }
        };
    };

    const currentDate = new Date();
    const currentMonth = currentDate.toLocaleString('default', { month: 'long' });
    const today = currentDate.toLocaleDateString();

    const chartRef = useRef<HTMLDivElement>(null);

    if (loading || !data || !userPerformance) {
        return (
            <div className="w-full min-h-screen relative top-[10vh] flex items-center justify-center">
                <div className="text-center">
                    <motion.div
                        initial={{ opacity: 0.6 }}
                        animate={{ opacity: [0.6, 1, 0.6] }}
                        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    >
                        <div className="w-16 h-16 border-4 border-zinc-600 border-t-blue-500 rounded-full mx-auto mb-4 animate-spin" />
                        <p className="text-zinc-300 text-lg">Loading analytics...</p>
                        <p className="text-zinc-500 text-sm mt-2">Analyzing performance data...</p>
                    </motion.div>
                </div>
            </div>
        );
    }

    const options = Object.keys(data).filter(
        key => Array.isArray(data[key]) && userPerformance[key] !== 0
    );

    const chartData = getChartData();
    const exportData = chartData ? chartData.datasets[0].data.map((value, index) => ({
        label: chartData.labels[index],
        value,
        parameter: selectedKey
    })) : [];


    return (
        <div className="w-full min-h-screen relative top-[10vh] z-0">
            <AnimatePresence>
                {showPopup && (
                    <motion.div
                        initial={{ opacity: 0, x: 100 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 100 }}
                        transition={{ duration: 0.3 }}
                        className={`fixed top-[12vh] right-4 ${
                            popupMessage.includes('bottom 10%')
                                ? 'bg-red-500/90'
                                : 'bg-blue-500/90'
                        } backdrop-blur text-white px-4 py-3 rounded-lg border ${
                            popupMessage.includes('bottom 10%')
                                ? 'border-red-400/30'
                                : 'border-blue-400/30'
                        } w-64 text-center z-50 shadow-xl`}
                    >
                        {popupMessage}
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="h-[80vh] w-full overflow-y-auto px-8 py-6 scrollbar-none">
                <div className="max-w-7xl mx-auto">

                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                        className="flex justify-between items-center mb-6"
                    >
                        <div className="flex items-center gap-3">
                            <BarChart3 className="w-8 h-8 text-blue-400" />
                            <h1 className="text-3xl font-bold text-white">
                                Performance Report
                            </h1>
                        </div>

                        <div ref={dropdownRef} className="relative min-w-[250px]">
                            <motion.button
                                onClick={() => {
                                    if (!dropdownOpen) {
                                        setShowDropdown(true);
                                        setTimeout(() => {
                                            setDropdownOpen(true);
                                            setAnimateDropdown(true);
                                        }, 10);
                                    } else {
                                        setAnimateDropdown(false);
                                        setTimeout(() => {
                                            setDropdownOpen(false);
                                            setShowDropdown(false);
                                        }, 200);
                                    }
                                }}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-white text-left flex justify-between items-center hover:bg-zinc-700 transition-colors"
                            >
                                <span>{selectedKey}</span>
                                <span className="text-zinc-400">▾</span>
                            </motion.button>

                            {showDropdown && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: animateDropdown ? 1 : 0, y: animateDropdown ? 0 : -10 }}
                                    transition={{ duration: 0.2 }}
                                    className="absolute top-full left-1/2 transform -translate-x-1/2 mt-2 w-full bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-lg shadow-xl z-50 overflow-hidden"
                                >
                                    {options.map((option) => (
                                        <DropdownItem
                                            key={option}
                                            label={option}
                                            selected={selectedKey === option}
                                            onClick={() => {
                                                if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
                                                setShowPopup(false);
                                                setPopupMessage("");
                                                setSelectedKey(option);
                                                setAnimateDropdown(false);
                                                setTimeout(() => {
                                                    setDropdownOpen(false);
                                                    setShowDropdown(false);
                                                }, 200);
                                            }}
                                        />
                                    ))}
                                </motion.div>
                            )}
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                        className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl px-6 py-4 mb-6"
                    >
                        <p className="text-zinc-300">
                            Report of <span className="text-blue-400 font-semibold">{selectedKey}</span> for {currentMonth} Till {today}
                        </p>
                    </motion.div>

                    {selectedKey && chartData && (
                        <motion.div
                            ref={chartRef}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
                            className="relative bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-6 group"
                            style={{ height: "70vh" }}
                        >
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <TrendingUp className="w-5 h-5 text-blue-400" />
                                        <h3 className="text-lg font-semibold text-zinc-100">Performance Distribution</h3>
                                    </div>
                                    <div className="flex gap-4 text-xs text-zinc-400">
                                        <span className="flex items-center gap-1">
                                            <span className="text-zinc-500">Total Users:</span>
                                            <span className="text-zinc-300 font-semibold">{chartData.stats.totalUsers}</span>
                                        </span>
                                        {chartData.stats.myRank && (
                                            <span className="flex items-center gap-1">
                                                <span className="text-zinc-500">My Rank:</span>
                                                <span className="text-green-400 font-semibold">#{chartData.stats.myRank}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                    <ChartExportMenu
                                        title={`performance-${selectedKey}`}
                                        chartRef={chartRef as React.RefObject<HTMLElement>}
                                        data={exportData}
                                        filename={`performance-${selectedKey}`}
                                    />
                                </div>
                            </div>

                            {/* Stats Cards */}
                            <div className="grid grid-cols-4 gap-3 mb-4">
                                <div className="bg-zinc-900/50 border border-zinc-700/30 rounded-lg p-3">
                                    <p className="text-xs text-zinc-500 mb-1">My Score</p>
                                    <p className="text-lg text-green-400 font-bold">{chartData.stats.myPerformance}</p>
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
                                                    text: selectedKey,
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
                    )}
                </div>
            </div>
        </div>
    );
}

// Dropdown item component
function DropdownItem({
    label,
    selected,
    onClick,
}: {
    label: string;
    selected: boolean;
    onClick: () => void;
}) {
    const [hover, setHover] = useState(false);

    return (
        <motion.div
            onClick={onClick}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            whileHover={{ x: 4 }}
            className={`px-3 py-2.5 cursor-pointer transition-colors ${
                hover
                    ? "bg-zinc-700"
                    : selected
                        ? "bg-zinc-800"
                        : "bg-transparent"
            } ${
                selected ? "text-blue-400 font-semibold" : "text-zinc-300"
            }`}
        >
            {label}
        </motion.div>
    );
}
