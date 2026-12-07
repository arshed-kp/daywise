export function BackgroundGlows() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={{
        background:
          "radial-gradient(60% 50% at 15% 10%, rgba(253,230,138,0.25), transparent 70%), radial-gradient(50% 45% at 85% 30%, rgba(191,219,254,0.25), transparent 70%), radial-gradient(55% 45% at 40% 90%, rgba(251,207,232,0.22), transparent 70%)"
      }}
    />
  );
}