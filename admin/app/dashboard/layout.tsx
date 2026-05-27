import Sidebar from "./components/Sidebar";
import AuthGuard from "./components/AuthGuard";

export const metadata = { title: "Espial Admin" };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-surface overflow-hidden">
      <Sidebar />
      <div className="flex-1 ml-60 flex flex-col h-screen overflow-y-auto">
        <AuthGuard>{children}</AuthGuard>
      </div>
    </div>
  );
}
