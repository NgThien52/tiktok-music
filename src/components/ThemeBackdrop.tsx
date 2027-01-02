import React from 'react';
import { AppThemePreset } from '../models/themes';

interface ThemeBackdropProps {
  preset: AppThemePreset;
  /** 'fullscreen' cho nền toàn ứng dụng, 'card' cho poster/preview */
  variant?: 'fullscreen' | 'card';
}

export const ThemeBackdrop: React.FC<ThemeBackdropProps> = ({ preset, variant = 'fullscreen' }) => {
  const isFull = variant === 'fullscreen';
  const wrapClass = isFull
    ? 'pointer-events-none fixed inset-0 -z-10 overflow-hidden'
    : 'pointer-events-none absolute inset-0 overflow-hidden';

  const id = preset.id;
  const accent = preset.vars.accent;

  // Nếu chủ đề có hình nền tranh nghệ thuật riêng
  if (preset.wallpaperUrl) {
    return (
      <div
        className={wrapClass}
        style={{
          backgroundColor: preset.vars.bgMain,
        }}
      >
        <img
          src={preset.wallpaperUrl}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center"
        />
        {isFull && preset.overlayGradient && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: preset.overlayGradient,
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={wrapClass}
      style={{
        backgroundColor: preset.vars.bgMain,
        backgroundImage: preset.posterBg,
      }}
    >
      {id === 'lantern-river' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="lrGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(195 290) rotate(90) scale(340 240)">
              <stop stopColor="#F59E0B" stopOpacity="0.24" />
              <stop offset="1" stopColor="#120D1B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lrLantern" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0.5 0.5) scale(1)">
              <stop stopColor="#FEF08A" />
              <stop offset="0.55" stopColor="#F59E0B" />
              <stop offset="1" stopColor="#B45309" stopOpacity="0.1" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#lrGlow)" />
          {/* Đèn lồng bay lên trời đêm */}
          {[
            [78, 165, 18, 24, 0.9], [285, 120, 14, 19, 0.85], [195, 220, 24, 32, 0.95],
            [325, 280, 16, 22, 0.82], [58, 340, 13, 18, 0.75], [140, 110, 11, 15, 0.7],
            [250, 360, 19, 25, 0.88], [110, 460, 15, 20, 0.78], [305, 495, 12, 16, 0.72],
          ].map(([x, y, w, h, op], idx) => (
            <g key={idx} opacity={op}>
              <ellipse cx={x} cy={y} rx={w * 1.45} ry={h * 1.25} fill="#F59E0B" fillOpacity="0.18" />
              <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={w * 0.42} fill="#FBBF24" />
              <rect x={x - w * 0.3} y={y - h * 0.25} width={w * 0.6} height={h * 0.55} rx={w * 0.25} fill="#FEF9C3" fillOpacity="0.85" />
            </g>
          ))}
          {/* Mặt sông phản chiếu ánh đèn lồng */}
          <rect y="640" width="390" height="204" fill="#0B0814" fillOpacity="0.65" />
          <ellipse cx="195" cy="705" rx="95" ry="12" fill="#F59E0B" fillOpacity="0.22" />
          <ellipse cx="95" cy="755" rx="58" ry="8" fill="#FBBF24" fillOpacity="0.18" />
          <ellipse cx="290" cy="740" rx="64" ry="9" fill="#F59E0B" fillOpacity="0.2" />
        </svg>
      )}

      {id === 'desert-dusk' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="ddSun" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(195 290) rotate(90) scale(210)">
              <stop stopColor="#FB923C" stopOpacity="0.72" />
              <stop offset="0.55" stopColor="#C2410C" stopOpacity="0.28" />
              <stop offset="1" stopColor="#1D1116" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#ddSun)" />
          <circle cx="195" cy="285" r="68" fill="#FDBA74" fillOpacity="0.82" />
          <circle cx="318" cy="110" r="2.2" fill="#FEF3C7" fillOpacity="0.7" />
          <circle cx="72" cy="135" r="1.8" fill="#FEF3C7" fillOpacity="0.6" />
          {/* Cồn cát sa mạc tầng lớp */}
          <path d="M-20 490C80 430 185 520 295 465C345 440 380 455 410 470V844H-20Z" fill="#7C2D12" fillOpacity="0.65" />
          <path d="M-20 585C110 525 225 625 410 555V844H-20Z" fill="#431407" fillOpacity="0.82" />
          <path d="M-20 690C105 640 245 735 410 665V844H-20Z" fill="#1C0A09" fillOpacity="0.92" />
        </svg>
      )}

      {id === 'bamboo-mist' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="bmSun" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(195 160) rotate(90) scale(290 230)">
              <stop stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="1" stopColor="#A7F3D0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#bmSun)" />
          {/* Thân trúc mờ sương hai bên */}
          <rect x="24" y="-10" width="12" height="864" rx="6" fill="#059669" fillOpacity="0.22" />
          <rect x="52" y="-10" width="8" height="864" rx="4" fill="#10B981" fillOpacity="0.16" />
          <rect x="332" y="-10" width="10" height="864" rx="5" fill="#047857" fillOpacity="0.2" />
          <rect x="358" y="-10" width="14" height="864" rx="7" fill="#059669" fillOpacity="0.24" />
          {/* Lá trúc thanh mảnh */}
          <ellipse cx="64" cy="145" rx="34" ry="7" transform="rotate(-24 64 145)" fill="#059669" fillOpacity="0.25" />
          <ellipse cx="82" cy="175" rx="28" ry="6" transform="rotate(14 82 175)" fill="#10B981" fillOpacity="0.22" />
          <ellipse cx="322" cy="215" rx="36" ry="7" transform="rotate(22 322 215)" fill="#047857" fillOpacity="0.24" />
          <ellipse cx="305" cy="248" rx="26" ry="6" transform="rotate(-16 305 248)" fill="#059669" fillOpacity="0.2" />
          {/* Sương sớm dưới đáy */}
          <path d="M-20 620C110 570 250 660 410 600V844H-20Z" fill="#FFFFFF" fillOpacity="0.48" />
        </svg>
      )}

      {id === 'smoke-dark' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="smoke1" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(95 140) rotate(50) scale(260 190)">
              <stop stopColor="#CBD5E1" stopOpacity="0.18" />
              <stop offset="1" stopColor="#181C23" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="smoke2" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(320 620) rotate(130) scale(290 210)">
              <stop stopColor="#94A3B8" stopOpacity="0.16" />
              <stop offset="1" stopColor="#181C23" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#smoke1)" />
          <rect width="390" height="844" fill="url(#smoke2)" />
          <path d="M-40 310C60 240 160 360 270 285C340 238 390 260 430 280" stroke="#E2E8F0" strokeOpacity="0.1" strokeWidth="28" strokeLinecap="round" />
          <path d="M-30 560C90 490 200 610 310 530C360 495 400 510 430 525" stroke="#CBD5E1" strokeOpacity="0.08" strokeWidth="22" strokeLinecap="round" />
        </svg>
      )}

      {id === 'midnight-blue' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="mbTop" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(195 150) rotate(90) scale(300 280)">
              <stop stopColor="#2563EB" stopOpacity="0.48" />
              <stop offset="1" stopColor="#030712" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="mbBot" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(195 720) rotate(90) scale(280 260)">
              <stop stopColor="#1D4ED8" stopOpacity="0.38" />
              <stop offset="1" stopColor="#030712" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#mbTop)" />
          <rect width="390" height="844" fill="url(#mbBot)" />
          <circle cx="195" cy="195" r="215" stroke="#60A5FA" strokeOpacity="0.55" strokeWidth="2.5" />
          <circle cx="195" cy="610" r="225" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="2.5" />
          <circle cx="195" cy="195" r="175" stroke="#93C5FD" strokeOpacity="0.18" strokeWidth="1" />
          <circle cx="195" cy="610" r="185" stroke="#60A5FA" strokeOpacity="0.16" strokeWidth="1" />
        </svg>
      )}

      {id === 'cosmic-retro' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <linearGradient id="crRibbon" x1="0" y1="680" x2="390" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="35%" stopColor="#C084FC" stopOpacity="0.58" />
              <stop offset="68%" stopColor="#F472B6" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#FB923C" stopOpacity="0.5" />
            </linearGradient>
            <radialGradient id="crPlanet" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(325 145) rotate(130) scale(92)">
              <stop stopColor="#E879F9" stopOpacity="0.7" />
              <stop offset="0.55" stopColor="#7E22CE" stopOpacity="0.45" />
              <stop offset="1" stopColor="#120D1C" stopOpacity="0" />
            </radialGradient>
            <filter id="crBlur" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>
          <circle cx="325" cy="145" r="78" fill="url(#crPlanet)" />
          <g filter="url(#crBlur)">
            <path d="M-60 660C70 500 180 560 440 240" stroke="url(#crRibbon)" strokeWidth="62" strokeLinecap="round" />
          </g>
          {[
            [42, 88, 1.8], [132, 64, 1.4], [220, 120, 2.2], [75, 240, 1.5],
            [180, 290, 1.8], [340, 310, 2], [58, 430, 1.6], [295, 480, 1.7],
            [140, 560, 2.1], [330, 640, 1.5], [88, 720, 1.9], [245, 760, 1.4],
          ].map(([cx, cy, r], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={r} fill="#FFFFFF" fillOpacity={idx % 2 === 0 ? 0.72 : 0.45} />
          ))}
        </svg>
      )}

      {id === 'obsidian-gold' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="ogGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(195 165) rotate(90) scale(280 240)">
              <stop stopColor="#EAB308" stopOpacity="0.28" />
              <stop offset="1" stopColor="#131316" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#ogGlow)" />
          <path d="M-40 270C95 190 250 340 430 230" stroke="#FACC15" strokeOpacity="0.22" strokeWidth="2.5" />
          <path d="M-40 300C95 220 250 370 430 260" stroke="#EAB308" strokeOpacity="0.12" strokeWidth="14" />
          <path d="M-40 610C120 530 260 660 430 570" stroke="#FDE047" strokeOpacity="0.16" strokeWidth="2" />
        </svg>
      )}

      {id === 'cream-vintage' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="cvSun" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(310 155) rotate(90) scale(165)">
              <stop stopColor="#FDBA74" stopOpacity="0.55" />
              <stop offset="1" stopColor="#F2ECE1" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#cvSun)" />
          <circle cx="310" cy="155" r="56" fill="#EA580C" fillOpacity="0.14" />
          <path d="M-30 580C90 520 220 635 420 555V844H-30Z" fill="#D97706" fillOpacity="0.09" />
          <path d="M-30 680C120 620 260 720 420 655V844H-30Z" fill="#C2410C" fillOpacity="0.08" />
        </svg>
      )}

      {id === 'cloud-light' && (
        <svg className="h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="clTop" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(90 120) rotate(45) scale(280 220)">
              <stop stopColor="#FFFFFF" stopOpacity="0.8" />
              <stop offset="1" stopColor="#E4E9F0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#clTop)" />
          <circle cx="330" cy="670" r="180" fill={accent} fillOpacity="0.06" />
          <path d="M-30 520C110 470 250 560 420 495V844H-30Z" fill="#FFFFFF" fillOpacity="0.38" />
        </svg>
      )}
    </div>
  );
};
