import Image from "next/image";

export default function FaultPlaneMark({ className }: { className?: string }) {
  return (
    <Image
      src="/icon.png"
      alt="FaultPlane"
      width={40}
      height={40}
      className={className}
    />
  );
}
