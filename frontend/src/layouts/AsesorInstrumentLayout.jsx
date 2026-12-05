import React, { useState } from "react";
import SidebarAsesor from "../components/sidebar/SidebarAsesor";
import AsesorNavbar from "../components/navbar/AsesorNavbar";

export default function AsesorInstrumentLayout({
  children,
  description = "Kelola instrumen sertifikasi dan dokumen asesmen Anda.",
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] print:block print:min-h-0 print:bg-white">
      <div className="contents print:hidden">
        <SidebarAsesor isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col print:block">
        <div className="print:hidden">
          <AsesorNavbar description={description} />
        </div>

        <main className="min-w-0 flex-1 print:m-0">
          {children}
        </main>
      </div>
    </div>
  );
}
