export function BackgroundGlows() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <span
        className="dw-glow absolute -left-24 top-10 h-72 w-72 rounded-full bg-yellow-300/30 blur-3xl"
        style={{ animationDuration: "14s" }}
      />
      <span
        className="dw-glow absolute right-0 top-1/3 h-80 w-80 rounded-full bg-blue-300/30 blur-3xl"
        style={{ animationDuration: "18s", animationDelay: "2s" }}
      />
      <span
        className="dw-glow absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-pink-300/30 blur-3xl"
        style={{ animationDuration: "16s", animationDelay: "1s" }}
      />
    </div>
  );
}