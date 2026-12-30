import mascotAvatarBaseUrl from '../assets/mascot-avatar-base.webp'
import mascotHeroBaseUrl from '../assets/mascot-hero-base.webp'
import mascotPeekBaseUrl from '../assets/mascot-peek-base.webp'

/** 4-point diamond icon matching DataBuddy's credit/token indicator. */
export function DiamondIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3c.5 4.5 4.5 8.5 9 9-4.5.5-8.5 4.5-9 9-.5-4.5-4.5-8.5-9-9 4.5-.5 8.5-4.5 9-9Z" />
    </svg>
  )
}

/** Live 3D ceramic DataBuddy mascot avatar with blinking eyes, scan mode, and hover smile. */
export function BrandAvatar({ size = 26, live = false }: { size?: number; live?: boolean }) {
  return (
    <span
      className={`cv-brand-avatar${live ? ' is-live' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img src={mascotAvatarBaseUrl} alt="" className="cv-brand-avatar-img" draggable={false} />
      <svg className="cv-mascot-eyes cv-avatar-eyes" viewBox="0 0 128 128" fill="none">
        <g className="cv-eye-track">
          <g className="cv-eye-normal">
            <rect className="cv-eye-blink" x="53" y="68" width="16" height="25" rx="8" />
            <rect className="cv-eye-blink" x="89" y="68" width="15" height="25" rx="7.5" />
          </g>
          <g className="cv-eye-happy">
            <path d="M51 83 Q61 70 71 83" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M87 83 Q96.5 70 106 83" strokeWidth="6.5" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </span>
  )
}

/** Sitting 3D DataBuddy mascot holding a laptop with live chart-arrow eyes. */
export function BrandMascotHero() {
  return (
    <span className="cv-mascot-hero" aria-hidden="true">
      <img src={mascotHeroBaseUrl} alt="" className="cv-mascot-layer-img" draggable={false} />
      <svg className="cv-mascot-eyes cv-hero-eyes" viewBox="0 0 307 384" fill="none">
        <g className="cv-eye-track">
          <g className="cv-eye-normal">
            <g className="cv-eye-blink">
              <rect x="112" y="159" width="7.5" height="17" rx="3.5" />
              <rect x="123" y="150" width="8" height="26" rx="3.5" />
              <path d="M134 146 L142.5 130 L152 146 H147.2 V173.5 C147.2 175.4 145.6 177 143.7 177 H141.3 C139.4 177 137.8 175.4 137.8 173.5 V146 Z" />
            </g>
            <g className="cv-eye-blink">
              <rect x="199" y="159" width="6.5" height="16.5" rx="3.2" />
              <rect x="208.5" y="150" width="7" height="25.5" rx="3.2" />
              <path d="M217.5 146 L225 130 L233 146 H229 V173 C229 175 227.5 176.5 225.7 176.5 H224 C222.2 176.5 220.8 175 220.8 173 V146 Z" />
            </g>
          </g>
          <g className="cv-eye-happy">
            <path d="M114 160 Q132 138 150 160" strokeWidth="9" strokeLinecap="round" />
            <path d="M200 160 Q216 138 232 160" strokeWidth="8.5" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </span>
  )
}

/** Peeking 3D mascot perched on the welcome composer. */
export function BrandMascotPeek() {
  return (
    <span className="cv-mascot-peek" aria-hidden="true">
      <img src={mascotPeekBaseUrl} alt="" className="cv-mascot-layer-img" draggable={false} />
      <svg className="cv-mascot-eyes cv-peek-eyes" viewBox="0 0 288 207" fill="none">
        <g className="cv-peek-gaze">
          <rect className="cv-eye-blink" x="88" y="114" width="21" height="40" rx="10.5" />
          <path
            className="cv-eye-star"
            d="M184 113 C186 127 192 133 205 135 C192 137 186 143 184 157 C182 143 176 137 163 135 C176 133 182 127 184 113 Z"
          />
        </g>
      </svg>
    </span>
  )
}
