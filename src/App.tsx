import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { ToastProvider } from "@/components/toast";
import { NativeReminders } from "@/native/NativeReminders";
import { NativeChrome } from "@/native/NativeChrome";
import { AiSettingsPage } from "@/pages/AiSettingsPage";
import { ChatPage } from "@/pages/ChatPage";
import { DetailPage } from "@/pages/DetailPage";
import { EditPage } from "@/pages/EditPage";
import { HomePage } from "@/pages/HomePage";
import { MedicinePage } from "@/pages/MedicinePage";
import { ListPage } from "@/pages/ListPage";
import { ReminderPage } from "@/pages/ReminderPage";
import { AboutNotePage, BackupPage, MinePage } from "@/pages/MinePage";
import { SettingsPage } from "@/pages/SettingsPage";

export default function App() {
  const location = useLocation();
  return (
    <ToastProvider>
      <NativeChrome />
      <NativeReminders />
      <Shell>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/medicine" element={<MedicinePage />} />
          <Route path="/categories/medicine" element={<Navigate to="/medicine#inventory" replace />} />
          <Route path="/reminders" element={<ReminderPage />} />
          <Route path="/categories" element={<Navigate to="/" replace />} />
          <Route path="/categories/reminder" element={<Navigate to="/reminders" replace />} />
          <Route path="/categories/:kind" element={<ListPage scope="category" />} />
          <Route path="/me" element={<MinePage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/me/ai" element={<AiSettingsPage />} />
          <Route path="/me/settings" element={<SettingsPage />} />
          <Route path="/me/backup" element={<BackupPage />} />
          <Route path="/me/calendar" element={<Navigate to="/me" replace />} />
          <Route path="/me/about" element={<AboutNotePage />} />
          <Route path="/settings" element={<Navigate to="/me/settings" replace />} />
          <Route path="/about" element={<Navigate to="/me/about" replace />} />
          <Route path="/items/new" element={<EditPage key={location.key} />} />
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
