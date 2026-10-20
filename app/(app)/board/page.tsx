import Board from "@/components/Board";
import InviteBanner from "@/components/InviteBanner";

export default function BoardPage() {
  return (
    <div className="space-y-4">
      <InviteBanner />
      <Board />
    </div>
  );
}
