import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

interface SandboxContextType {
  isSandbox: boolean;
  toggleSandbox: () => void;
  enableSandbox: () => void;
  disableSandbox: () => void;
}

const SandboxContext = createContext<SandboxContextType>({
  isSandbox: false,
  toggleSandbox: () => {},
  enableSandbox: () => {},
  disableSandbox: () => {},
});

export function SandboxProvider({ children }: { children: ReactNode }) {
  const [isSandbox, setIsSandbox] = useState(() => {
    try {
      return localStorage.getItem("sandbox_mode") === "true";
    } catch {
      return false;
    }
  });

  const toggleSandbox = useCallback(() => {
    setIsSandbox((prev) => {
      const next = !prev;
      try { localStorage.setItem("sandbox_mode", String(next)); } catch {}
      return next;
    });
  }, []);

  const enableSandbox = useCallback(() => {
    setIsSandbox(true);
    try { localStorage.setItem("sandbox_mode", "true"); } catch {}
  }, []);

  const disableSandbox = useCallback(() => {
    setIsSandbox(false);
    try { localStorage.setItem("sandbox_mode", "false"); } catch {}
  }, []);

  return (
    <SandboxContext.Provider value={{ isSandbox, toggleSandbox, enableSandbox, disableSandbox }}>
      {children}
    </SandboxContext.Provider>
  );
}

export function useSandbox() {
  return useContext(SandboxContext);
}
