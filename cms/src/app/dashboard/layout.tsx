'use client';

import type { ReactNode } from 'react';
import Navbar from '../../components/Navbar';

export default function DashboardLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-[#F7F6F3] flex">
            <div className="w-[240px] shrink-0">
                <Navbar />
            </div>
            <main className="min-w-0 flex-1 px-8 py-8">
                {children}
            </main>
        </div>
    );
}
