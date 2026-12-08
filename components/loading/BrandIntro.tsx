import BrandIntroController from "@/components/loading/BrandIntroController";
import { BRAND_INTRO_STORAGE_KEY } from "@/components/loading/intro-constants";
import {
  CAR_BODY_PATH,
  CAR_DETAIL_PATHS,
  CAR_GROUND_Y,
  CAR_LIGHT_PATHS,
  CAR_VIEWBOX,
  CAR_WHEELS,
  spokePaths,
} from "@/components/loading/car-silhouette";

/**
 * Decides before first paint whether the intro plays, so skipped visits
 * never flash it. It plays once per browser session, and never for
 * reduced-motion users, crawlers/audit tools, visitors arriving from a
 * search engine, or the admin. `?intro=1` forces it for previewing.
 */
export const BRAND_INTRO_BOOT_SCRIPT = `(function(){var d=document.documentElement,s="skip";try{var q=/[?&]intro=1(&|$)/.test(location.search);if(q){s="play"}else if(location.pathname.indexOf("/admin")===0){s="skip"}else if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches){s="skip"}else if(navigator.webdriver||/bot|crawl|spider|slurp|lighthouse|pagespeed|headless|preview|facebookexternalhit|embedly/i.test(navigator.userAgent)){s="skip"}else if(/^https?:\\/\\/([^/]+\\.)?(google|bing|duckduckgo|yahoo|baidu|yandex|ecosia|qwant)\\./i.test(document.referrer)){s="skip"}else if(sessionStorage.getItem("${BRAND_INTRO_STORAGE_KEY}")!=="seen"){s="play"}}catch(e){s="skip"}d.setAttribute("data-intro",s)})();`;

export default function BrandIntro() {
  return (
    <div className="brand-intro" aria-hidden="true">
      <div className="brand-intro__glow" />
      <div className="brand-intro__stage">
        <svg
          className="brand-intro__car"
          viewBox={CAR_VIEWBOX}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <defs>
            <linearGradient id="brand-intro-sweep-gradient" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="1" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <mask id="brand-intro-sweep-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="660" height="200">
              <rect
                className="brand-intro__sweep"
                x="-180"
                y="0"
                width="180"
                height="200"
                fill="url(#brand-intro-sweep-gradient)"
              />
            </mask>
          </defs>

          <line
            className="brand-intro__ground"
            x1="40"
            y1={CAR_GROUND_Y}
            x2="620"
            y2={CAR_GROUND_Y}
            stroke="#c41e2a"
            strokeWidth="1.2"
          />

          <g stroke="rgba(255,255,255,0.78)">
            <path className="brand-intro__draw brand-intro__body" d={CAR_BODY_PATH} pathLength={1} strokeWidth="2.2" />
            {CAR_DETAIL_PATHS.map((d) => (
              <path key={d} className="brand-intro__draw brand-intro__detail" d={d} pathLength={1} strokeWidth="1.4" />
            ))}
            {CAR_WHEELS.map(({ cx, cy }) => (
              <g key={cx}>
                <circle className="brand-intro__draw brand-intro__wheel" cx={cx} cy={cy} r="38" pathLength={1} strokeWidth="2.2" />
                <circle className="brand-intro__draw brand-intro__rim" cx={cx} cy={cy} r="25" pathLength={1} strokeWidth="1.3" />
                <path className="brand-intro__draw brand-intro__rim" d={spokePaths(cx, cy)} pathLength={1} strokeWidth="1.3" />
              </g>
            ))}
          </g>
          {CAR_LIGHT_PATHS.map((d) => (
            <path key={d} className="brand-intro__draw brand-intro__light" d={d} pathLength={1} stroke="#c41e2a" strokeWidth="2.6" />
          ))}

          {/* Specular highlight travelling across the finished outline. */}
          <g mask="url(#brand-intro-sweep-mask)" stroke="#fff" strokeWidth="2.8">
            <path d={CAR_BODY_PATH} />
            {CAR_WHEELS.map(({ cx, cy }) => (
              <circle key={cx} cx={cx} cy={cy} r="38" />
            ))}
          </g>
        </svg>

        <div className="brand-intro__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="brand-intro__logo"
            src="/brand/edgeline-logo-white.webp"
            width={501}
            height={145}
            alt=""
            decoding="async"
            // The overlay is display:none unless the intro plays, so lazy
            // loading means skipped visits never download (or preload) it.
            loading="lazy"
          />
          <span className="brand-intro__rule" />
          <span className="brand-intro__tagline">Driven by Value</span>
        </div>
      </div>
      <BrandIntroController />
    </div>
  );
}
