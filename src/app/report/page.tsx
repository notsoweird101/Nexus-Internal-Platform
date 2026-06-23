// app/reports/page.tsx
"use client";
import { useEffect, useState } from "react";
import AdminReport from "./AdminReport";
import InHouseUserReport from "./InHouseUserReport";
import { useIsAdmin } from "@/app/hooks/usePermissions";

export default function Report() {
    const isadmin = useIsAdmin();

    return (
        <div className="ProgressbarContent">
            {isadmin ? (
                <div className="flex flex-col">
                    <AdminReport />
                </div>
            ) : (
                <InHouseUserReport />
            )}
        </div>
    );
}
