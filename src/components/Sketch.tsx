import type { ItemKind } from "@/domain";

export function SketchDefs() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0" focusable="false">
      <filter id="rough" x="-15%" y="-15%" width="130%" height="130%" filterUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        <feTurbulence type="turbulence" baseFrequency="0.018" numOctaves="2" seed="4" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

const PATHS: Record<string, string[]> = {
  home: ["M3.6 11.6 12 4.2 20.4 11.5", "M6.2 10.4 V19.6 H10.4 V14 H13.8 V19.7 H17.8 V10.2"],
  cabinet: ["M3 8 H21 V20 H3 Z", "M8 8 V5 H16 V8", "M12 11 V17", "M9 14 H15"],
  camera: ["M3 7 H8 L10 4 H14 L16 7 H21 V19 H3 Z", "M15.5 13 A3.5 3.5 0 1 1 8.5 13 A3.5 3.5 0 1 1 15.5 13"],
  bell: ["M12 4.2 V6.2", "M7.2 16.6 H16.8", "M8.2 16.4 C8 10.2 9.4 7 12 6.8 C14.6 7 16 10.4 15.8 16.4", "M10.4 16.8 C10.6 18.6 13.4 18.6 13.6 16.8"],
  grid: ["M4 4.2 H10.2 V10.4 H3.8 Z", "M13.6 4 H20 V10.2 H13.4 Z", "M4.1 13.5 H10.3 V19.8 H3.9 Z", "M13.5 13.7 H20.1 V19.6 H13.4 Z"],
  person: ["M12 4.4 C14.3 4.3 15.6 6.2 15.4 8.2 C15.2 10.1 13.6 11.3 12 11.4 C10.2 11.3 8.7 10 8.7 8.1 C8.5 6 9.8 4.5 12 4.4", "M5.4 19.6 C6.2 15 8.6 13.1 12 13.1 C15.5 13.1 17.8 15.2 18.6 19.7"],
  chat: ["M4.6 5.5 H19.3 V15.8 H11.6 L7.2 19 V15.8 H4.6 Z", "M8.1 9.3 H16", "M8.1 12 H13.9"],
  plus: ["M12 4.8 V19.2", "M4.8 12 H19.2"],
  food: ["M12 19.4 C8 19.2 5.8 16.2 5.8 12.8 C5.8 8.6 8.4 6.6 12 6.6 C15.6 6.6 18.2 8.8 18.2 12.8 C18.2 16.4 16 19.4 12 19.4", "M12 6.6 C12.2 4.6 13.6 3.6 15.2 3.2", "M12.2 6.8 C11.2 5.2 9.4 4.6 8.2 5.4"],
  cosmetic: ["M9.6 7.2 H14.4 V3.6 H9.6 Z", "M8.4 7.2 H15.6 V17.8 C15.6 19.6 14.2 20.8 12 20.8 C9.8 20.8 8.4 19.6 8.4 17.8 Z"],
  medicine: ["M5.6 12 C5.6 9.4 7.6 7.8 10.2 7.8 H13.8 C16.4 7.8 18.4 9.4 18.4 12 C18.4 14.6 16.4 16.2 13.8 16.2 H10.2 C7.6 16.2 5.6 14.6 5.6 12", "M12 7.8 V16.2"],
  appliance: ["M8.6 3.2 V8", "M15.2 3.2 V8", "M7.4 8 H16.6 V13.4 C16.6 16.4 14.6 18.2 12 18.2 C9.4 18.2 7.4 16.4 7.4 13.4 Z", "M12 18.2 V21"],
  notes: ["M6 4.2 H15.6 L18.2 7 V19.8 H6 Z", "M15.4 4.4 V7.2 H18", "M8.4 10.4 H14.6", "M8.4 13.6 H14", "M8.4 16.6 H12.2"],
};

export type SketchName = keyof typeof PATHS | ItemKind;

export function SketchIcon({ name, className }: { name: SketchName; className?: string }) {
  const paths = PATHS[name] ?? PATHS.notes;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
