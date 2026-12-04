import fettlingPage from "@/features/projects/parasakthienterprises/robotic-fettling.html?raw";

/** Isolate the supplied document's globals and styles from the marketplace. */
export default function ParasakthiProject() {
  return (
    <iframe
      title="Parasakthi Enterprises — Robotic Fettling Cell (FANUC R-2000iC/165F)"
      srcDoc={fettlingPage}
      sandbox="allow-scripts"
      className="fixed inset-0 z-50 h-dvh w-full border-0 bg-background"
    />
  );
}