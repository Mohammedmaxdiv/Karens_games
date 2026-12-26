import type { ReactNode } from 'react';
import type { CharacterAnimState } from '../engine/characterAnimator';

export interface HudIconProps {
  className?: string;
}

const svgBase = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

/** 1. Walk silhouette */
export function IconWalk({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="12" cy="4.5" r="1.9" fill="currentColor" stroke="none" />
      <path d="M12 7.5v5l-2.5 5.5" />
      <path d="M12 12.5l3 5.5" />
      <path d="M9.5 10l2.5-1.5 2.8 1.8" />
    </svg>
  );
}

/** 2. Run / Sprint silhouette */
export function IconRun({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="14.5" cy="4.5" r="1.9" fill="currentColor" stroke="none" />
      <path d="M9 9.5l3.5-1.5 2.5 2.5 2.5-.5" />
      <path d="M12.5 8l-1.5 5-3.5 3.5" />
      <path d="M11 13l4.2 1.8 1.3 4.2" />
    </svg>
  );
}

/** High-speed sprint silhouette with speed trails */
export function IconSprint({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="15.5" cy="4.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M3 8h4M2 12h3M4 16h3" />
      <path d="M9.5 9.5l4-1.5 2.5 2.2 2.5-.7" />
      <path d="M13.5 8l-1.5 4.5-3.5 4" />
      <path d="M12 12.5l4.5 1.5 1 4" />
    </svg>
  );
}

/** 3. Jump silhouette */
export function IconJump({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="12" cy="4.5" r="1.9" fill="currentColor" stroke="none" />
      <path d="M7.5 6.5l4.5 2.5 4.5-2.5" />
      <path d="M12 9v4.5" />
      <path d="M12 13.5l-3.5 3.5 1.2 2" />
      <path d="M12 13.5l3.5 2.5-1 3" />
    </svg>
  );
}

/** Double jump with air ring below feet */
export function IconDoubleJump({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="12" cy="4" r="1.7" fill="currentColor" stroke="none" />
      <path d="M8.5 6.5l3.5 2 3.5-2" />
      <path d="M12 8.5v4l-2.5 2.5M12 12.5l2.5 2.5" />
      <ellipse cx="12" cy="19.2" rx="5.5" ry="1.6" />
    </svg>
  );
}

/** 4. Crouch silhouette */
export function IconCrouch({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="13.5" cy="7.5" r="1.9" fill="currentColor" stroke="none" />
      <path d="M13 10.2l-3.5 2.3 2.5 2.5-2 4" />
      <path d="M13 10.5l3 2.5-1 4.5" />
      <path d="M6 19h12" strokeWidth="1.4" opacity="0.65" />
    </svg>
  );
}

/** 5. Prone / lying flat silhouette */
export function IconProne({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="18.2" cy="12.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M4 16.5h13l2-2" />
      <path d="M15.5 16.5l1.8-2.2" />
      <path d="M3 19h18" strokeWidth="1.4" opacity="0.6" />
    </svg>
  );
}

/** 6. Attack (Bold solid-silhouette punch fist matching reference HUD) */
export function IconFistAttack({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path
        d="M6.5 11.2V8a1.4 1.4 0 0 1 2.8 0v2.6h.4V7.2a1.4 1.4 0 0 1 2.8 0v3.4h.4V7.6a1.4 1.4 0 0 1 2.8 0v3h.3V8.9a1.35 1.35 0 0 1 2.7 0v5.3c0 3-2.2 5.3-5.4 5.3h-2.5c-2.6 0-4.7-1.5-5.6-4l-.6-1.8a1.4 1.4 0 0 1 2.5-1.2l.8 1.4"
        fill="currentColor"
        fillOpacity="0.88"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path d="M8.8 10.6V13M12 10.6V13M15.2 10.6V13M6.8 14h8.6" stroke="#050b0e" strokeWidth="1.35" />
    </svg>
  );
}

/** 7. Defense (Sky-blue Shield) */
export function IconShieldBlock({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path
        d="M12 3.5l7 2.8v5.2c0 4.6-2.9 7.8-7 9.5-4.1-1.7-7-4.9-7-9.5V6.3l7-2.8z"
        fill="currentColor"
        fillOpacity="0.2"
      />
      <path d="M12 7.5v8.5M8.5 11.2h7" strokeWidth="1.6" />
    </svg>
  );
}

/** 8. Dodge / Evade dash silhouette */
export function IconDodgeDash({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="15.5" cy="5.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M3.5 9.5h4.5M2.5 13h4" />
      <path d="M9.5 11.5l4-2.5 2.8 2.5" />
      <path d="M12.5 9.8L10 14.5l4.2 1.2 1.3 3.3" />
      <path d="M10 14.5L7 18" />
    </svg>
  );
}

/** 9. Interact (Open Palm Hand ✋) */
export function IconInteractHand({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M8 12.5V6.5a1.1 1.1 0 0 1 2.2 0V11" />
      <path d="M10.2 11V4.8a1.1 1.1 0 0 1 2.2 0V11" />
      <path d="M12.4 11V5.4a1.1 1.1 0 0 1 2.2 0V11.5" />
      <path d="M14.6 11.5V7.6a1.1 1.1 0 0 1 2.2 0v6.2c0 3.2-2.2 5.7-5.2 5.7h-1.2c-2.3 0-4.2-1.5-4.9-3.8l-1-3.1a1.1 1.1 0 0 1 2-.9l1.5 2.1" />
    </svg>
  );
}

/** 10. Enter Car silhouette */
export function IconCarEnter({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path
        d="M5 12l1.8-4.4A2 2 0 0 1 8.7 6.4h6.6a2 2 0 0 1 1.9 1.2L19 12"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <rect x="3.5" y="12" width="17" height="5" rx="1.6" fill="currentColor" fillOpacity="0.16" />
      <circle cx="7" cy="17.5" r="1.6" />
      <circle cx="17" cy="17.5" r="1.6" />
      <path d="M6.5 14.5h1.8M15.7 14.5h1.8" strokeWidth="1.8" />
    </svg>
  );
}

/** 11. Exit Car silhouette (vehicle + outward arrow) */
export function IconCarExit({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M4 17V7.5A1.5 1.5 0 0 1 5.5 6h5.5l2 3v8" />
      <path d="M4 13h7" />
      <path d="M14 12h6.5m-2.5-2.5l2.5 2.5-2.5 2.5" />
    </svg>
  );
}

/** 12. Steering Wheel */
export function IconSteeringWheel({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M4 11h6m4 0h6M12 14.2V20" />
    </svg>
  );
}

/** Vehicle Horn (بوري) */
export function IconHorn({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M4 14.5h4.5L15 18V6L8.5 9.5H4a1.2 1.2 0 0 0-1.2 1.2v2.6A1.2 1.2 0 0 0 4 14.5z" fill="currentColor" fillOpacity="0.16" />
      <path d="M18 9.2a4 4 0 0 1 0 5.6M20.3 7a7 7 0 0 1 0 10" />
    </svg>
  );
}

/** 13. Swimming silhouette + waves */
export function IconSwim({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="16.5" cy="7.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M6.5 11.5l4-2 3.2 2.2" />
      <path d="M3 16c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" />
      <path d="M4 19.5c1.5-.8 3-.8 4.5 0s3 .8 4.5 0 3-.8 4.5 0 2.5.8 3.5.2" opacity="0.7" />
    </svg>
  );
}

/** 14. Climbing wall silhouette */
export function IconClimb({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M5 3v18" strokeWidth="2.2" />
      <path d="M5 7h2.5M5 13h2.5" />
      <circle cx="12.5" cy="5.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M7.5 7l4.5 1.8 2.5 3.2" />
      <path d="M12 8.8l-.5 4.7-4 2" />
      <path d="M11.5 13.5l3.5 2.5-1 4" />
    </svg>
  );
}

/** Flip / Somersault pose icon */
export function IconFlip({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3" />
      <path d="M4.5 16.5V12H9" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Roll pose icon */
export function IconRoll({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="12" cy="12" r="5" strokeDasharray="3 2" />
      <circle cx="12" cy="10.2" r="1.6" fill="currentColor" stroke="none" />
      <path d="M9.5 14a3.2 3.2 0 0 0 5 0" />
    </svg>
  );
}

/** Slide pose icon */
export function IconSlide({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="9.5" cy="6.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M10.5 9.2l2.5 4.3 6 1.5" />
      <path d="M10.5 9.5L7 12.5" />
      <path d="M4 18.5h16" opacity="0.6" />
    </svg>
  );
}

/** Wall jump icon */
export function IconWallJump({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M4.5 4v16" strokeWidth="2.2" />
      <circle cx="15" cy="6.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M14.5 9l-3 3.5-3.5-1" />
      <path d="M11.5 12.5l4.5 2.5-1.5 4" />
      <path d="M9 17.5l3-3" />
    </svg>
  );
}

/** Hang on ledge icon */
export function IconHangEdge({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M4 6h16" strokeWidth="2.2" />
      <circle cx="12" cy="9.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M9 6l1 5.5M15 6l-1 5.5" />
      <path d="M10 11.5h4l-.5 5-2 3.5M13.5 16.5l1.5 3.5" />
    </svg>
  );
}

/** Dive icon */
export function IconDive({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="16.5" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <path d="M6.5 6.5l7.5 4.2 4 3" />
      <path d="M3 18c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 6 0" />
    </svg>
  );
}

/** Sit on chair icon */
export function IconSit({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="10.5" cy="5.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M10.5 8v5.5h5v4.5" />
      <path d="M6.5 10.5v8.5M6.5 15.5h7.5v3.5" opacity="0.7" />
    </svg>
  );
}

/** Open Door icon */
export function IconDoorOpen({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M6 20V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 16 5v15" />
      <path d="M4 20h16" />
      <circle cx="13.2" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Loot Chest / Pickup icon */
export function IconPickupLoot({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M4.5 9.5l7.5-4 7.5 4v5.5l-7.5 4-7.5-4V9.5z" fill="currentColor" fillOpacity="0.16" />
      <path d="M4.5 9.5L12 13.5l7.5-4M12 13.5V19" />
    </svg>
  );
}

/** Steer Left Arrow */
export function IconArrowLeft({ className = 'h-6 w-6' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M19 12H5m6-6l-6 6 6 6" strokeWidth="2.3" />
    </svg>
  );
}

/** Steer Right Arrow */
export function IconArrowRight({ className = 'h-6 w-6' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M5 12h14m-6-6l6 6-6 6" strokeWidth="2.3" />
    </svg>
  );
}

/** Pedal icon (Gas / Brake generic) */
export function IconPedal({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M8 5h8l1.2 13.5a1.2 1.2 0 0 1-1.2 1.3H8a1.2 1.2 0 0 1-1.2-1.3L8 5z" fill="currentColor" fillOpacity="0.18" />
      <path d="M9.5 9h5M9.2 12.5h5.6M9 16h6" strokeWidth="1.6" />
    </svg>
  );
}

/** Distinct Gas / Accelerator Pedal (tall angled pedal + upward speed chevrons) */
export function IconGasPedal({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M7.5 19.5l2.2-11.5h6.8l-1 11.5z" fill="currentColor" fillOpacity="0.28" />
      <path d="M9.2 15.8h6M9.8 12.5h5.6" strokeWidth="1.6" />
      <path d="M10.5 6.8l3.2-2.8 3.2 2.8" strokeWidth="2.1" />
    </svg>
  );
}

/** Distinct Brake Pedal (wide flat pedal + stop bar) */
export function IconBrakePedal({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <rect x="4.5" y="10.5" width="15" height="8.5" rx="2" fill="currentColor" fillOpacity="0.28" />
      <path d="M7.5 13.5v2.5M12 13.5v2.5M16.5 13.5v2.5" strokeWidth="1.8" />
      <path d="M8 6.5h8" strokeWidth="2.4" />
    </svg>
  );
}

/** Inventory Backpack icon */
export function IconInventoryBag({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M9 6.5V5a3 3 0 0 1 6 0v1.5" />
      <rect x="5" y="6.5" width="14" height="13.5" rx="3" fill="currentColor" fillOpacity="0.16" />
      <path d="M5 12h14M9.5 12v2.5M14.5 12v2.5" strokeWidth="1.7" />
    </svg>
  );
}

/** Close X icon */
export function IconClose({ className = 'h-4 w-4' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M6 6l12 12M18 6L6 18" strokeWidth="2.2" />
    </svg>
  );
}

/** Maps showcase movement IDs to dedicated pose SVG icons */
export function getMovementPoseIcon(state: CharacterAnimState, className = 'h-5 w-5'): ReactNode {
  switch (state) {
    case 'walk':
      return <IconWalk className={className} />;
    case 'run':
      return <IconRun className={className} />;
    case 'sprint':
      return <IconSprint className={className} />;
    case 'jump':
    case 'land':
      return <IconJump className={className} />;
    case 'double_jump':
      return <IconDoubleJump className={className} />;
    case 'front_flip':
    case 'backflip':
      return <IconFlip className={className} />;
    case 'roll':
      return <IconRoll className={className} />;
    case 'slide':
      return <IconSlide className={className} />;
    case 'crouch':
      return <IconCrouch className={className} />;
    case 'prone':
      return <IconProne className={className} />;
    case 'climb_wall':
      return <IconClimb className={className} />;
    case 'wall_jump':
      return <IconWallJump className={className} />;
    case 'hang_edge':
      return <IconHangEdge className={className} />;
    case 'swim':
      return <IconSwim className={className} />;
    case 'dive':
      return <IconDive className={className} />;
    case 'sit':
      return <IconSit className={className} />;
    case 'drive_car':
      return <IconSteeringWheel className={className} />;
    case 'open_door':
      return <IconDoorOpen className={className} />;
    case 'pickup_loot':
      return <IconPickupLoot className={className} />;
    case 'attack':
      return <IconFistAttack className={className} />;
    case 'plunge_attack':
      return <IconPlungeAttack className={className} />;
    case 'block':
      return <IconShieldBlock className={className} />;
    case 'dodge':
      return <IconDodgeDash className={className} />;
    default:
      return <IconWalk className={className} />;
  }
}

/** Crisp crossed/angled sword icon for weapon toggle & sword attacks */
export function IconSword({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M19.5 4.5L9.5 14.5" strokeWidth="2.1" />
      <path d="M19.5 4.5l-4.2 1.1L7.8 13l3.2 3.2 7.4-7.5 1.1-4.2z" fill="currentColor" fillOpacity="0.24" />
      <path d="M6.8 11.8l5.4 5.4" strokeWidth="2.2" />
      <path d="M8.8 15.2l-3.6 3.6" strokeWidth="2.2" />
      <circle cx="4.5" cy="19.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Aerial dive / plunge sword strike downward icon */
export function IconPlungeAttack({ className = 'h-5 w-5' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <path d="M12 3v12.5" strokeWidth="2.2" />
      <path d="M8.5 7.5h7" strokeWidth="2" />
      <path d="M9.5 13l2.5 3.5 2.5-3.5" fill="currentColor" fillOpacity="0.3" />
      <ellipse cx="12" cy="18.8" rx="7" ry="2" />
    </svg>
  );
}

/** Concentric radial speed gauge icon for 3-zone integrated speed mode */
export function IconSpeedGauge({ className = 'h-4 w-4' }: HudIconProps) {
  return (
    <svg {...svgBase} className={className}>
      <circle cx="12" cy="12" r="9" opacity="0.55" />
      <circle cx="12" cy="12" r="5.5" opacity="0.8" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

