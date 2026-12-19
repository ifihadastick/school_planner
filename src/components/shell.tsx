import { Nav } from "@/components/nav";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-24 pt-6">
      {children}
      <Nav />
    </div>
  );
}
