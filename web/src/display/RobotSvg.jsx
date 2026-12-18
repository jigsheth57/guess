export default function RobotSvg() {
  return (
<svg viewBox="-50 -50 100 100">
            <defs>
              <radialGradient id="body" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#ffffff"/><stop offset="1" stopColor="#cfd3d8"/></radialGradient>
              <radialGradient id="glass" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#4b525c"/><stop offset="1" stopColor="#15181d"/></radialGradient>
              <radialGradient id="turret" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#6b7280"/><stop offset="1" stopColor="#0b0d10"/></radialGradient>
            </defs>
            
            <g transform="translate(34,26)"><g className="brush">
              <line x1="-9" y1="0" x2="9" y2="0" stroke="#ff7a1a" strokeWidth="3" strokeLinecap="round"/>
              <line x1="-4.5" y1="-7.8" x2="4.5" y2="7.8" stroke="#ff7a1a" strokeWidth="3" strokeLinecap="round"/>
              <line x1="4.5" y1="-7.8" x2="-4.5" y2="7.8" stroke="#ff7a1a" strokeWidth="3" strokeLinecap="round"/>
              <circle r="2.4" fill="#333"/></g></g>
            <circle r="48" fill="url(#body)" stroke="#9aa0a8" strokeWidth="1.5"/>
            
            <path d="M 34 -33 A 48 48 0 0 1 34 33" fill="none" stroke="#2b2f36" strokeWidth="5" strokeLinecap="round"/>
            <circle r="38" fill="url(#glass)"/>
            <circle r="38" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1"/>
            
            <circle cx="-4" cy="0" r="13" fill="url(#turret)" stroke="#000" strokeOpacity=".5"/>
            <circle cx="-7" cy="-4" r="3.2" fill="#fff" fillOpacity=".45"/>
            
            <circle cx="-24" cy="0" r="5.2" fill="#10151a" stroke="#6b7280" strokeWidth=".8"/>
            <circle cx="-24" cy="0" r="2.4" fill="#4ade80"><animate attributeName="opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></circle>
            <path d="M 16 -22 L 30 -12" stroke="#fff" strokeOpacity=".12" strokeWidth="3" strokeLinecap="round"/>
          </svg>
  );
}
