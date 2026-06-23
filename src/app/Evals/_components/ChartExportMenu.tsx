"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  MoreHorizontal,
  Copy,
  Image,
  FileSpreadsheet,
  Check,
} from "lucide-react";
import * as XLSX from "xlsx";

interface ChartExportMenuProps {
  title?: string;
  chartRef: React.RefObject<HTMLElement>;
  data: object[];
  filename?: string;
}

export default function ChartExportMenu({
  title = "Chart",
  chartRef,
  data,
  filename,
}: ChartExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null); // Includes button + dropdown
  const dropdownRef = useRef<HTMLDivElement>(null); // Only dropdown
  const safeName = (filename || title).replace(/\s+/g, "_").toLowerCase();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    if (open) {
      window.addEventListener("click", handleClickOutside);
    }
    return () => window.removeEventListener("click", handleClickOutside);
  }, [open]);

  const flashCopied = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setOpen(false);
  };

  const handleCopyData = async () => {
    try {
      const csv = convertToCSV(data);
      await navigator.clipboard.writeText(csv);
      flashCopied();
    } catch (e) {
      console.error("Copy data failed:", e);
    }
  };

  const handleCopyImage = async () => {
    try {
      if (chartRef.current) {
        if (dropdownRef.current) dropdownRef.current.style.visibility = "hidden";
        await new Promise((r) => setTimeout(r, 50));

        const html2canvas = await import("html2canvas").then((mod) => mod.default);
        const canvas = await html2canvas(chartRef.current, {
          backgroundColor: "#27272a",
          scale: 2,
          useCORS: true,
        });

        if (dropdownRef.current) dropdownRef.current.style.visibility = "visible";

        canvas.toBlob((blob) => {
          if (blob) {
            navigator.clipboard.write([
              new ClipboardItem({ "image/png": blob }),
            ]);
            flashCopied();
          }
        });
      }
    } catch (e) {
      console.error("Copy image failed:", e);
    }
  };

  const downloadImage = async (type: "jpeg" | "png") => {
    try {
      if (chartRef.current) {
        if (dropdownRef.current) dropdownRef.current.style.visibility = "hidden";
        await new Promise((r) => setTimeout(r, 50));

        const html2canvas = await import("html2canvas").then((mod) => mod.default);
        const canvas = await html2canvas(chartRef.current, {
          backgroundColor: "#27272a",
          scale: 2,
          useCORS: true,
        });

        if (dropdownRef.current) dropdownRef.current.style.visibility = "visible";

        const link = document.createElement("a");
        link.download = `${safeName}_chart.${type}`;
        link.href = canvas.toDataURL(`image/${type}`, 0.95);
        link.click();
      }
    } catch (e) {
      console.error("Image download failed:", e);
    }
  };

  const downloadCSV = () => {
    const csv = convertToCSV(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${safeName}_data.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadXLSX = () => {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Chart Data");
    XLSX.writeFile(workbook, `${safeName}_data.xlsx`);
  };

  const convertToCSV = (rows: Record<string, any>[]): string => {
    if (!rows.length) return "";
    const headers = Object.keys(rows[0]);
    const csv = [headers, ...rows.map((row) => headers.map((h) => row[h]))]
      .map((r) => r.join(","))
      .join("\n");
    return csv;
  };

  return (
    <div className="relative" ref={menuContainerRef}>
      <button
        onClick={() => setOpen(!open)}
        className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-700 rounded-md transition-colors"
        title="More options"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {copied && (
        <div className="absolute top-0 right-10 bg-green-600 text-white px-3 py-1 rounded-md text-sm flex items-center space-x-1">
          <Check className="w-4 h-4" />
          <span>Copied!</span>
        </div>
      )}

      {open && (
        <div
          ref={dropdownRef}
          className="absolute right-0 top-full mt-1 w-48 border border-white/10 rounded-lg shadow-lg z-10 text-sm text-gray-100 bg-zinc-900/20 backdrop-blur-xl"
        >
          <div>
            <button
              onClick={handleCopyData}
              className="menu-btn text-xs py-1.5 hover:bg-white/10 rounded-t-lg"
            >
              <Copy className="icon-xs" />
              Copy Raw Data
            </button>
            <div className="h-[1px] bg-white/10 mx-3" />

            <button
              onClick={handleCopyImage}
              className="menu-btn text-xs py-1.5"
            >
              <Image className="icon-xs" />
              Copy Image
            </button>
            <div className="h-[1px] bg-white/10 mx-3" />

            <button
              onClick={() => downloadImage("jpeg")}
              className="menu-btn text-xs py-1.5"
            >
              <Image className="icon-xs" />
              Download as JPEG
            </button>
            <div className="h-[1px] bg-white/10 mx-3" />

            <button
              onClick={() => downloadImage("png")}
              className="menu-btn text-xs py-1.5"
            >
              <Image className="icon-xs" />
              Download as PNG
            </button>
            <div className="h-[1px] bg-white/10 mx-3" />

            <button onClick={downloadCSV} className="menu-btn text-xs py-1.5">
              <FileSpreadsheet className="icon-xs" />
              Download as CSV
            </button>
            <div className="h-[1px] bg-white/10 mx-3" />

            <button
              onClick={downloadXLSX}
              className="menu-btn text-xs py-1.5 rounded-b-lg"
            >
              <FileSpreadsheet className="icon-xs" />
              Download as XLSX
            </button>
          </div>
        </div>
      )}

      <style jsx>{`
        .menu-btn {
          width: 100%;
          padding-left: 0.75rem;
          padding-right: 0.75rem;
          display: flex;
          align-items: center;
          gap: 0.4rem;
          background: transparent;
          border: none;
          cursor: pointer;
          transition: background-color 0.15s ease-in-out;
        }
        .menu-btn:hover {
          background-color: rgba(255, 255, 255, 0.1);
        }
        .icon-xs {
          width: 10px;
          height: 10px;
        }
      `}</style>
    </div>
  );
}
