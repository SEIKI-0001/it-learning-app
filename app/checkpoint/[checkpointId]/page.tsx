import { notFound } from "next/navigation";
import CheckpointExamRunner from "@/components/checkpoint/CheckpointExamRunner";
import PageHeader from "@/components/ui/PageHeader";
import {
  getAllCheckpointExams,
  getCheckpointExamDefinition,
} from "@/lib/checkpointExam";

export function generateStaticParams() {
  return getAllCheckpointExams().map((checkpoint) => ({ checkpointId: checkpoint.id }));
}

export default async function CheckpointExamPage({
  params,
}: {
  params: Promise<{ checkpointId: string }>;
}) {
  const { checkpointId } = await params;
  const checkpoint = getCheckpointExamDefinition(checkpointId);
  if (!checkpoint) notFound();

  return (
    <main>
      <PageHeader
        back={{ href: "/plan", label: "学習計画へ" }}
        eyebrow="分野まとめテスト"
        title={checkpoint.title}
        description={checkpoint.description}
      />
      <div className="page-body py-6">
        <CheckpointExamRunner checkpointId={checkpoint.id} />
      </div>
    </main>
  );
}
