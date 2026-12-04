import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { ToastProvider } from "@/components/toast";
import { AboutPage } from "@/pages/AboutPage";
import { DetailPage } from "@/pages/DetailPage";
import { EditPage } from "@/pages/EditPage";
import { HomePage } from "@/pages/HomePage";
import { ListPage } from "@/pages/ListPage";

export default function App() {
  return (
    <ToastProvider>
      <Shell>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/items/new" element={<EditPage />} />
          <Route path="/items/:id/edit" element={<EditPage />} />
          <Route path="/items/:id" element={<DetailPage />} />
          <Route path="/items" element={<ListPage />} />
          <Route path="/about" element={<AboutPage />} />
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
