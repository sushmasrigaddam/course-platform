'use client';

import type { ReactNode } from 'react';
import Navbar from '../../components/Navbar';

export default function DashboardLayout({ children }: { children: ReactNode }) {
    return (
        <div className="h-screen overflow-hidden bg-[#F7F6F3] flex">
            <div className="fixed inset-y-0 left-0 w-[240px]">
                <Navbar />
            </div>
            <main className="ml-[240px] h-screen min-w-0 flex-1 overflow-y-auto px-8 py-8">
                {children}
            </main>
        </div>
    );
}
