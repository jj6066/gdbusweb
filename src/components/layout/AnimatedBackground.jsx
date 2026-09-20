import React from 'react';

/**
 * Subtle animated background: deep blue-grey gradient with slow-drifting
 * radial light orbs, inspired by the Autono/transport mood.
 * Kept minimal — no particles, no flash, just quiet depth.
 */
export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
      {/* Base gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#eef3fa] via-[#f5f7fb] to-[#e8eef7]" />

      {/* Orb 1 — top-left, primary blue */}
      <div
        className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full opacity-30"
        style={{
          background: 'radial-gradient(circle, hsl(214,84%,56%) 0%, transparent 70%)',
          animation: 'orb1 18s ease-in-out infinite alternate',
        }}
      />

      {/* Orb 2 — bottom-right, accent teal */}
      <div
        className="absolute -bottom-40 -right-40 w-[700px] h-[700px] rounded-full opacity-20"
        style={{
          background: 'radial-gradient(circle, hsl(199,89%,52%) 0%, transparent 70%)',
          animation: 'orb2 24s ease-in-out infinite alternate',
        }}
      />

      {/* Orb 3 — centre, very subtle */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] rounded-full opacity-10"
        style={{
          background: 'radial-gradient(ellipse, hsl(214,60%,70%) 0%, transparent 65%)',
          animation: 'orb3 30s ease-in-out infinite alternate',
        }}
      />

      <style>{`
        @keyframes orb1 {
          0%   { transform: translate(0, 0) scale(1); }
          100% { transform: translate(60px, 80px) scale(1.15); }
        }
        @keyframes orb2 {
          0%   { transform: translate(0, 0) scale(1); }
          100% { transform: translate(-80px, -60px) scale(1.2); }
        }
        @keyframes orb3 {
          0%   { transform: translate(-50%, -50%) scale(1); }
          100% { transform: translate(-50%, -50%) scale(1.1) rotate(8deg); }
        }
      `}</style>
    </div>
  );
}