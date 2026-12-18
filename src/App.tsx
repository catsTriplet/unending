import { NativeReminders } from "@/native/NativeReminders";
import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BackupPanel } from "@/components/BackupPanel";
import { Shell } from "@/components/Shell";
import { ToastProvider } from "@/components/toast";
import { NativeChrome } from "@/native/NativeChrome";
import { CategoriesPage } from "@/pages/CategoriesPage";
import { DetailPage } from "@/pages/DetailPage";
import { ScanPage } from "@/pages/ScanPage";
import { EditPage } from "@/pages/EditPage";
import { HomePage } from "@/pages/HomePage";
import { ListPage } from "@/pages/ListPage";
import { ReminderPage } from "@/pages/ReminderPage";
import { AboutNotePage, CalendarNotePage, MinePage } from "@/pages/MinePage";
import { SettingsPage } from "@/pages/SettingsPage";

export default function App() {
  return (
    <ToastProvider>
      <NativeChrome />
      <NativeReminders />
      <Shell>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/reminders" element={<ReminderPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/categories/reminder" element={<Navigate to="/reminders" replace />} />
          <Route path="/categories/:kind" element={<ListPage scope="category" />} />
          <Route path="/me" element={<MinePage />} />
          <Route path="/me/backup" element={<BackupPanel />} />
          <Route path="/me/settings" element={<SettingsPage />} />
          <Route path="/me/calendar" element={<CalendarNotePage />} />
          <Route path="/me/about" element={<AboutNotePage />} />
          <Route path="/settings" element={<Navigate to="/me/settings" replace />} />
          <Route path="/about" element={<Navigate to="/me/about" replace />} />
          <Route path="/items/scan" element={<ScanPage />} />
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
