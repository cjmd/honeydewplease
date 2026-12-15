import React, { useMemo } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";
import OAuthConsent from "./pages/OAuthConsent";
import QuickAdd from "./pages/QuickAdd";

// Export types that components need
export type ViewType = "home" | "todos" | "shopping" | "notes" | "archive";

export type Task = {
  id: string;
  title: string;
  details: string | null;
  completed: boolean;
  type: "todo" | "shopping";
  isPriority: boolean;
  tags: string[];
  dueDate: string | null;
  order: number;
  createdAt: number;
  updatedAt: number;
  userId?: string;
  workspaceId?: string;
  assignedTo?: string | null;
  images?: string[];
};

const App = () => {
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
          },
        },
      }),
    []
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/app" element={<Index />} />
            <Route path="/add" element={<QuickAdd />} />
            <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
