type Props = {
  params: Promise<{ courseId: string }>;
};

export default async function CourseDetails({ params }: Props) {
  const { courseId } = await params;
  return (
    <div>
      <h1>Course details</h1>
      <p>Course ID: {courseId}</p>
    </div>
  );
}
