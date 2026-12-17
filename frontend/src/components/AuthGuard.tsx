"use client";

import { useAuthStore } from "@/store/authStore";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function Pending({ label }: { label: string }) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
            </div>
        </div>
    );
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
    const { user } = useAuthStore();
    const router = useRouter();

    /* Ask the persist middleware whether it has rehydrated rather than
       setting a flag inside an effect. The flag version called setState
       synchronously on every mount, which React flags as a cascading
       render, and it reported "not hydrated" for one paint even when the
       store had already been restored. */
    /* Must start false on both sides. Seeding it from hasHydrated() on the
       client made the first client render disagree with the server's, which
       React reported as hydration error #418. */
    const [isHydrated, setIsHydrated] = useState(false);

    useEffect(() => {
        if (isHydrated) return;
        /* `persist` is absent while the page is prerendered on the server,
           so every access here is optional. Reading it unguarded failed the
           build with "Cannot read properties of undefined". */
        const p = useAuthStore.persist;
        if (!p) {
            queueMicrotask(() => setIsHydrated(true));
            return;
        }
        const unsub = p.onFinishHydration(() => setIsHydrated(true));
        /* localStorage rehydrates synchronously while the store is created,
           so onFinishHydration has usually already fired by now and will not
           fire again. The microtask covers that without writing state
           synchronously inside the effect. */
        if (p.hasHydrated()) queueMicrotask(() => setIsHydrated(true));
        return unsub;
    }, [isHydrated]);

    useEffect(() => {
        if (isHydrated && !user) router.push("/auth/login");
    }, [isHydrated, user, router]);

    if (!isHydrated) return <Pending label="Authenticating Node..." />;

    /* Returning null here left a blank screen for the whole duration of
       the redirect, which reads as a broken page. */
    if (!user) return <Pending label="Redirecting to login..." />;

    return <>{children}</>;
}
