import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Surgical Team — Panel de Administración",
  description: "Gestión de equipos BLE, accesos y actualizaciones OTA para Quirófano Inteligente.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="antialiased selection:bg-imss/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
