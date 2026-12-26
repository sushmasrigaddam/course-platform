export type userlogin = {
  email: string;
  password: string;
  name?: string;
};

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: string;
};

export type AuthResponse = {
  ok: any;
  status: any;
  json(): AuthResponse[] | PromiseLike<AuthResponse[]>;
  message: string;
  token: string;
  user: AuthUser;
};

export type EnrolledCourse = {
  id: number;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  level: string;
  category: { id: number; name: string; slug: string } | null;
  instructor: { name: string };
  totalLessons: number;
  completedLessons: number;
  progress: number;
};

export type EnrolledCourseSummary = {
  enrolledCourses: number;
  completedLessons: number;
  inProgressCourses: number;
  completedCourses: number;
};

export type EnrolledCoursesResponse = {
  courses: EnrolledCourse[];
  summary: EnrolledCourseSummary;
};

export type StudentProfileResponse = {
  message: string;
  user: AuthUser;
  summary: EnrolledCourseSummary;
};

export type CourseQuery = {
  q?: string;
  category?: string;
  sort?: "asc" | "desc" | "newest";
  page?: number;
  limit?: number;
  signal?: AbortSignal;
};


export type CategorySummary = { id: number; name: string; slug: string };
export type CourseSummary = {
  id: number;
  title: string;
  level: string;
  slug: string;
  thumbnailUrl?: string | null;
  price: number | string;
  category?: CategorySummary | null;
  instructor: { name: string };
};
export type CoursePageResponse = {
  items: CourseSummary[];
  total: number;
};


export type CourseInfo = {
  id: number;
  title: string;
  slug: string;
  description: string;
  level: string;
  price: number | string;
  thumbnailUrl: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  categoryId: number | null;
  instructorId: number;
  createdAt: string;
  updatedAt: string;
  completedLessons?: number;
  totalLessons?: number;
  progress?: number;
  category: {
    id: number;
    name: string;
    slug: string;
  } | null;
  instructor: {
    name: string;
  };
  sections: Array<{
    id: number;
    title: string;
    position: number;
    courseId: number;
  }>;
  modules: Array<{
    id: number;
    title: string;
    position: number;
    courseId: number;
    lessons: Array<{
      id: number;
      title: string;
      durationMin: number;
      position: number;
      content?: string;
      videoUrl?: string | null;
    }>;
  }>;
};

export type CourseLearningInfo = CourseInfo & {
  totalLessons: number;
  completedLessons: number;
  progress: number;
  completedLessonIds: number[];
};

export type Stats = {
  courses: number;
  published: number;
  drafts: number;
  students: number;
  enrollments: number;
  usersByRole: Array<{
    role: string;
    count: number;
  }>;
  usersByCourse: Array<{
    course: string;
    count: number;
  }>;
};

export type AdminEnrollmentUser = {
  id: number;
  name: string;
  email: string;
  role: string;
};

export type AdminEnrollmentCourse = {
  id: number;
  title: string;
  slug: string;
  level: string;
  price: number | string;
  status: 'DRAFT' | 'PUBLISHED';
  category: { id: number; name: string; slug: string } | null;
  instructor: { id: number; name: string; email: string };
  _count?: { modules: number; enrollments: number };
};

export type AdminEnrollment = {
  id: number;
  userId: number;
  courseId: number;
  enrolledAt: string;
  completedAt: string | null;
  user: AdminEnrollmentUser;
  course: AdminEnrollmentCourse;
};

export type AdminEnrollmentList = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  enrollments: AdminEnrollment[];
};

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'INSTRUCTOR' | 'STUDENT';
  createdAt: string;
};

export type AdminCourse = {
  id: number;
  title: string;
  slug: string;
  description: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  price: number | string;
  thumbnailUrl: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  categoryId: number | null;
  instructorId: number;
  createdAt: string;
  updatedAt: string;
  category: { id: number; name: string; slug: string } | null;
  instructor?: { id: number; name: string; email: string };
  _count?: { enrollments: number; modules: number };
};

export type AdminCourseList = {
  items: AdminCourse[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type CourseInput = {
  title: string;
  description: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  price: number;
  thumbnailUrl: string | null;
  categoryId: number | null;
  instructorId?: number;
  status: 'DRAFT' | 'PUBLISHED';
};

export type AdminLesson = {
  id: number;
  title: string;
  content: string;
  videoUrl: string | null;
  durationMin: number;
  position: number;
  moduleId: number;
};

export type AdminModule = {
  id: number;
  title: string;
  position: number;
  courseId: number;
  lessons: AdminLesson[];
};

export type AdminCourseDetail = AdminCourse & {
  sections: Array<{ id: number; title: string; position: number; courseId: number }>;
  modules: AdminModule[];
};

export type AdminRole = {
  id: number;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: AdminPermissionSummary[];
};

export type AdminPermissionSummary = {
  id: number;
  key: string;
  description: string | null;
  isSystem: boolean;
};

export type AdminPermission = AdminPermissionSummary & {
  roles: Array<{ id: number; name: string }>;
};