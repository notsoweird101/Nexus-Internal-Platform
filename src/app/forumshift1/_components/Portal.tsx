import { ReactNode, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

export default function Portal({ children }: { children: ReactNode }) {
  const elRef = useRef<HTMLDivElement | null>(null);
  if (!elRef.current) {
    elRef.current = document.createElement("div");
  }

  useEffect(() => {
    document.body.appendChild(elRef.current!);
    return () => {
      document.body.removeChild(elRef.current!);
    };
  }, []);

  return createPortal(children, elRef.current);
}
