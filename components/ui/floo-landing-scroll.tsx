// @ts-nocheck
"use client";

import { useEffect, useRef } from "react";

/**
 * Rentium landing, built on the Floo landing-scroll layout: the sky opens on
 * load, the headline lands line by line, then a scroll story folds the hero
 * into a header and plays the agent demo (Swarm Radar, then Rug Scanner).
 * Scrolls inside its own box; the 1440x1036 design scales to fit.
 */
export interface FlooLandingScrollProps {
  className?: string;
  /** Where the "Get started" buttons point. */
  ctaHref?: string;
  /** Base URL for the "Open the radar" / "Scan a token" links (anchors are appended). */
  exploreHref?: string;
}

const W = 1440;
const H = 1036;
const STORY = 2600; // scroll distance of the story in design px

const CSS = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400..500&display=swap');
.fld{--ink:#141414;--btn:#1e1e1e;--olive:#a3a3a3;--olive-d:#1e1e1e;--green:#141414;--red:#8a8a8a;--blue:#4a4a4a;--blue-bg:#f0f0f0;--claude:#1b1b1b}
.fld *{box-sizing:border-box;margin:0;padding:0}
.fld::-webkit-scrollbar{display:none}
.fld-body{width:1440px;font-family:Inter,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;letter-spacing:-.01em;background:#fdfdfd}
.fld .stage{position:sticky;top:0;width:1440px;height:1036px;overflow:hidden}
.fld svg.i{width:1em;height:1em;fill:currentColor;display:block}
.fld .serif{font-family:Newsreader,'Times New Roman',serif;font-variation-settings:'opsz' 72;font-weight:450;letter-spacing:-.05em}
.fld .sky{position:absolute;left:-2px;top:0;width:1412px;height:1001px;background:url(https://cdn.21st.dev/assets/mirror/11/11c45a6d4420c8c16a29142d3752c02cb4036f56744dcbbbd028bbae1dbed0b1.jpg) no-repeat 0 0/1412px 1001px;pointer-events:none}
.fld .nav{position:absolute;inset:0 0 auto 0;height:110px;z-index:5}
.fld .logo{position:absolute;left:44px;top:39px;display:flex;align-items:center;gap:10px;color:#121212;text-decoration:none}
.fld .logo .tile{width:28px;height:28px;display:block;border-radius:8px;box-shadow:0 1px 2px rgba(10,20,30,.12)}
.fld .logo .wm span{font-size:20px;font-weight:500;letter-spacing:-.04em;color:#121212;line-height:1}
.fld .pill{position:absolute;left:575px;top:26px;height:56px;padding:4px;display:flex;gap:5px;background:#fff;border-radius:13px;box-shadow:0 1px 2px rgba(20,30,40,.06)}
.fld .pb{width:46px;height:48px;border-radius:10px;display:grid;place-items:center;font-size:14px;color:#151515;cursor:pointer;transition:background .2s;text-decoration:none}
.fld .pb:hover{background:#f3f3ef}
.fld .pb.on{background:#1b1b1b;color:#fff;font-size:18px}
.fld .pb.soft{background:#f6f6f1}
.fld .wl{position:absolute;left:1243px;top:30px;width:125px;height:48px;border-radius:7px;background:#fff;display:grid;place-items:center;font-size:12.5px;color:#151515;box-shadow:0 1px 2px rgba(20,30,40,.05);cursor:pointer;text-decoration:none}
.fld .msg{position:absolute;background:#f4f4f4;border-radius:9px;padding:9px 11px}
.fld .msg .t{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:600}
.fld .msg .t span{font-weight:400;color:#bdbdbd;font-size:8px}
.fld .msg .t svg{margin-left:auto;width:11px;height:11px;color:#a3a3a3}
.fld .msg p{font-size:10px;margin-top:5px;color:#262626}
.fld .msg p b{font-weight:600;color:#141414}
.fld .lookup{position:absolute;display:flex;align-items:center;gap:4px;height:19px;padding:0 7px;border-radius:9px;background:#fbfbfb;color:#6b6b6b;font-size:8.5px;box-shadow:0 0 0 1px #eeeeee;white-space:nowrap}
.fld .lookup svg{width:9px;height:9px;color:#a3a3a3}
.fld .found{position:absolute;font-size:10px;color:#4a4a4a;background:#fff;border-radius:9px;padding:9px 11px;line-height:1.35}
.fld .found p{overflow:hidden}
.fld .found p+p{margin-top:12px}
.fld-body{height:3636px}
.fld .hero{position:absolute;left:16px;top:16px;width:1408px;height:1000px;border-radius:38px;overflow:hidden;background:#a7cbe0;z-index:2}
.fld .scene{position:absolute;left:0;top:0;width:1408px;height:1000px;transform-origin:50% 100%}
.fld .grass{position:absolute;left:-2px;top:600px;width:1412px;height:401px;background:url(https://cdn.21st.dev/assets/mirror/f0/f0a14beb1df62be62358a7bbc2d92f0f96c1d00acf14fe52683dcebd3fd3e7d0.png) no-repeat 0 0/1412px 401px;z-index:3;pointer-events:none}
.fld .badge{position:absolute;left:0;right:0;margin:0 auto;width:max-content;top:177px;height:29px;padding:0 9px;display:flex;align-items:center;gap:6px;background:#fff;border-radius:4px;font-size:10.5px;color:#161616;white-space:nowrap;z-index:4}
.fld .badge .mk{width:14px;height:14px;background:var(--claude);color:#fff;display:grid;place-items:center;border-radius:2px;font-size:10px}
.fld .mono{font-family:'JetBrains Mono',monospace;font-size:10px;color:#3d3d3d;letter-spacing:0}
.fld .h1{position:absolute;left:0;right:0;top:239px;text-align:center;font-size:74px;line-height:78px;color:#111;z-index:4}
.fld .h1 span,.fld .h2 span{display:block}
.fld .cta{position:absolute;left:0;right:0;margin:0 auto;top:496px;width:158px;height:58px;border-radius:9px;background:var(--btn);color:#fff;display:grid;place-items:center;font-size:14px;z-index:4;cursor:pointer;text-decoration:none}
.fld .h2{position:absolute;left:0;right:0;top:198px;text-align:center;font-size:50px;line-height:51px;color:#121212;z-index:4;opacity:0}
.fld .crm{position:absolute;left:358px;top:629px;width:686px;height:380px;border-radius:27px;background:rgba(244,245,245,.97);z-index:2;box-shadow:0 20px 50px -30px rgba(30,50,70,.35)}
.fld .who{position:absolute;left:27px;top:26px;height:40px;border-radius:22px;background:#fff;display:flex;align-items:center;gap:8px;padding:0 16px 0 7px}
.fld .who svg{width:25px;height:25px;border-radius:7px}
.fld .who b{display:block;font-size:9.5px;font-weight:600;letter-spacing:-.01em;line-height:1.15}
.fld .who small{display:block;font-size:8.5px;color:#9a9a9a;line-height:1.15}
.fld .board{position:absolute;right:42px;top:40px;display:flex;align-items:center;gap:7px;font-size:25px;letter-spacing:-.03em}
.fld .board em{font-style:normal;color:#b9b9b9}
.fld .board svg{width:11px;height:11px}
.fld .sc{position:absolute;background:#fdfdfd;border-radius:12px}
.fld .s1{left:27px;top:98px;width:235px;height:97px}
.fld .s2{left:27px;top:199px;width:235px;height:140px}
.fld .sc .lb{position:absolute;left:11px;top:11px;font-size:12px;color:#b8b8b8}
.fld .sc .ct{position:absolute;right:11px;top:11px;font-size:12px;color:#a8a8a8}
.fld .sc .sub{position:absolute;left:11px;top:88px;font-size:9.5px;color:#9a9a9a;line-height:1.4}
.fld .num{position:absolute;top:46px;font-size:31px;line-height:1;letter-spacing:-.04em}
.fld .num small{display:block;font-size:8.5px;letter-spacing:0;margin-top:3px}
.fld .n1{left:11px;color:var(--green)}
.fld .n2{left:88px;color:#141414}
.fld .n3{left:166px;color:var(--red)}
.fld .big{position:absolute;left:11px;top:48px;font-size:31px;color:var(--green);letter-spacing:-.04em}
.fld .avs{position:absolute;left:276px;top:98px;width:57px;height:240px;background:#fdfdfd;border-radius:12px}
.fld .avs i{position:absolute;left:16px;width:25px;height:25px;border-radius:50%;background:#262626 center/cover;display:grid;place-items:center;font-size:12px;color:#fff}
.fld .chat{position:absolute;left:344px;top:98px;width:299px;height:240px;background:#fdfdfd;border-radius:12px}
.fld .cur{position:absolute;left:0;top:0;z-index:6;pointer-events:none;opacity:0}
.fld .cur svg{width:16px;height:16px;display:block;filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}
.fld .cur span{position:absolute;left:13px;top:13px;height:19px;padding:0 7px;border-radius:6px;background:var(--claude);color:#fff;font-size:9.5px;font-weight:500;display:flex;align-items:center;white-space:nowrap}
.fld .hint{position:absolute;left:0;right:0;margin:0 auto;top:930px;width:22px;height:34px;border:2px solid rgba(255,255,255,.9);border-radius:12px;z-index:5;opacity:0}
.fld .hint i{position:absolute;left:50%;top:7px;width:3px;height:7px;margin-left:-1.5px;border-radius:2px;background:#fff;animation:wheel 1.6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes wheel{0%{transform:translateY(0);opacity:0}25%{opacity:1}70%{transform:translateY(9px);opacity:0}100%{opacity:0}}
.fld.still .hint i{animation:none;opacity:1}
.fld .panel{position:absolute;left:16px;top:415px;width:697px;height:601px;border-radius:34px;background:#fafafa;z-index:1;opacity:0}
.fld .tabs{position:absolute;left:0;right:0;top:0;height:92px;border-bottom:1.5px solid #ececec}
.fld .tab{position:absolute;top:36px;cursor:pointer}
.fld .tab b{display:block;font-size:12px;font-weight:400;color:#1a1a1a;transition:color .25s}
.fld .tab small{display:block;margin-top:6px;font-size:10.5px;color:#8d8d8d}
.fld .tab.off b{color:#9c9c9c}
.fld .bar{position:absolute;bottom:-1.5px;height:1.5px;overflow:hidden}
.fld .bar i{position:absolute;inset:0 auto 0 0;width:0;background:var(--olive-d)}
.fld .copy{position:absolute;left:33px;top:350px}
.fld .copy h3{position:relative;top:9px;font-size:50px;line-height:1;color:#111}
.fld .copy p{margin-top:32px;font-size:14px;line-height:18px;color:#3c3c3c;letter-spacing:-.005em}
.fld .copy a{position:absolute;left:0;top:158px;height:58px;padding:0 30px;border-radius:9px;background:var(--btn);color:#fff;display:grid;place-items:center;font-size:14px;white-space:nowrap;cursor:pointer;text-decoration:none}
.fld .pic{position:absolute;left:727px;top:415px;width:697px;height:601px;border-radius:38px;overflow:hidden;z-index:1;background:#b8d4e2;opacity:0}
.fld .rock,.fld .rockfg{position:absolute;left:0;width:698px;background-repeat:no-repeat;transform-origin:50% 100%}
.fld .rock{top:0;height:601px;background-image:url(https://cdn.21st.dev/assets/mirror/eb/ebbd2f311e36e48571c9f30f9933d22ba17cca7a3b5f6d3c1a4b52462fc58ccb.jpg);background-size:698px 601px}
.fld .rockfg{top:300px;height:301px;background-image:url(https://cdn.21st.dev/assets/mirror/92/92138436e33b5d007103fb5d96f1c0d53a7634b625d8ca85f5f52bc48a7afe7c.png);background-size:698px 301px;z-index:3;pointer-events:none}
.fld .glass{position:absolute;left:187px;top:85px;width:351px;height:345px;border-radius:24px;background:rgba(246,248,248,.82);backdrop-filter:blur(14px);z-index:2;box-shadow:0 20px 50px -30px rgba(30,50,70,.35)}
.fld .ch{position:absolute;left:20px;top:23px;height:41px;padding:0 7px;display:flex;align-items:center;gap:8px;background:#f9f9f9;border-radius:9px;box-shadow:0 0 0 1px #f1f1f1}
.fld .ch span{width:26px;height:26px;border-radius:6px;display:grid;place-items:center;font-size:11px;color:#161616}
.fld .ch span.on{background:#1b1b1b;color:#fff}
.fld .gav{position:absolute;left:22px;top:89px;width:31px;height:31px;border-radius:50%;background:#ddd center/cover;box-shadow:0 0 0 2px #fff}
.fld .gav::after{content:"";position:absolute;right:-1px;top:1px;width:7px;height:7px;border-radius:50%;background:#1b1b1b;box-shadow:0 0 0 1.5px #fff}
.fld .ints{position:absolute;left:140px;top:92px;width:416px;display:grid;grid-template-columns:1fr 1fr;gap:6px;z-index:2}
.fld .int{height:68px;border-radius:5px;background:rgba(255,255,255,.93);display:flex;align-items:center;gap:12px;padding:0 13px;box-shadow:0 1px 2px rgba(30,50,80,.05)}
.fld .int .ic{width:40px;height:40px;border-radius:8px;background:var(--blue-bg);color:var(--blue);display:grid;place-items:center;font-size:19px}
.fld .int b{display:block;font-size:13.5px;font-weight:500;letter-spacing:-.02em}
.fld .int small{display:block;font-size:12.5px;color:#a4a4a4;margin-top:2px}
.fld .wire{position:absolute;left:347px;top:316px;width:1px;height:35px;background:linear-gradient(#d4d4d4,#a3a3a3);z-index:2;transform-origin:50% 0}
.fld .ai{position:absolute;left:261px;top:351px;width:171px;height:53px;border-radius:11px;padding:2px;background:linear-gradient(90deg,#e5e5e5,#a3a3a3);z-index:2}
.fld .ai div{height:100%;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;gap:10px}
.fld .ai small{font-size:11px;color:#8a8a8a}
.fld .ai b{font-size:22px;font-weight:500;letter-spacing:-.03em;color:#141414}
.fld .ai b i{font-style:normal;font-size:12px;color:#9a9a9a;letter-spacing:0}
.fld{position:relative;width:100%;height:100vh;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain;background:#fdfdfd}
.fld-body{margin:0 auto;position:relative}
.fld .stage{top:var(--st,0px)}`;

/* Rentium mark: the 19-square logo on a dark rounded tile. */
const LOGO_TILE = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 1254 1254" aria-hidden="true"><rect width="1254" height="1254" rx="340" fill="#0b0b0f"/><g fill="#fafafa" transform="translate(627 627) scale(.8) translate(-627 -627)"><rect x="414" y="249" width="107" height="109"/><rect x="612" y="261" width="85" height="85"/><rect x="808" y="273" width="59" height="59"/><rect x="311" y="400" width="124" height="126"/><rect x="513" y="414" width="95" height="98"/><rect x="703" y="420" width="84" height="85"/><rect x="903" y="433" width="58" height="58"/><rect x="204" y="555" width="147" height="148"/><rect x="405" y="564" width="125" height="127"/><rect x="605" y="577" width="97" height="100"/><rect x="795" y="584" width="86" height="86"/><rect x="994" y="597" width="56" height="56"/><rect x="311" y="728" width="124" height="126"/><rect x="513" y="742" width="95" height="98"/><rect x="703" y="748" width="84" height="85"/><rect x="903" y="762" width="58" height="58"/><rect x="414" y="895" width="107" height="109"/><rect x="612" y="907" width="85" height="85"/><rect x="808" y="919" width="59" height="59"/></g></svg>`;

/* Stroke icons (lucide shapes) used by the Rug Scanner checks. */
const STROKE = `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="grid" viewBox="0 0 24 24"><path fill="currentColor" d="M9.324 13.026c.984.16 1.637 1.005 1.676 1.974v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819H5c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614v-4c.046-1.146.854-1.954 2-2h4Zm10 0c.984.16 1.637 1.005 1.676 1.974v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819h-4c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614v-4c.046-1.146.854-1.954 2-2h4Zm-10-10C10.308 3.186 10.961 4.031 11 5v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819H5c-.43-.017-.83-.129-1.181-.386C3.293 10.229 3.026 9.641 3 9V5c.046-1.146.854-1.954 2-2h4Zm10 0C20.308 3.186 20.961 4.031 21 5v4c-.017.43-.129.83-.386 1.181c-.385.526-.973.793-1.614.819h-4c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614V5c.046-1.146.854-1.954 2-2h4Z"/></symbol>
<symbol id="user" viewBox="0 0 24 24"><path fill="currentColor" d="M12.79 13.025a12.3 12.3 0 0 1 3.606.779c1.904.726 4.977 2.658 4.571 5.104c-.131.79-.664 1.414-1.326 1.830c-.949.597-2.11.836-3.2.997c-1.156.171-2.327.232-3.494.256c-1.793.036-3.611.007-5.388-.256c-1.381-.204-3.192-.585-4.079-1.787c-1.005-1.362-.278-2.97.769-4.046c2.098-2.155 5.616-3.062 8.541-2.877m-.279-10.999a5 5 0 0 1 2.669 1.116a5 5 0 0 1 1.595 2.371c1.06 3.412-1.737 6.821-5.286 6.461a5 5 0 0 1-2.669-1.116a5 5 0 0 1-1.595-2.371c-1.06-3.412 1.737-6.821 5.286-6.461"/></symbol>
<symbol id="chat" viewBox="0 0 24 24"><path fill="currentColor" d="M13.209 3.026a9.5 9.5 0 0 1 4.464 1.505c6.242 4.059 5.583 13.444-1.168 16.586c-1.264.588-2.616.857-4.005.883H6a3.200 3.200 0 0 1-1.168-.236C3.705 21.288 3.04 20.201 3 19v-6.5c.017-.933.132-1.848.402-2.744c1.279-4.249 5.386-7.056 9.807-6.730M10 14c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h2c.383-.022.725-.206.898-.56a1 1 0 0 0 0-.88c-.173-.354-.515-.538-.898-.56Zm0-4c-1.205.069-1.363 1.709-.229 1.974L10 12h5c.46-.026.865-.305.974-.771c.15-.645-.344-1.193-.974-1.229Z"/></symbol>
<symbol id="loader" viewBox="0 0 24 24"><defs><linearGradient id="ldA" x1="12" x2="12" y1="21" y2="3" gradientUnits="userSpaceOnUse"><stop offset=".05" stop-color="currentColor" stop-opacity=".55"/><stop offset=".3" stop-color="currentColor" stop-opacity=".85"/><stop offset="1" stop-color="currentColor"/></linearGradient><linearGradient id="ldB" x1="13" x2="13" y1="21" y2="3" gradientUnits="userSpaceOnUse"><stop offset=".05" stop-color="currentColor" stop-opacity=".55"/><stop offset=".45" stop-color="currentColor" stop-opacity=".15"/><stop offset=".823" stop-color="currentColor" stop-opacity=".05"/></linearGradient></defs><path fill="url(#ldA)" d="M2 12c0 5.523 4.477 10 10 10v-2a8 8 0 1 1 0-16a1 1 0 1 0 0-2q-.563 0-1.110.06C5.889 2.615 2 6.853 2 12"/><path fill="url(#ldB)" d="M20 12a8 8 0 0 1-8 8v2c5.523 0 10-4.477 10-10a9.970 9.970 0 0 0-2.778-6.917a1 1 0 0 0-1.444 1.384A7.970 7.970 0 0 1 20 12"/></symbol>
<symbol id="globe" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12h20M12 2a15.300 15.300 0 0 1 4 10a15.300 15.300 0 0 1-4 10a15.300 15.300 0 0 1-4-10a15.300 15.300 0 0 1 4-10"/></symbol>
<symbol id="mcp" viewBox="0 0 24 24"><path fill="currentColor" d="M11.471 4.149c.691.161 1.169.652 1.422 1.299l.806 2.361c.162.434.365.834.655 1.198c.378.474.863.86 1.41 1.12l.427.174l2.361.806c.254.099.413.17.626.341c.862.692.967 2.045.24 2.873c-.239.273-.532.441-.866.572c-1.322.515-2.851.718-3.896 1.763a4 4 0 0 0-.783 1.108l-.174.428l-.806 2.36c-.341.875-1.092 1.421-2.051 1.348c-.825-.063-1.441-.595-1.735-1.348l-.806-2.36a4.300 4.300 0 0 0-.655-1.199a4 4 0 0 0-1.41-1.12l-.428-.174l-2.36-.806c-.254-.099-.413-.17-.626-.341c-.862-.692-.968-2.045-.24-2.873c.239-.273.532-.441.866-.572c1.322-.514 2.851-.718 3.896-1.763c.322-.321.588-.698.783-1.108l.174-.427l.806-2.361c.252-.647.731-1.138 1.421-1.299c.309-.073.635-.073.943 0"/></symbol>
<symbol id="x" viewBox="0 0 24 24"><path fill="currentColor" d="M14.234 10.162L22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.330l8.016-9.318L16.749 24h6.993zm-2.837 3.299l-.929-1.329L3.076 1.560h3.182l5.965 8.532l.929 1.329l7.754 11.090h-3.182z"/></symbol>
<symbol id="github" viewBox="0 0 24 24"><path fill="currentColor" d="M12 .297c-6.630 0-12 5.373-12 12c0 5.303 3.438 9.800 8.205 11.385c.600.113.820-.258.820-.577c0-.285-.010-1.040-.015-2.040c-3.338.724-4.042-1.610-4.042-1.610C4.422 18.070 3.633 17.700 3.633 17.700c-1.087-.744.084-.729.084-.729c1.205.084 1.838 1.236 1.838 1.236c1.070 1.835 2.809 1.305 3.495.998c.108-.776.417-1.305.760-1.605c-2.665-.300-5.466-1.332-5.466-5.930c0-1.310.465-2.380 1.235-3.220c-.135-.303-.540-1.523.105-3.176c0 0 1.005-.322 3.300 1.230c.960-.267 1.980-.399 3-.405c1.020.006 2.040.138 3 .405c2.280-1.552 3.285-1.230 3.285-1.230c.645 1.653.240 2.873.120 3.176c.765.840 1.230 1.910 1.230 3.220c0 4.610-2.805 5.625-5.475 5.920c.420.360.810 1.096.810 2.220c0 1.606-.015 2.896-.015 3.286c0 .315.210.690.825.570C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></symbol>
<symbol id="claude" viewBox="0 0 24 24"><path fill="currentColor" d="m4.714 15.956l4.718-2.648l.079-.23l-.08-.128h-.23l-.79-.048l-2.695-.073l-2.337-.097l-2.265-.122l-.57-.121l-.535-.704l.055-.353l.48-.321l.685.06l1.518.104l2.277.157l1.651.098l2.447.255h.389l.054-.158l-.133-.097l-.103-.098l-2.356-1.596l-2.55-1.688l-1.336-.972l-.722-.491L2 6.223l-.158-1.008l.656-.722l.88.06l.224.061l.893.686l1.906 1.476l2.49 1.833l.364.304l.146-.104l.018-.072l-.164-.274l-1.354-2.446l-1.445-2.49l-.644-1.032l-.17-.619a3 3 0 0 1-.103-.729L6.287.133L6.7 0l.995.134l.42.364l.619 1.415L9.735 4.140l1.555 3.030l.455.898l.243.832l.09.255h.159V9.010l.127-1.706l.237-2.095l.23-2.695l.08-.76l.376-.91l.747-.492l.583.28l.48.685l-.067.444l-.286 1.851l-.558 2.903l-.365 1.942h.213l.243-.242l.983-1.306l1.652-2.064l.728-.82l.85-.904l.547-.431h1.032l.759 1.129l-.34 1.166l-1.063 1.347l-.88 1.142l-1.263 1.7l-.79 1.36l.074.11l.188-.02l2.853-.606l1.542-.28l1.84-.315l.832.388l.09.395l-.327.807l-1.967.486l-2.307.462l-3.436.813l-.043.03l.049.061l1.548.146l.662.036h1.62l3.018.225l.79.522l.473.638l-.08.485l-1.213.62l-1.64-.389l-3.825-.91l-1.31-.329h-.183v.11l1.093 1.068l2.003 1.81l2.508 2.33l.127.578l-.321.455l-.34-.049l-2.204-1.657l-.85-.747l-1.925-1.62h-.127v.17l.443.649l2.343 3.521l.122 1.08l-.17.353l-.607.213l-.668-.122l-1.372-1.924l-1.415-2.168l-1.141-1.943l-.14.08l-.674 7.254l-.316.37l-.728.28l-.607-.461l-.322-.747l.322-1.476l.388-1.924l.316-1.53l.285-1.9l.17-.632l-.012-.042l-.14.018l-1.432 1.967l-2.18 2.945l-1.724 1.845l-.413.164l-.716-.37l.066-.662l.401-.589l2.386-3.036l1.439-1.882l.929-1.086l-.006-.158h-.055L4.138 18.560l-1.13.146l-.485-.456l.06-.746l.231-.243l1.907-1.312Z"/></symbol>
<symbol id="openai" viewBox="0 0 24 24"><path fill="currentColor" d="M22.282 9.821a6 6 0 0 0-.516-4.910a6.050 6.050 0 0 0-6.510-2.900A6.065 6.065 0 0 0 4.981 4.180a6 6 0 0 0-3.998 2.900a6.050 6.050 0 0 0 .743 7.097a5.980 5.980 0 0 0 .510 4.911a6.050 6.050 0 0 0 6.515 2.900A6 6 0 0 0 13.260 24a6.060 6.060 0 0 0 5.772-4.206a6 6 0 0 0 3.997-2.900a6.060 6.060 0 0 0-.747-7.073M13.260 22.430a4.480 4.480 0 0 1-2.876-1.040l.141-.081l4.779-2.758a.800.800 0 0 0 .392-.681v-6.737l2.020 1.168a.070.070 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.600 18.304a4.470 4.470 0 0 1-.535-3.014l.142.085l4.783 2.759a.770.770 0 0 0 .780 0l5.843-3.369v2.332a.080.080 0 0 1-.033.062L9.740 19.950a4.500 4.500 0 0 1-6.140-1.646M2.340 7.896a4.500 4.500 0 0 1 2.366-1.973V11.600a.770.770 0 0 0 .388.677l5.815 3.354l-2.020 1.168a.080.080 0 0 1-.071 0l-4.830-2.786A4.504 4.504 0 0 1 2.340 7.872zm16.597 3.855l-5.833-3.387L15.119 7.200a.080.080 0 0 1 .071 0l4.830 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.790.790 0 0 0-.407-.667m2.010-3.023l-.141-.085l-4.774-2.782a.780.780 0 0 0-.785 0L9.409 9.230V6.897a.070.070 0 0 1 .028-.061l4.830-2.787a4.500 4.500 0 0 1 6.680 4.660zm-12.640 4.135l-2.020-1.164a.080.080 0 0 1-.038-.057V6.075a4.500 4.500 0 0 1 7.375-3.453l-.142.080L8.704 5.460a.800.800 0 0 0-.393.681zm1.097-2.365l2.602-1.500l2.607 1.500v2.999l-2.597 1.500l-2.607-1.500Z"/></symbol>
<symbol id="googlegemini" viewBox="0 0 24 24"><path fill="currentColor" d="M11.040 19.320Q12 21.510 12 24q0-2.490.930-4.680q.960-2.190 2.580-3.810t3.810-2.550Q21.510 12 24 12q-2.490 0-4.680-.930a12.300 12.300 0 0 1-3.810-2.580a12.300 12.300 0 0 1-2.580-3.810Q12 2.490 12 0q0 2.490-.960 4.680q-.930 2.190-2.550 3.810a12.300 12.300 0 0 1-3.810 2.580Q2.490 12 0 12q2.490 0 4.680.960q2.190.930 3.810 2.550t2.550 3.810"/></symbol>
<symbol id="cursor" viewBox="0 0 24 24"><path fill="currentColor" d="M11.503.131L1.891 5.678a.840.840 0 0 0-.420.726v11.188c0 .300.162.575.420.724l9.609 5.550a1 1 0 0 0 .998 0l9.610-5.550a.840.840 0 0 0 .420-.724V6.404a.840.840 0 0 0-.420-.726L12.497.131a1.010 1.010 0 0 0-.996 0M2.657 6.338h18.550c.263 0 .430.287.297.515L12.230 22.918c-.062.107-.229.064-.229-.060V12.335a.590.590 0 0 0-.295-.510l-9.110-5.257c-.109-.063-.064-.230.061-.230"/></symbol>
<symbol id="radar" viewBox="0 0 24 24"><g ${STROKE}><path d="M19.070 4.930A10 10 0 0 0 6.990 3.340"/><path d="M2.290 9.620A10 10 0 1 0 21.310 8.350"/><path d="M16.240 7.760A6 6 0 1 0 8.230 16.670"/><path d="M17.990 11.660A6 6 0 0 1 15.770 16.670"/><circle cx="12" cy="12" r="2"/><path d="m13.410 10.590 5.660-5.660"/></g></symbol>
<symbol id="shield" viewBox="0 0 24 24"><g ${STROKE}><path d="M20 13c0 5-3.500 7.500-7.660 8.950a1 1 0 0 1-.670-.010C7.500 20.500 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.500-1.200 6.240-2.720a1.170 1.170 0 0 1 1.520 0C14.510 3.810 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></g></symbol>
<symbol id="lock" viewBox="0 0 24 24"><g ${STROKE}><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></g></symbol>
<symbol id="users" viewBox="0 0 24 24"><g ${STROKE}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.870"/><path d="M16 3.130a4 4 0 0 1 0 7.750"/></g></symbol>
<symbol id="flask" viewBox="0 0 24 24"><g ${STROKE}><path d="M10 2v7.527a2 2 0 0 1-.211.896L4.720 20.550a1 1 0 0 0 .900 1.450h12.760a1 1 0 0 0 .900-1.450l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.500 2h7"/><path d="M7 16h10"/></g></symbol>
<symbol id="wallet" viewBox="0 0 24 24"><g ${STROKE}><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></g></symbol>
<symbol id="coins" viewBox="0 0 24 24"><g ${STROKE}><circle cx="8" cy="8" r="6"/><path d="M18.090 10.370A6 6 0 1 1 10.340 18"/><path d="M7 6h1v4"/><path d="m16.710 13.880.700.710-2.820 2.820"/></g></symbol>
</defs></svg>`;

const markup = (cta: string, explore: string) => `${SPRITE}
<div class="stage">
  <section class="hero" id="hero">
    <div class="scene" id="scene">
      <div class="sky"></div>
      <div class="crm" id="crm">
        <div class="who">${LOGO_TILE("")}<div><b>Swarm Radar</b><small>elysium mainnet</small></div></div>
        <div class="board"><em>Chain:</em>Elysium<svg class="i"><use href="#radar"/></svg></div>
        <div class="sc s1"><span class="lb">Alerts</span><span class="ct">23</span>
          <div class="num n1">12<small>swarming</small></div>
          <div class="num n2">10<small>watching</small></div>
          <div class="num n3">1<small>rug flagged</small></div>
        </div>
        <div class="sc s2"><span class="lb">Tokens scanned</span><span class="ct">today</span><div class="big">48 210</div><div class="sub">312 rugs flagged this week<br>1 284 agents online</div></div>
        <div class="avs">
          <i style="top:15px;background-image:url(https://cdn.21st.dev/assets/mirror/d7/d7688bfc40ae67da07b7207e664088272bf37f3040721dbd5aeb7b053a782905.jpg)"></i>
          <i style="top:53px;background:#1b1b1b"><svg class="i"><use href="#claude"/></svg></i>
          <i style="top:91px;background:#121212;font-size:11px"><svg class="i"><use href="#cursor"/></svg></i>
          <i style="top:129px;background-image:url(https://cdn.21st.dev/assets/mirror/04/048c808c9e170731ef446bfddeb50783e17163766956cdebbc189c4bef287e7a.jpg)"></i>
        </div>
        <div class="chat">
          <div class="msg" style="left:14px;top:15px;width:268px"><div class="t">Maya <span>#alpha</span><svg class="i"><use href="#chat"/></svg></div><p><b>@rentium</b> who is piling into $MOODENG?</p></div>
          <div class="lookup" style="right:17px;top:72px"><svg class="i" id="spin"><use href="#loader"/></svg>Swarm Radar scanning</div>
          <div class="found" id="found" style="left:56px;top:100px;width:226px"><p>Swarm detected.</p><p>212 wallets in 4 minutes, 17 of them smart money.</p><p>Rug score 18/100. Low risk.</p></div>
        </div>
        <div class="cur" id="cur"><svg viewBox="0 0 16 16"><path d="M2 1.5l11.5 6.2-5.2 1.3-2.4 4.9z" fill="#1b1b1b" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg><span>Rentium agent</span></div>
      </div>
      <div class="grass"></div>
    </div>

    <nav class="nav" id="nav"><a class="logo" id="logo" href="/">${LOGO_TILE("tile")}<span class="wm"><span>rentium</span></span></a><div class="pill"><span class="pb on"><svg class="i"><use href="#grid"/></svg></span><a class="pb" href="${explore}#radar" aria-label="Swarm Radar"><svg class="i"><use href="#radar"/></svg></a><a class="pb" href="${explore}#scanner" aria-label="Rug Scanner"><svg class="i"><use href="#shield"/></svg></a><a class="pb" href="#" aria-label="X"><svg class="i"><use href="#x"/></svg></a><a class="pb soft" href="#" aria-label="GitHub"><svg class="i"><use href="#github"/></svg></a></div><a class="wl" href="${cta}">Get started</a></nav>

    <div class="badge" id="badge">Works with <span class="mk"><svg class="i"><use href="#mcp"/></svg></span><span class="mono">any MCP client</span></div>
    <h1 class="h1 serif" id="h1"><span>The MCP agent network</span><span>for on-chain traders.</span><span>See the swarm first</span></h1>
    <a class="cta" id="cta" href="${cta}">Get started</a>
    <div class="hint" id="hint"><i></i></div>
    <h2 class="h2 serif" id="h2"><span>Your AI assistant,</span><span>now reading the swarm.</span></h2>
  </section>

  <section class="panel" id="panel">
    <div class="tabs" id="tabs">
      <div class="tab" id="tab0" style="left:33px"><b>Swarm Radar</b><small>Wallet clusters, smart money</small></div>
      <div class="tab off" id="tab1" style="left:207px"><b>Rug Scanner</b><small>0 to 100 risk score</small></div>
      <div class="tab off" style="left:376px"><b>Marketplace</b><small>Rent or publish agents</small></div>
      <div class="tab off" style="left:527px"><b>MCP</b><small>Claude, Cursor, any client</small></div>
      <div class="bar" id="bar0" style="left:0;width:191px"><i></i></div>
      <div class="bar" id="bar1" style="left:191px;width:172px"><i></i></div>
      <div class="bar" style="left:363px;width:151px"><i></i></div>
      <div class="bar" style="left:514px;width:183px"><i></i></div>
    </div>
    <div class="copy" id="copyA">
      <h3 class="serif">Swarm Radar</h3>
      <p>Get an alert the moment traders pile into<br>one token. Wallet clusters, smart money and<br>buy velocity, streamed into your assistant.</p>
      <a href="${explore}#radar">Open the radar</a>
    </div>
    <div class="copy" id="copyB">
      <h3 class="serif">Rug Scanner</h3>
      <p>Paste any contract and get a risk score<br>from 0 to 100: ownership, LP locks, holders<br>and honeypot checks in a single call.</p>
      <a href="${explore}#scanner" style="padding:0 36px">Scan a token</a>
    </div>
  </section>

  <section class="pic" id="pic">
    <div class="rock" id="rock"></div>
    <div class="glass" id="glass">
      <div class="ch"><span class="on"><svg class="i"><use href="#claude"/></svg></span><span><svg class="i"><use href="#cursor"/></svg></span><span><svg class="i"><use href="#openai"/></svg></span><span><svg class="i"><use href="#googlegemini"/></svg></span><span><svg class="i"><use href="#mcp"/></svg></span></div>
      <span class="gav" style="background-image:url(https://cdn.21st.dev/assets/mirror/93/93a1ee3f10b9da51ac1432f03a0680fa3016b4a2eb6659aef46c25df091ab930.jpg)"></span>
      <div class="msg" id="gmsg" style="left:58px;top:89px;width:269px;background:#fff"><div class="t">Maya <span>#elysium</span><svg class="i"><use href="#chat"/></svg></div><p><b>@rentium</b> ping me when a swarm forms.</p></div>
      <div class="lookup" id="glook" style="right:24px;top:145px"><svg class="i" id="spin2"><use href="#loader"/></svg>Watching 18,402 wallets</div>
      <div class="found" id="gfound" style="left:103px;top:174px;width:224px"><p>Swarm on $MOODENG.</p><p>212 wallets in 4 minutes, 17 proven traders.</p><p>Run a rug scan before you ape?</p></div>
    </div>
    <div id="intg">
      <div class="ints">
        <div class="int"><span class="ic"><svg class="i"><use href="#shield"/></svg></span><div><b>Ownership</b><small>Renounced</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#lock"/></svg></span><div><b>LP lock</b><small>Burned 100%</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#users"/></svg></span><div><b>Top holders</b><small>31.4% in top 10</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#flask"/></svg></span><div><b>Honeypot</b><small>Sell simulated ok</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#wallet"/></svg></span><div><b>Dev wallet</b><small>No prior rugs</small></div></div>
        <div class="int"><span class="ic"><svg class="i"><use href="#coins"/></svg></span><div><b>Mint</b><small>Disabled</small></div></div>
      </div>
      <div class="wire" id="wire"></div>
      <div class="ai" id="ai"><div><small>Risk score</small><b>18<i>/100</i></b></div></div>
    </div>
    <div class="rockfg" id="rockfg"></div>
  </section>
</div>`;

function run(root: HTMLElement, scroller: HTMLElement) {
    var $=function(id){return root.querySelector('#'+id)}, D=scroller, all=function(q){return [].slice.call(root.querySelectorAll(q))};
    var hero=$('hero'),scene=$('scene'),nav=$('nav'),logo=$('logo'),badge=$('badge'),h1s=[].slice.call($('h1').children),cta=$('cta'),hint=$('hint'),
        crm=$('crm'),cur=$('cur'),spin=$('spin'),fps=[].slice.call($('found').children),h2s=[].slice.call($('h2').children),h2=$('h2'),
        panel=$('panel'),tabs=$('tabs'),tab0=$('tab0'),tab1=$('tab1'),bar0=$('bar0').firstElementChild,bar1=$('bar1').firstElementChild,copyA=$('copyA'),copyB=$('copyB'),
        pic=$('pic'),rock=$('rock'),rockfg=$('rockfg'),glass=$('glass'),gmsg=$('gmsg'),glook=$('glook'),spin2=$('spin2'),gfound=$('gfound'),gfs=[].slice.call(gfound.children),
        ints=all('.int'),wire=$('wire'),ai=$('ai');
    function cl(x){return x<0?0:x>1?1:x}
    function p(t,a,b){return cl((t-a)/(b-a))}
    function eo(x){return 1-Math.pow(1-x,3)}
    function eio(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
    function blur(el,k,amt,dy,o){el.style.opacity=(o==null?k:k*o).toFixed(3);el.style.filter='blur('+((1-k)*(amt||14)).toFixed(2)+'px)';el.style.transform='translateY('+((1-k)*10+(dy||0)).toFixed(2)+'px)'}
    function reveal(el,k){el.style.opacity=k.toFixed(3);el.style.maxHeight=(k*40).toFixed(1)+'px';el.style.marginTop=el.previousElementSibling?(k*12).toFixed(1)+'px':'0';el.style.filter='blur('+((1-k)*4).toFixed(2)+'px)'}
    var INTRO=2.6, SPLIT=.74;
    // t: seconds since load (plays once); s: scroll progress 0..1 through the whole story
    function render(t,s){
      /* ---- load: the sky opens, nav, badge, headline line by line, CTA, the card rises behind the grass ---- */
      var grow=eo(p(t,.1,.9)), collapse=eio(p(s,.2,.32));
      hero.style.height=(1000*grow-636*collapse).toFixed(1)+'px';
      nav.style.opacity=eo(p(t,.72,1)).toFixed(3);
      logo.style.transform='scale('+(.86+.14*eo(p(t,.72,1.15))).toFixed(3)+')';
      /* ---- scroll 1: the copy lifts away, the card climbs out of the grass while the agent replies ---- */
      var out=1-eio(p(s,.015,.1)), lift=-110*eio(p(s,0,.12));
      blur(badge,eo(p(t,.95,1.3)),14,lift*1.2,out);
      blur(h1s[0],eo(p(t,1.1,1.65)),14,lift,out);blur(h1s[1],eo(p(t,1.32,1.87)),14,lift*.9,out);blur(h1s[2],eo(p(t,1.55,2.1)),14,lift*.8,out);
      blur(cta,eo(p(t,1.85,2.25)),14,lift*.7,out);
      var up=eo(p(t,1.3,2.05)), climb=eio(p(s,.02,.13)), sink=eio(p(s,.17,.24));
      crm.style.transform='translateY('+(150*(1-up)-250*climb+330*sink).toFixed(1)+'px) scale('+(1+climb*.04).toFixed(4)+')';
      crm.style.opacity=(up*(1-p(s,.2,.25))).toFixed(3);
      scene.style.transform='scale('+(1+.045*climb*(1-collapse)).toFixed(4)+')';
      reveal(fps[1],eo(p(s,.07,.1)));reveal(fps[2],eo(p(s,.1,.13)));
      spin.style.transform='rotate('+(s*2400).toFixed(0)+'deg)';
      var ck=eio(p(s,.05,.16));cur.style.opacity=(eo(p(s,.04,.07))*(1-p(s,.17,.2))).toFixed(3);
      cur.style.transform='translate('+(612-92*ck).toFixed(1)+'px,'+(40+266*ck).toFixed(1)+'px)';
      hint.style.opacity=(p(t,2.2,2.6)*(1-p(s,0,.015))).toFixed(3);
      /* ---- scroll 2: the hero folds into the header band, the second headline arrives ---- */
      h2.style.opacity=s>.27?1:0;
      blur(h2s[0],eo(p(s,.28,.33)));blur(h2s[1],eo(p(s,.3,.35)));
      var pk=eo(p(s,.32,.4));pic.style.opacity=pk.toFixed(3);pic.style.filter='blur('+((1-pk)*10).toFixed(2)+'px) brightness('+(1+(1-pk)*.25).toFixed(3)+')';
      panel.style.opacity=eo(p(s,.34,.4)).toFixed(3);tabs.style.opacity=eo(p(s,.36,.42)).toFixed(3);
      /* ---- scroll 3: Swarm Radar tab, the request, the agent watches, replies ---- */
      var sw=eio(p(s,SPLIT-.035,SPLIT+.035));
      var ak=eo(p(s,.38,.44));copyA.style.opacity=(ak*(1-sw)).toFixed(3);copyA.style.transform='translateY('+((1-ak)*10-sw*14).toFixed(1)+'px)';copyA.style.filter='blur('+((1-ak)*6+sw*8).toFixed(2)+'px)';
      copyB.style.opacity=sw.toFixed(3);copyB.style.transform='translateY('+((1-sw)*14).toFixed(1)+'px)';copyB.style.filter='blur('+((1-sw)*8).toFixed(2)+'px)';
      copyA.style.pointerEvents=sw>.5?'none':'';copyB.style.pointerEvents=sw>.5?'':'none';
      tab0.classList.toggle('off',sw>.5);tab1.classList.toggle('off',sw<=.5);
      var gk=eo(p(s,.4,.47)),go=1-sw;
      glass.style.opacity=(gk*go).toFixed(3);glass.style.transform='translateY('+((1-gk)*16).toFixed(1)+'px) scale('+(.97+gk*.03-sw*.03).toFixed(4)+')';
      glass.style.filter='blur('+((1-gk)*8+sw*8).toFixed(2)+'px)';
      blur(gmsg,eo(p(s,.45,.49)),6,-2);blur(glook,eo(p(s,.5,.53)),6,-4);
      var fk=eo(p(s,.54,.58));gfound.style.opacity=fk.toFixed(3);gfound.style.transform='translateY('+((1-fk)*8).toFixed(1)+'px)';
      reveal(gfs[1],eo(p(s,.59,.63)));reveal(gfs[2],eo(p(s,.64,.68)));
      spin2.style.transform='rotate('+(s*2400).toFixed(0)+'deg)';
      /* ---- scroll 4: Rug Scanner tab, the checks stagger in, then the risk score ---- */
      ints.forEach(function(el,i){var k=eo(p(s,SPLIT+.02+i*.022,SPLIT+.09+i*.022));el.style.opacity=k.toFixed(3);el.style.transform='translateY('+((1-k)*14).toFixed(1)+'px) scale('+(.96+k*.04).toFixed(4)+')';el.style.filter='blur('+((1-k)*6).toFixed(2)+'px)'});
      var wk=eo(p(s,.9,.94));wire.style.opacity=wk.toFixed(3);wire.style.transform='scaleY('+wk.toFixed(3)+')';
      var mk=eo(p(s,.92,.98));ai.style.opacity=mk.toFixed(3);ai.style.transform='translateY('+((1-mk)*10).toFixed(1)+'px)';ai.style.filter='blur('+((1-mk)*6).toFixed(2)+'px)';
      bar0.style.width=(p(s,.4,SPLIT)*100).toFixed(2)+'%';bar0.style.background=sw>.5?'var(--olive)':'var(--olive-d)';
      bar1.style.width=(p(s,SPLIT,1)*100).toFixed(2)+'%';
      var rz='scale('+(1+.04*p(s,.4,1)).toFixed(4)+')';rock.style.transform=rz;rockfg.style.transform=rz;
    }
    if(navigator.webdriver){root.classList.add('still');render(9,0);return function(){}}
    var t0=performance.now(), sT=0, sC=0, raf=0;
    function max(){return Math.max(1,D.scrollHeight-D.clientHeight)}
    function tick(now){
      var t=(now-t0)/1000; sT=cl(D.scrollTop/max()); sC+=(sT-sC)*.12; if(Math.abs(sT-sC)<.0003)sC=sT;
      render(t,sC);
      raf=(t<INTRO||sC!==sT)?requestAnimationFrame(tick):0;
    }
    function wake(){if(!raf)raf=requestAnimationFrame(tick)}
    D.addEventListener('scroll',wake,{passive:true});window.addEventListener('resize',wake);
    // the tabs jump the scroll to their part of the story
    function go(s){D.scrollTo({top:s*max(),behavior:'smooth'})}
    tab0.onclick=function(){go(.66)};tab1.onclick=function(){go(1)};
    raf=requestAnimationFrame(tick);
    return function(){cancelAnimationFrame(raf);D.removeEventListener('scroll',wake);window.removeEventListener('resize',wake);tab0.onclick=tab1.onclick=null};
}

export function FlooLandingScroll({
  className = "",
  ctaHref = "/explore/index.html#quickstart",
  exploreHref = "/explore/index.html",
}: FlooLandingScrollProps) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current!, pg = page.current!;
    const fit = () => {
      const z = Math.min(el.clientWidth / W, el.clientHeight / H) || 1;
      const vh = el.clientHeight / z;
      pg.style.zoom = String(z);
      pg.style.height = STORY + Math.max(vh, H) + "px";
      pg.style.setProperty("--st", Math.max(0, (vh - H) / 2) + "px");
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    const stop = run(el, el);
    return () => { stop(); ro.disconnect(); };
  }, []);

  return (
    <div ref={box} className={`fld ${className}`}>
      <style>{CSS}</style>
      <div ref={page} className="fld-body" dangerouslySetInnerHTML={{ __html: markup(ctaHref, exploreHref) }} />
    </div>
  );
}

export default FlooLandingScroll;
