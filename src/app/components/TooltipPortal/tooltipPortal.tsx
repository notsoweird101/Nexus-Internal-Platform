// components/TooltipPortal.tsx
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export default function TooltipPortal({
    targetRef,
    children,
}: {
    targetRef: React.RefObject<HTMLElement>;
    children: React.ReactNode;
}) {
    const [coords, setCoords] = useState({ top: 0, left: 0 });
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (targetRef.current) {
            const rect = targetRef.current.getBoundingClientRect();
            setCoords({
                top: rect.top + rect.height / 2,
                left: rect.right + 10,
            });
            setVisible(true);
        }
    }, [targetRef.current]);

    if (!visible) return null;

    return createPortal(
        <div
            className="fixed bg-zinc-700 text-white text-xs px-2 py-1 rounded shadow z-[9999] whitespace-nowrap -translate-y-1/2"
            style={{
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                pointerEvents: "none",
            }}
        >
            {children}
        </div>,
        document.body
    );
}
