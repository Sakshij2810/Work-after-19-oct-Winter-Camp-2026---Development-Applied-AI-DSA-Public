function Navbar() {
  return <h1>Navbar</h1>;
}

function Footer() {
  return <h1>Footer</h1>;
}
export default function RestLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
