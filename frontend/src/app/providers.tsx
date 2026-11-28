import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ShopProvider } from "../context/ShopContext";
import { LanguageProvider, useLanguage } from "../context/LanguageContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 60_000 },
  },
});

function AppToaster() {
  const { isRTL } = useLanguage();
  const { theme } = useTheme();
  return <Toaster richColors theme={theme} position={isRTL ? "top-left" : "top-right"} />;
}

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <ShopProvider>
            {children}
            <AppToaster />
          </ShopProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
