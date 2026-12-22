'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard,
    Users,
    ShieldCheck,
    BookOpen,
    Tags,
    LogOut,
    ChartPie,
} from 'lucide-react';
import { useAuth } from "./AuthProvider";

export default function Navbar() {
    const pathname = usePathname();
    const { user, isLoading, signOut } = useAuth();
    const navItems = [
        { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { label: "Users", href: "/dashboard/users", icon: Users },
        { label: "Roles & Permissions", href: "/dashboard/roles-permissions", icon: ShieldCheck },
        { label: "Course", href: "/dashboard/course", icon: BookOpen },
        { label: "Categories", href: "/dashboard/categories", icon: Tags },
        { label: "Reports", href: "/dashboard/reports", icon: ChartPie },
    ];

    return (
        <aside className="flex h-screen w-full flex-col overflow-hidden bg-black text-white border-r border-gray-200 px-4 py-6">
            <div className="text-white font-bold text-2xl px-2">Learnly CMS</div>
            <nav className="mt-8 space-y-1" aria-label="CMS navigation">
                {!isLoading && user ? navItems.map((item) => {
                        const isActive = item.href === "/dashboard"
                            ? pathname === "/dashboard"
                            : pathname.startsWith(item.href);
                        const Icon = item.icon;

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                                    isActive
                                        ? "bg-[#3B38D0] text-white font-bold"
                                        : "text-white hover:bg-gray-100 hover:text-gray-900"
                                }`}
                                aria-current={isActive ? "page" : undefined}
                            >
                                <Icon size={18} strokeWidth={1.8} />
                                <span>{item.label}</span>
                            </Link>
                        );
                    }) : (
                    <Link
                        href="/"
                        className="block rounded-lg px-3 py-3 text-sm font-medium text-white hover:bg-gray-100"
                    >
                        Sign in
                    </Link>
                )}
            </nav>

            {!isLoading && user && (
                <div className="mt-auto border-t border-gray-200 pt-4">
                    <div className="px-2 pb-3">
                        <p className="text-xs text-gray-500">Signed in as</p>
                        <p className="mt-1 truncate text-md font-semibold text-white">{user.name}</p>
                        <p className="text-xs capitalize text-white-500">{user.role}</p>
                    </div>
                    <button
                        type="button"
                        onClick={signOut}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                    >
                        <LogOut size={18} strokeWidth={1.8} />
                        <span>Sign out</span>
                    </button>
                </div>
            )}
        </aside>
    );
}