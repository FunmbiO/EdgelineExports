import BrandIntroController from "@/components/loading/BrandIntroController";
import { BRAND_INTRO_STORAGE_KEY } from "@/components/loading/intro-constants";

const INTRO_ART = "/brand/intro-silhouette.svg";
const INTRO_LOGO = "/brand/edgeline-logo-white.webp";

/**
 * Decides before first paint whether the intro plays, so skipped visits
 * never flash it. It plays once per browser session, and never for
 * reduced-motion users, crawlers/audit tools, visitors arriving from a
 * search engine, or the admin. `?intro=1` forces it for previewing.
 * When it plays, the artwork and logo are preloaded; skipped visits never
 * request them.
 */
export const BRAND_INTRO_BOOT_SCRIPT = `(function(){var d=document.documentElement,s="skip";try{var q=/[?&]intro=1(&|$)/.test(location.search);if(q){s="play"}else if(location.pathname.indexOf("/admin")===0){s="skip"}else if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches){s="skip"}else if(navigator.webdriver||/bot|crawl|spider|slurp|lighthouse|pagespeed|headless|preview|facebookexternalhit|embedly/i.test(navigator.userAgent)){s="skip"}else if(/^https?:\\/\\/([^/]+\\.)?(google|bing|duckduckgo|yahoo|baidu|yandex|ecosia|qwant)\\./i.test(document.referrer)){s="skip"}else if(sessionStorage.getItem("${BRAND_INTRO_STORAGE_KEY}")!=="seen"){s="play"}}catch(e){s="skip"}d.setAttribute("data-intro",s);if(s==="play"){["${INTRO_ART}","${INTRO_LOGO}"].forEach(function(h){var l=document.createElement("link");l.rel="preload";l.as="image";l.href=h;l.setAttribute("fetchpriority","high");document.head.appendChild(l)})}})();`;

/**
 * Runs right after the overlay's images are parsed. They carry no src in the
 * HTML, so skipped visits never request them (not even a cache check); this
 * sets the sources only when the intro plays. The artwork animates on its own
 * timeline from the moment it loads, so the script marks that moment on
 * <html> (data-intro-ready) to start the wordmark CSS in sync and let the
 * controller time the exit. If the artwork fails or is slow, the wordmark
 * plays on its own.
 */
const START_SCRIPT = `(function(){var d=document.documentElement;if(d.getAttribute("data-intro")!=="play")return;var a=document.getElementById("brand-intro-art"),l=document.getElementById("brand-intro-logo"),done=false;function ready(ok){if(done)return;done=true;if(!ok)d.setAttribute("data-intro-art","missing");d.setAttribute("data-intro-ready",String(Math.max(1,Math.round(performance.now()))))}if(l)l.src=l.getAttribute("data-src");if(!a)return ready(false);a.addEventListener("load",function(){ready(true)});a.addEventListener("error",function(){ready(false)});a.src=a.getAttribute("data-src");if(a.complete&&a.naturalWidth>0)ready(true);setTimeout(function(){ready(false)},1800)})();`;

export default function BrandIntro() {
  return (
    <div className="brand-intro" aria-hidden="true">
      <div className="brand-intro__glow" />
      <div className="brand-intro__stage">
        {/* Sources are set by START_SCRIPT only when the intro plays. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          id="brand-intro-art"
          className="brand-intro__art"
          data-src={INTRO_ART}
          suppressHydrationWarning
          width={738}
          height={250}
          alt=""
          decoding="async"
        />

        <div className="brand-intro__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            id="brand-intro-logo"
            className="brand-intro__logo"
            data-src={INTRO_LOGO}
            suppressHydrationWarning
            width={501}
            height={145}
            alt=""
            decoding="async"
          />
          <span className="brand-intro__rule" />
          <span className="brand-intro__tagline">Driven by Value</span>
        </div>
        <script dangerouslySetInnerHTML={{ __html: START_SCRIPT }} />
      </div>
      <BrandIntroController />
    </div>
  );
}
