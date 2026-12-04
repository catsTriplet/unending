import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { ToastProvider } from "@/components/toast";
import { CategoriesPage } from "@/pages/CategoriesPage";
import { DetailPage } from "@/pages/DetailPage";
import { EditPage } from "@/pages/EditPage";
import { HomePage } from "@/pages/HomePage";
import { ListPage } from "@/pages/ListPage";
import { SettingsPage } from "@/pages/SettingsPage";

export default function App() {
  return (
    <ToastProvider>
      <Shell>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/categories/:kind" element={<ListPage scope="category" />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/about" element={<Navigate to="/settings" replace />} />
          <Route path="/items/new" element={<EditPage />} />
          <Route path="/items/:id/edit" element={<EditPage />} />
          <Route path="/items/:id" element={<DetailPage />} />
          <Route path="/items" element={<ListPage scope="all" />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </Shell>
    </ToastProvider>
  );
}

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return null;
}
