import { COUNTRY_BY_CODE, CountryCode } from '../game/countryFlags';

interface CountryFlagProps {
  code: CountryCode;
  className?: string;
}

export function CountryFlag({ code, className = 'h-4 w-6' }: CountryFlagProps) {
  const info = COUNTRY_BY_CODE[code] ?? COUNTRY_BY_CODE.US;
  return (
    <svg
      viewBox="0 0 36 24"
      className={`shrink-0 overflow-hidden rounded-[4px] border border-white/25 shadow-sm ${className}`}
      role="img"
      aria-label={`${info.name} Flag`}
    >
      {code === 'IN' && (
        <>
          <rect width="36" height="8" fill="#ff9933" />
          <rect y="8" width="36" height="8" fill="#ffffff" />
          <rect y="16" width="36" height="8" fill="#138808" />
          <circle cx="18" cy="12" r="3.1" fill="none" stroke="#000080" strokeWidth="1" />
          <circle cx="18" cy="12" r="0.9" fill="#000080" />
        </>
      )}
      {code === 'US' && (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          <rect y="0" width="36" height="2.4" fill="#b22234" />
          <rect y="4.8" width="36" height="2.4" fill="#b22234" />
          <rect y="9.6" width="36" height="2.4" fill="#b22234" />
          <rect y="14.4" width="36" height="2.4" fill="#b22234" />
          <rect y="19.2" width="36" height="2.4" fill="#b22234" />
          <rect y="21.6" width="36" height="2.4" fill="#b22234" />
          <rect width="16" height="13" fill="#3c3b6e" />
          <circle cx="4" cy="3.5" r="0.9" fill="#fff" />
          <circle cx="8" cy="3.5" r="0.9" fill="#fff" />
          <circle cx="12" cy="3.5" r="0.9" fill="#fff" />
          <circle cx="6" cy="6.5" r="0.9" fill="#fff" />
          <circle cx="10" cy="6.5" r="0.9" fill="#fff" />
          <circle cx="4" cy="9.5" r="0.9" fill="#fff" />
          <circle cx="8" cy="9.5" r="0.9" fill="#fff" />
          <circle cx="12" cy="9.5" r="0.9" fill="#fff" />
        </>
      )}
      {code === 'GB' && (
        <>
          <rect width="36" height="24" fill="#012169" />
          <path d="M0 0 L36 24 M36 0 L0 24" stroke="#ffffff" strokeWidth="4.4" />
          <path d="M0 0 L36 24 M36 0 L0 24" stroke="#c8102e" strokeWidth="2.2" />
          <rect y="8.5" width="36" height="7" fill="#ffffff" />
          <rect x="14.5" width="7" height="24" fill="#ffffff" />
          <rect y="10" width="36" height="4" fill="#c8102e" />
          <rect x="16" width="4" height="24" fill="#c8102e" />
        </>
      )}
      {code === 'CA' && (
        <>
          <rect width="9" height="24" fill="#d80621" />
          <rect x="9" width="18" height="24" fill="#ffffff" />
          <rect x="27" width="9" height="24" fill="#d80621" />
          <path
            d="M18 5 L20 10 L24 9 L21 14 L18.8 14 L18.8 19 L17.2 19 L17.2 14 L15 14 L12 9 L16 10 Z"
            fill="#d80621"
          />
        </>
      )}
      {(code === 'AU' || code === 'NZ') && (
        <>
          <rect width="36" height="24" fill="#00008b" />
          <rect y="4.2" width="15" height="3.6" fill="#ffffff" />
          <rect x="5.7" width="3.6" height="12" fill="#ffffff" />
          <rect y="5" width="15" height="2" fill="#ff0000" />
          <rect x="6.5" width="2" height="12" fill="#ff0000" />
          <circle cx="8" cy="17.5" r="2" fill={code === 'NZ' ? '#ef3340' : '#fff'} />
          <circle cx="26" cy="6" r="1.4" fill={code === 'NZ' ? '#ef3340' : '#fff'} />
          <circle cx="30" cy="10.5" r="1.4" fill={code === 'NZ' ? '#ef3340' : '#fff'} />
          <circle cx="23" cy="12" r="1.4" fill={code === 'NZ' ? '#ef3340' : '#fff'} />
          <circle cx="27" cy="18" r="1.6" fill={code === 'NZ' ? '#ef3340' : '#fff'} />
        </>
      )}
      {code === 'DE' && (
        <>
          <rect width="36" height="8" fill="#111111" />
          <rect y="8" width="36" height="8" fill="#dd0000" />
          <rect y="16" width="36" height="8" fill="#ffce00" />
        </>
      )}
      {code === 'CH' && (
        <>
          <rect width="36" height="24" fill="#d52b1e" />
          <rect x="15" y="4.5" width="6" height="15" fill="#ffffff" />
          <rect x="10.5" y="9" width="15" height="6" fill="#ffffff" />
        </>
      )}
      {code === 'NO' && (
        <>
          <rect width="36" height="24" fill="#ba0c2f" />
          <rect x="9" width="6.5" height="24" fill="#ffffff" />
          <rect y="8.8" width="36" height="6.5" fill="#ffffff" />
          <rect x="10.5" width="3.5" height="24" fill="#00205b" />
          <rect y="10.3" width="36" height="3.5" fill="#00205b" />
        </>
      )}
      {code === 'SE' && (
        <>
          <rect width="36" height="24" fill="#006aa7" />
          <rect x="10" width="5" height="24" fill="#fecc02" />
          <rect y="9.5" width="36" height="5" fill="#fecc02" />
        </>
      )}
      {code === 'DK' && (
        <>
          <rect width="36" height="24" fill="#c60c30" />
          <rect x="10" width="4.2" height="24" fill="#ffffff" />
          <rect y="9.9" width="36" height="4.2" fill="#ffffff" />
        </>
      )}
      {code === 'FI' && (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          <rect x="10" width="5.5" height="24" fill="#003580" />
          <rect y="9.2" width="36" height="5.5" fill="#003580" />
        </>
      )}
      {code === 'NL' && (
        <>
          <rect width="36" height="8" fill="#ae1c28" />
          <rect y="8" width="36" height="8" fill="#ffffff" />
          <rect y="16" width="36" height="8" fill="#21468b" />
        </>
      )}
      {code === 'IE' && (
        <>
          <rect width="12" height="24" fill="#169b62" />
          <rect x="12" width="12" height="24" fill="#ffffff" />
          <rect x="24" width="12" height="24" fill="#ff883e" />
        </>
      )}
      {code === 'KR' && (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          <path d="M12 12 A6 6 0 0 1 24 12 Z" fill="#cd2e3a" />
          <path d="M12 12 A6 6 0 0 0 24 12 Z" fill="#0047a0" />
          <rect x="4" y="4" width="6" height="2" fill="#111111" />
          <rect x="26" y="4" width="6" height="2" fill="#111111" />
          <rect x="4" y="18" width="6" height="2" fill="#111111" />
          <rect x="26" y="18" width="6" height="2" fill="#111111" />
        </>
      )}
      {code === 'AE' && (
        <>
          <rect x="9" width="27" height="8" fill="#00732f" />
          <rect x="9" y="8" width="27" height="8" fill="#ffffff" />
          <rect x="9" y="16" width="27" height="8" fill="#111111" />
          <rect width="9" height="24" fill="#ff0000" />
        </>
      )}
      {code === 'SG' && (
        <>
          <rect width="36" height="12" fill="#ef3340" />
          <rect y="12" width="36" height="12" fill="#ffffff" />
          <circle cx="7.5" cy="6" r="3.6" fill="#ffffff" />
          <circle cx="9.2" cy="6" r="3.1" fill="#ef3340" />
          <circle cx="11.5" cy="4.3" r="0.8" fill="#ffffff" />
          <circle cx="13.2" cy="6" r="0.8" fill="#ffffff" />
          <circle cx="12" cy="8" r="0.8" fill="#ffffff" />
        </>
      )}
      {code === 'JP' && (
        <>
          <rect width="36" height="24" fill="#ffffff" />
          <circle cx="18" cy="12" r="6.5" fill="#bc002d" />
        </>
      )}
      {code === 'FR' && (
        <>
          <rect width="12" height="24" fill="#0055a4" />
          <rect x="12" width="12" height="24" fill="#ffffff" />
          <rect x="24" width="12" height="24" fill="#ef4135" />
        </>
      )}
      {code === 'BR' && (
        <>
          <rect width="36" height="24" fill="#009c3b" />
          <polygon points="18,3.5 31,12 18,20.5 5,12" fill="#ffdf00" />
          <circle cx="18" cy="12" r="4.8" fill="#002776" />
        </>
      )}
    </svg>
  );
}
