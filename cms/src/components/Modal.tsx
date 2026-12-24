import type { ReactNode } from 'react';

type ConfirmModalProps = {
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: 'danger' | 'primary';
    onConfirm: () => void;
    onClose: () => void;
};

export function ConfirmModal({
    open,
    title,
    message,
    confirmLabel = 'Confirm',
    tone = 'danger',
    onConfirm,
    onClose,
}: ConfirmModalProps) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
            <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
                <h2 className="text-lg font-bold">{title}</h2>
                <p className="mt-2 text-sm text-gray-600">{message}</p>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" onClick={onClose} className="rounded-[5px] border border-gray-300 px-4 py-2 text-sm">Cancel</button>
                    <button
                        type="button"
                        onClick={() => {
                            onConfirm();
                        }}
                        className={`rounded-[5px] px-4 py-2 text-sm font-semibold text-white ${tone === 'danger' ? 'bg-red-600' : 'bg-[#4942F5]'}`}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

type FormModalProps = {
    open: boolean;
    title: string;
    submitLabel?: string;
    children: ReactNode;
    onSubmit: (event: React.FormEvent) => void;
    onClose: () => void;
};

export function FormModal({
    open,
    title,
    submitLabel = 'Save',
    children,
    onSubmit,
    onClose,
}: FormModalProps) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
            <form onSubmit={onSubmit} role="dialog" aria-modal="true" className="w-full max-w-lg rounded-lg bg-white p-5 shadow-xl">
                <h2 className="text-lg font-bold">{title}</h2>
                <div className="mt-4 space-y-3">{children}</div>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" onClick={onClose} className="rounded-[5px] border border-gray-300 px-4 py-2 text-sm">Cancel</button>
                    <button type="submit" className="rounded-[5px] bg-[#4942F5] px-4 py-2 text-sm font-semibold text-white">{submitLabel}</button>
                </div>
            </form>
        </div>
    );
}
