type Props = {
  searchParams: Promise<{ page: number; category: string }>;
};
export default async function ProductPage({ searchParams }: Props) {
  const { page, category } = await searchParams;

  return (
    <div>
      product page
      <h1>Category : {category}</h1>
      <h1>Page : {page}</h1>
    </div>
  );
}
