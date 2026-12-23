type Props = {
  params: Promise<{ slug?: string[] }>;
};
export default async function DocsPage({ params }: Props) {
  const { slug } = await params;

  if (!slug) {
    return <div>Docs page</div>;
  }

  return <div>{slug.join(" ")}</div>;
}
