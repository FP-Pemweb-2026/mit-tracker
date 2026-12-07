import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-3xl font-semibold tracking-tight">Web App</h1>
      <p className="text-sm text-muted-foreground">
        Next.js + Tailwind CSS + shadcn/ui starter
      </p>
      <Button>Get Started</Button>
    </main>
  );
}
