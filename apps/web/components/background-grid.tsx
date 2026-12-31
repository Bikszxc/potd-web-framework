export function BackgroundGrid() {
  return (
    <div className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden">
      {/* Base Background Color */}
      <div className="absolute inset-0 bg-[#0b1121]" />
      
      {/* Grid Pattern */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.07]" 
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="grid-pattern"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#fed405"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid-pattern)" />
      </svg>

      {/* Radial glow to make the center slightly clearer */}
      <div 
        className="absolute inset-0" 
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 0%, rgba(11, 17, 33, 0.8) 100%)'
        }} 
      />

      {/* Bottom vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1121] via-transparent to-transparent opacity-90" />
    </div>
  )
}
