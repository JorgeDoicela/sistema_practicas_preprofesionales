import type { Metadata } from "next";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Praxis Hub - Prácticas Preprofesionales",
    description: "Plataforma para la gestión integral de prácticas preprofesionales.",
    icons: {
        icon: [
            { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
            { url: "/favicon-96.png", sizes: "96x96", type: "image/png" },
            { url: "/favicon-192.png", sizes: "192x192", type: "image/png" },
        ],
        shortcut: "/favicon-96.png",
        apple: "/favicon-192.png",
    },


    manifest: "/manifest.json",
    appleWebApp: {
        capable: true,
        statusBarStyle: "default",
        title: "Praxis Hub",
    },
    formatDetection: {
        telephone: false,
    },
};

import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/navigation/Footer";
import { PrivacyConsentWrapper } from "@/components/auth/PrivacyConsentWrapper";
import { ReCaptchaProviderWrapper } from "@/providers/ReCaptchaProviderWrapper";
import { SocketProvider } from "@/providers/SocketProvider";
import { ChatProvider } from "@/providers/ChatProvider";
import ChatWidgetLoader from "@/components/chat/ChatWidgetLoader";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { ThemeScript } from "@/providers/ThemeScript";
import { LanguageProvider } from "@/providers/LanguageProvider";

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const recaptchaSiteKey = process.env["NEXT_PUBLIC_RECAPTCHA_SITE_KEY"] || "";

    return (
        <html lang="es" suppressHydrationWarning>
            <head>
                <ThemeScript />
            </head>
            <body className="font-google antialiased bg-background text-foreground">
                <ThemeProvider>
                    <LanguageProvider>
                        <Navbar />
                        <main className="min-h-screen">
                            <SocketProvider>
                                <ChatProvider>
                                    <ReCaptchaProviderWrapper siteKey={recaptchaSiteKey}>
                                        <PrivacyConsentWrapper>
                                            {children}
                                        </PrivacyConsentWrapper>
                                    </ReCaptchaProviderWrapper>
                                    <ChatWidgetLoader />
                                </ChatProvider>
                            </SocketProvider>
                        </main>
                        <Footer />
                        <Toaster position="top-right" richColors />
                    </LanguageProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}
