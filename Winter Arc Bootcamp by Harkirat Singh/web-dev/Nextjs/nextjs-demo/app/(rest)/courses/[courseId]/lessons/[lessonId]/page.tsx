type Props = {
  params: Promise<{ courseId: string; lessonId: string }>;
};
export default async function LessonDetails({ params }: Props) {
  const { courseId, lessonId } = await params;
  return (
    <div>
      <h1>Lesson details</h1>

      <p>Course ID: {courseId}</p>
      <p>Lesson ID: {lessonId}</p>
    </div>
  );
}
