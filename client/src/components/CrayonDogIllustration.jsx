const CrayonDogIllustration = ({ type = "park" }) => {
  if (type === "snack") {
    return (
      <svg viewBox="0 0 400 250" className="w-full h-full bg-[#FFFDF7]">
        <defs>
          <filter id="crayon2" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" />
          </filter>
        </defs>
        <rect x="0" y="0" width="400" height="250" fill="#FFF9E6" />
        <path d="M0 190 Q100 185 200 192 T400 188 L400 250 L0 250 Z" fill="#FDE68A" filter="url(#crayon2)" />
        <path d="M70 50 L75 65 L90 65 L78 75 L82 90 L70 80 L58 90 L62 75 L50 65 L65 65 Z" fill="#FBBF24" stroke="#D97706" strokeWidth="2.5" strokeLinejoin="round" filter="url(#crayon2)" />
        <path d="M330 40 L334 50 L345 50 L336 57 L339 68 L330 61 L321 68 L324 57 L315 50 L326 50 Z" fill="#F472B6" stroke="#DB2777" strokeWidth="2" strokeLinejoin="round" filter="url(#crayon2)" />
        <ellipse cx="275" cy="195" rx="48" ry="16" fill="#F87171" stroke="#B91C1C" strokeWidth="3" filter="url(#crayon2)" />
        <circle cx="265" cy="184" r="13" fill="#F59E0B" stroke="#B45309" strokeWidth="2.5" filter="url(#crayon2)" />
        <circle cx="285" cy="182" r="14" fill="#FBBF24" stroke="#B45309" strokeWidth="2.5" filter="url(#crayon2)" />
        <circle cx="275" cy="173" r="12" fill="#F59E0B" stroke="#B45309" strokeWidth="2.5" filter="url(#crayon2)" />
        <ellipse cx="155" cy="160" rx="38" ry="44" fill="#EAB308" stroke="#78350F" strokeWidth="3.5" filter="url(#crayon2)" />
        <circle cx="155" cy="105" r="36" fill="#FACC15" stroke="#78350F" strokeWidth="3.5" filter="url(#crayon2)" />
        <path d="M124 85 Q105 95 112 125 Q125 120 130 100 Z" fill="#A16207" stroke="#78350F" strokeWidth="3" filter="url(#crayon2)" />
        <path d="M186 85 Q205 95 198 125 Q185 120 180 100 Z" fill="#A16207" stroke="#78350F" strokeWidth="3" filter="url(#crayon2)" />
        <circle cx="143" cy="100" r="5" fill="#1F2937" />
        <circle cx="141" cy="98" r="1.8" fill="#FFFFFF" />
        <circle cx="169" cy="100" r="5" fill="#1F2937" />
        <circle cx="167" cy="98" r="1.8" fill="#FFFFFF" />
        <ellipse cx="156" cy="112" rx="6" ry="4.5" fill="#1F2937" />
        <path d="M146 121 Q156 132 166 121" fill="none" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
        <path d="M152 125 Q156 136 161 125" fill="#FB7185" stroke="#BE123C" strokeWidth="2" />
        <path d="M215 110 C215 102, 203 102, 203 111 C203 118, 215 126, 215 126 C215 126, 227 118, 227 111 C227 102, 215 102, 215 110 Z" fill="#F43F5E" filter="url(#crayon2)" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 400 250" className="w-full h-full bg-[#FFFDF7]">
      <defs>
        <filter id="crayon" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.055" numOctaves="3" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.2" />
        </filter>
      </defs>
      <rect x="0" y="0" width="400" height="175" fill="#E0F2FE" />
      <circle cx="58" cy="48" r="24" fill="#FACC15" stroke="#EA580C" strokeWidth="3.5" filter="url(#crayon)" />
      <g stroke="#EA580C" strokeWidth="3" strokeLinecap="round" filter="url(#crayon)">
        <line x1="58" y1="12" x2="58" y2="20" />
        <line x1="58" y1="76" x2="58" y2="84" />
        <line x1="22" y1="48" x2="30" y2="48" />
        <line x1="86" y1="48" x2="94" y2="48" />
        <line x1="33" y1="23" x2="39" y2="29" />
        <line x1="77" y1="67" x2="83" y2="73" />
        <line x1="83" y1="23" x2="77" y2="29" />
        <line x1="39" y1="67" x2="33" y2="73" />
      </g>
      <path d="M275 55 Q285 38 302 45 Q318 33 332 48 Q348 48 345 64 Q332 72 280 68 Q265 65 275 55 Z" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="2.8" filter="url(#crayon)" />
      <path d="M0 165 Q120 148 240 162 T400 155 L400 250 L0 250 Z" fill="#86EFAC" stroke="#22C55E" strokeWidth="3" filter="url(#crayon)" />
      <circle cx="305" cy="188" r="21" fill="#F87171" stroke="#B91C1C" strokeWidth="3" filter="url(#crayon)" />
      <path d="M292 178 Q305 190 318 178" fill="none" stroke="#FEF08A" strokeWidth="2.5" filter="url(#crayon)" />
      <path d="M122 155 Q95 135 102 122" fill="none" stroke="#92400E" strokeWidth="7" strokeLinecap="round" filter="url(#crayon)" />
      <ellipse cx="165" cy="165" rx="45" ry="30" fill="#FDE047" stroke="#854D0E" strokeWidth="3.5" filter="url(#crayon)" />
      <line x1="135" y1="188" x2="128" y2="215" stroke="#854D0E" strokeWidth="6" strokeLinecap="round" filter="url(#crayon)" />
      <line x1="152" y1="190" x2="155" y2="218" stroke="#854D0E" strokeWidth="6" strokeLinecap="round" filter="url(#crayon)" />
      <line x1="185" y1="190" x2="182" y2="218" stroke="#854D0E" strokeWidth="6" strokeLinecap="round" filter="url(#crayon)" />
      <line x1="200" y1="186" x2="212" y2="212" stroke="#854D0E" strokeWidth="6" strokeLinecap="round" filter="url(#crayon)" />
      <circle cx="212" cy="132" r="33" fill="#FACC15" stroke="#854D0E" strokeWidth="3.5" filter="url(#crayon)" />
      <path d="M188 110 Q172 122 178 145 Q192 140 194 122 Z" fill="#A16207" stroke="#854D0E" strokeWidth="3" filter="url(#crayon)" />
      <path d="M235 110 Q252 122 246 145 Q232 140 230 122 Z" fill="#A16207" stroke="#854D0E" strokeWidth="3" filter="url(#crayon)" />
      <path d="M198 126 Q203 119 208 126" fill="none" stroke="#1F2937" strokeWidth="3" strokeLinecap="round" />
      <path d="M218 126 Q223 119 228 126" fill="none" stroke="#1F2937" strokeWidth="3" strokeLinecap="round" />
      <circle cx="213" cy="135" r="5" fill="#1F2937" />
      <path d="M204 143 Q213 153 222 143" fill="none" stroke="#854D0E" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M210 147 Q214 157 219 147" fill="#FB7185" stroke="#BE123C" strokeWidth="2" />
      <circle cx="70" cy="205" r="6" fill="#F472B6" filter="url(#crayon)" />
      <circle cx="70" cy="205" r="2.5" fill="#FACC15" />
      <circle cx="355" cy="212" r="7" fill="#C084FC" filter="url(#crayon)" />
      <circle cx="355" cy="212" r="3" fill="#FACC15" />
    </svg>
  );
};

export default CrayonDogIllustration;
