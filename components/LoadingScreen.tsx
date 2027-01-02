import LoadingPanel from "@/components/LoadingPanel";

// 全画面ローディング。中身はゲーム風の LoadingPanel を中央に置くだけ。
export default function LoadingScreen({ message }: { message?: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5">
      <LoadingPanel message={message} />
    </main>
  );
}
