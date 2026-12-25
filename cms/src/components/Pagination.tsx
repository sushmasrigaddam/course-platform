type PaginationProps = {
    page: number;
    totalPages: number;
    total: number;
    limit: number;
    itemLabel?: string;
    onPageChange: (page: number) => void;
};

export default function Pagination({
    page,
    totalPages,
    total,
    limit,
    itemLabel = 'courses',
    onPageChange,
}: PaginationProps) {
    const start = total === 0 ? 0 : (page - 1) * limit + 1;
    const end = Math.min(page * limit, total);

    return (
        <div className="mt-3 flex items-center justify-between">
            <p className="text-[11px] text-gray-600">Showing {start}-{end} of {total} {itemLabel}</p>
            {totalPages > 1 && (
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => onPageChange(Math.max(page - 1, 1))}
                        className="rounded-[5px] border border-gray-300 bg-white px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Previous
                    </button>
                    <span className="text-xs text-gray-600">Page {page} of {totalPages}</span>
                    <button
                        type="button"
                        disabled={page === totalPages}
                        onClick={() => onPageChange(Math.min(page + 1, totalPages))}
                        className="rounded-[5px] border border-gray-300 bg-white px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
}
