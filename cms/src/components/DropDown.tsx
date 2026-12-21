"use client";

import type { ReactNode } from "react";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";

// Make href optional so the same type works for both
export interface DropdownItem {
  label: string;
  href?: string;
}

interface DropdownProps {
  options: DropdownItem[];
  children?: ReactNode;
  placeholder?: string;
  isNavigation?: boolean; // Keeps original button label if used as a nav menu
  onSelect?: (item: DropdownItem) => void;
}

export default function Dropdown({
  options,
  children,
  placeholder = "Select an option",
  isNavigation = false,
  onSelect,
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (item: DropdownItem) => {
    if (!isNavigation) {
      setSelected(item.label);
    }
    setIsOpen(false);
    if (onSelect) onSelect(item);
  };

  return (
    <div ref={dropdownRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={children ? placeholder : undefined}
        aria-expanded={isOpen}
        className={children
          ? "flex items-center justify-center rounded-full p-2 text-gray-700 hover:bg-gray-100"
          : "flex w-full items-center justify-between rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"}
      >
        {children ? (
          children
        ) : (
          <>
            <span>{selected || placeholder}</span>
            <span className="ml-2 text-xs">{isOpen ? "▲" : "▼"}</span>
          </>
        )}
      </button>

      {isOpen && (
        <ul className="absolute right-0 z-10 mt-1 w-56 rounded-md border border-gray-200 bg-white py-1 shadow-lg">
          {options.map((item) => (
            <li key={item.label}>
              {item.href ? (
                // Renders as a Next.js Link if href is provided
                <Link
                  href={item.href}
                  onClick={() => handleSelect(item)}
                  className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600"
                >
                  {item.label}
                </Link>
              ) : (
                // Renders as a regular selectable button if no href
                <button
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600"
                >
                  {item.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
