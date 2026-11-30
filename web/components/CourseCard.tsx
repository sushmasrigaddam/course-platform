import Link from 'next/link';

type CourseCardCourse = {
    id: number;
    title: string;
    slug: string;
    thumbnailUrl?: string | null;
    level?: string;
    price?: number | string | null;
    category?: { name: string } | null;
    instructor?: { name: string } | null;
    progress?: number;
    totalLessons?: number;
    completedLessons?: number;
};

type CourseCardProps = {
    course: CourseCardCourse;
    showPrice?: boolean;
    showProgress?: boolean;
};

export function CourseCard({ course, showPrice = true, showProgress = false }: CourseCardProps) {
    const apiOrigin = process.env.NEXT_PUBLIC_API_URL
        ?.replace(/\/api\/v1\/?$/, '')
        .replace(/\/+$/, '');
    const thumbnailUrl = course.thumbnailUrl
        ? `${apiOrigin ?? ''}${course.thumbnailUrl}`
        : null;
    const progress = typeof course.progress === 'number'
        ? Math.min(100, Math.max(0, course.progress))
        : null;

    return (
        <div className="border border-gray-300 p-3 rounded-lg w-full hover:bg-gray-100 bg-white shadow-md">
            <div className="relative mb-4">
                {thumbnailUrl && (
                    <img
                        src={thumbnailUrl}
                        alt={course.title}
                        className="w-full h-30 object-cover rounded-md"
                    />
                )}
                {course.category?.name && (
                    <span className="absolute bottom-2 left-2 text-sm text-white">
                        {course.category.name}
                    </span>
                )}
            </div>
            {course.level && (
                <h4 className="text-sm font-semibold bg-[#e6e5ff] text-[#5350c6] py-1 px-2 rounded w-fit">
                    {course.level}
                </h4>
            )}
            <h3 className="text-[16px] font-semibold my-2">{course.title}</h3>
            {course.instructor?.name && (
                <p className="text-gray-400 mb-4 text-sm"> by {course.instructor.name}</p>
            )}
            <div className={`flex items-center ${showPrice && course.price != null || showProgress ? 'justify-between' : 'justify-end'}`}>
                {showProgress && progress !== null && (
                    <div className="mb-4">
                        <p className="mt-1 text-sm text-gray-600">{progress}% <span className='text-semibold text-md'> {progress == 0 ? "" : "Done"}</span></p>
                    </div>
                )}
                {showPrice && course.price != null ? (
                    <span className="text-sm font-semibold text-gray-800">
                        {course.price === 0 || course.price === '0' ? 'Free' : `₹ ${course.price}`}
                    </span>
                ) : null}
                <Link href={showProgress ? `dashboard/courses/${course.slug}` : `/courses/${course.slug}`} className="bg-[#3B38D0] text-white font-semibold text-sm py-1 px-4 rounded ml-2">
                    {showProgress
                        ? (progress === 0 ? 'Start Learning' : 'Continue Learning')
                        : 'View Course'}
                </Link>
            </div>
        </div>
    );
}
