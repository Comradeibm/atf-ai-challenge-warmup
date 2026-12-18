import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "TaskFlow — Get things done", description: "A calm, focused workspace for your daily tasks.", applicationName: "TaskFlow" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }