import Cart from "../_components/cart";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ProductDetails({ params }: Props) {
  const { id } = await params;

  return (
    <div>
      <h1>Product Details</h1>
      Proudct id: {id}
      <Cart />
    </div>
  );
}
