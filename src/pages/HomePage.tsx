import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  CapsuleIcon,
  CheckIcon,
  LampIcon,
  LockIcon,
  MoonIcon,
  PenIcon,
  PlantIcon,
  ShelfIcon,
  SoundIcon,
  SparkIcon,
  SunIcon,
} from '../features/room/components/Icons';
import '../styles/home.css';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const FEATURES = [
  {
    no: '01',
    Icon: SunIcon,
    title: '三种光线，三种心情',
    body: '晴日、阴雨、深夜熄灯。窗外可以下雨，也可以只留桌角一盏暖黄的灯。切到深夜时，台灯会自己亮起来。',
    tags: ['晴日', '阴雨', '深夜'],
  },
  {
    no: '02',
    Icon: SoundIcon,
    title: '声音是现做的',
    body: '雨、风、夜色，还有开关灯、拉抽屉、翻书页的细碎响动，全由浏览器现场合成。没有音频要下载，断网也能听见。',
    tags: ['雨', '风', '夜', '小屋的声响'],
  },
  {
    no: '03',
    Icon: PenIcon,
    title: '写在纸上，留在本地',
    body: '手记、私密随笔，还有不到日子就打不开的时间胶囊，统统收在这台设备的 IndexedDB 里。想带走时，导出成一份 JSON 就好。',
    tags: ['手记', '时间胶囊', '本地存储'],
  },
  {
    no: '04',
    Icon: PlantIcon,
    title: '专注会慢慢长出来',
    body: '番茄钟或正计时，每一段安静的时间都在喂大桌角的绿植。25 分钟、2 小时、10 小时，书架上还会多出一件小东西。',
    tags: ['番茄', '正计时', '书架成长'],
  },
] as const;

const VIEWS = [
  {
    no: '01',
    title: '全景轴测',
    en: 'Overview',
    key: '1',
    body: '先看清整间屋子：四张上铺、两张书桌、一扇朝北的窗。默认从 45° 的娃娃屋视角望进去。',
  },
  {
    no: '02',
    title: '书桌特写',
    en: 'Desk',
    key: '2',
    body: '俯下身，看手记摊开在桌面上。台灯把纸页照得暖黄，旁边的绿植会随微风轻轻摇。',
  },
  {
    no: '03',
    title: '走廊漫游',
    en: 'Corridor',
    key: '3',
    body: '沿着过道慢慢走到窗边，天花板会悄悄淡出来，窗外的雨丝和夜色就在眼前。',
  },
  {
    no: '04',
    title: '俯视平面',
    en: 'Top Plan',
    key: '4',
    body: '从正上方看一眼：床、柜子、书桌和抽屉，空间被耐心地摆满，也给你留了一块空白。',
  },
];

const TICKER = ['留一盏灯', '不催你', '不打卡', '慢慢来', '给还没睡的人', '四号房'];

const QUIET_NOTES = [
  {
    Icon: LampIcon,
    title: '把灯点亮',
    body: '轻点桌上的台灯，或者用底部控制条切换天气。深夜的时候，窗外暗下来，只剩桌角一小团暖光。',
  },
  {
    Icon: PenIcon,
    title: '写一行就够',
    body: '翻开笔记本，不必写满整页。今天只留下一句「我回来了」，也是一篇好好写下的手记。',
  },
  {
    Icon: CapsuleIcon,
    title: '留一封给以后',
    body: '拉开抽屉，把想说的话封进时间胶囊。没到约定的日子，连卡片都只肯露出磨砂的外壳。',
  },
];

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** A hand-built little room, drawn in SVG so the landing page never pulls in three.js. */
function RoomArt() {
  return (
    <svg
      className="hero-art"
      viewBox="0 0 640 520"
      role="img"
      aria-label="一间亮着台灯的小宿舍：窗边有窗帘，书架立在上方，书桌上摊着手记，桌脚边有一盆绿植。"
    >
      <defs>
        <linearGradient id="artSkyDay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4C79B" />
          <stop offset="0.55" stopColor="#F7DDB8" />
          <stop offset="1" stopColor="#FBEFD4" />
        </linearGradient>
        <linearGradient id="artSkyNight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0C1624" />
          <stop offset="0.6" stopColor="#182B40" />
          <stop offset="1" stopColor="#223C55" />
        </linearGradient>
        <radialGradient id="artHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE6B8" stopOpacity="0.95" />
          <stop offset="0.38" stopColor="#FFCB84" stopOpacity="0.46" />
          <stop offset="1" stopColor="#FFBF70" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="artFloorShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5D3F28" stopOpacity="0.14" />
          <stop offset="0.3" stopColor="#5D3F28" stopOpacity="0" />
          <stop offset="1" stopColor="#29190D" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="artWallShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#7A5939" stopOpacity="0" />
          <stop offset="1" stopColor="#7A5939" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id="artBeam" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF2D4" stopOpacity="0.88" />
          <stop offset="1" stopColor="#FFF2D4" stopOpacity="0" />
        </linearGradient>
        <filter id="artBlur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <clipPath id="artWindowClip">
          <rect x="72" y="66" width="174" height="200" rx="3" />
        </clipPath>
      </defs>

      {/* wall and floor */}
      <rect width="640" height="520" fill="var(--art-wall)" />
      <rect width="640" height="382" fill="url(#artWallShade)" />
      <rect y="382" width="640" height="138" fill="var(--art-floor)" />
      <rect y="382" width="640" height="138" fill="url(#artFloorShade)" />
      <path
        d="M0 416 H640 M0 456 H640 M0 500 H640"
        stroke="var(--art-floor-line)"
        strokeWidth="1.4"
        opacity="0.34"
      />
      <path d="M120 415 L64 520 M330 415 L318 520 M520 415 L580 520" stroke="var(--art-floor-line)" strokeWidth="1.2" opacity="0.2" />
      <rect y="372" width="640" height="12" fill="var(--art-wood-light)" />
      <rect y="382" width="640" height="3" fill="#3D2A19" opacity="0.14" />

      {/* afternoon window light on the floor */}
      <polygon className="art-beam" points="244,276 318,276 612,470 314,470" fill="url(#artBeam)" />

      {/* window */}
      <rect x="62" y="56" width="194" height="220" rx="6" fill="var(--art-wood-dark)" />
      <rect x="66" y="60" width="186" height="212" rx="4" fill="none" stroke="var(--art-wood-light)" strokeWidth="1.4" opacity="0.5" />
      <g clipPath="url(#artWindowClip)">
        <rect className="sky-day" x="72" y="66" width="174" height="200" fill="url(#artSkyDay)" />
        <rect className="sky-night" x="72" y="66" width="174" height="200" fill="url(#artSkyNight)" />
        <g className="art-stars">
          <circle cx="94" cy="92" r="1.6" />
          <circle cx="128" cy="118" r="1.2" />
          <circle cx="106" cy="150" r="1.1" />
          <circle cx="170" cy="84" r="1.4" />
          <circle cx="220" cy="150" r="1.3" />
          <circle cx="144" cy="176" r="1.1" />
          <circle cx="88" cy="200" r="1.2" />
          <circle cx="192" cy="122" r="1" />
        </g>
        <g className="art-sun">
          <circle cx="208" cy="108" r="30" fill="#FFE9BD" opacity="0.25" />
          <circle cx="208" cy="108" r="20" fill="#FFE5B0" />
        </g>
        <g className="art-moon">
          <circle cx="202" cy="112" r="26" fill="#F7E7C0" opacity="0.12" />
          <circle cx="202" cy="112" r="17" fill="#F5E3B8" />
          <circle cx="210" cy="106" r="15" fill="#16283B" />
        </g>
        <g className="art-clouds">
          <g fill="#FFF9EC" opacity="0.72">
            <ellipse cx="112" cy="152" rx="34" ry="12" />
            <ellipse cx="132" cy="144" rx="22" ry="13" />
            <ellipse cx="94" cy="148" rx="18" ry="10" />
          </g>
          <g fill="#FFF9EC" opacity="0.5">
            <ellipse cx="196" cy="222" rx="38" ry="9" />
            <ellipse cx="170" cy="220" rx="20" ry="8" />
          </g>
        </g>
        {/* far-away rooftops */}
        <g className="art-skyline">
          <path d="M72 246 H98 V232 H122 V242 H150 V224 H172 V238 H206 V228 H232 V244 H246 V266 H72 Z" />
          <path d="M128 232 V218 H134 V232 M182 238 V214 H186 V238" />
        </g>
        <path d="M72 252 C110 244 150 246 246 254 V266 H72 Z" className="art-skyline" />
      </g>
      <rect x="156" y="66" width="7" height="200" fill="var(--art-wood-dark)" />
      <rect x="72" y="160" width="174" height="7" fill="var(--art-wood-dark)" />
      <rect x="158" y="66" width="2" height="200" fill="var(--art-wood-light)" opacity="0.22" />
      <rect x="70" y="161" width="178" height="2" fill="var(--art-wood-light)" opacity="0.22" />

      {/* curtain rod + curtains */}
      <rect x="36" y="46" width="246" height="6" rx="3" fill="var(--art-wood-dark)" />
      <circle cx="36" cy="49" r="7" fill="var(--art-wood-dark)" />
      <circle cx="282" cy="49" r="7" fill="var(--art-wood-dark)" />
      <path
        d="M44 52 H108 C104 106 90 160 98 236 C101 270 88 292 80 302 H40 Z"
        fill="var(--art-curtain)"
      />
      <path
        d="M286 52 H242 C248 112 234 168 240 238 C242 272 232 292 226 302 H288 Z"
        fill="var(--art-curtain)"
      />
      <path d="M62 56 C66 132 52 220 58 298 M84 56 C88 140 72 222 82 290" fill="none" stroke="var(--art-curtain-shade)" strokeWidth="2.4" opacity="0.85" />
      <path d="M264 56 C264 130 252 222 258 298 M250 58 C254 142 242 220 240 274" fill="none" stroke="var(--art-curtain-shade)" strokeWidth="2.2" opacity="0.85" />
      {/* window sill */}
      <rect x="50" y="270" width="220" height="16" rx="4" fill="var(--art-wood-light)" />
      <rect x="58" y="286" width="204" height="7" rx="3" fill="#2A190C" opacity="0.16" filter="url(#artBlur)" />
      {/* a tiny cactus on the sill */}
      <rect x="214" y="252" width="26" height="20" rx="4" fill="var(--art-pot)" />
      <path d="M227 252 V238 M227 246 C219 246 216 241 216 236 M227 242 C235 242 239 237 239 231" fill="none" stroke="var(--art-plant)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="216" cy="234" r="3" fill="var(--art-plant)" />
      <circle cx="239" cy="229" r="3" fill="var(--art-plant)" />

      {/* shelf on the wall */}
      <rect x="390" y="88" width="216" height="12" rx="4" fill="var(--art-wood-dark)" />
      <rect x="392" y="88" width="212" height="3" rx="1.5" fill="#FFFFFF" opacity="0.12" />
      <path d="M410 100 V116 H420 V100 M566 100 V116 H576 V100" fill="none" stroke="var(--art-wood-dark)" strokeWidth="5" />
      <rect x="406" y="42" width="14" height="47" rx="2" fill="var(--art-book-red)" />
      <rect x="422" y="32" width="12" height="57" rx="2" fill="var(--art-cream)" />
      <path d="M425 42 H431 M425 76 H431" stroke="var(--art-wood)" strokeWidth="2" />
      <rect x="436" y="48" width="15" height="41" rx="2" fill="var(--art-book-blue)" />
      <path d="M439 58 H448" stroke="var(--art-cream)" strokeWidth="2" opacity="0.7" />
      <g transform="rotate(9 462 88)">
        <rect x="455" y="50" width="12" height="39" rx="2" fill="var(--art-book-mustard)" />
      </g>
      <rect x="475" y="44" width="34" height="45" rx="3" fill="var(--art-wood-light)" stroke="var(--art-wood-dark)" strokeWidth="3" />
      <rect x="481" y="50" width="22" height="26" rx="1" fill="var(--art-skyday-solid, #EED2A7)" />
      <path d="M481 70 L489 61 L496 68 L500 63 L503 67 V76 H481 Z" fill="var(--art-plant-dark)" opacity="0.85" />
      <circle cx="486" cy="56" r="2.6" fill="var(--art-book-red)" />
      {/* trailing plant on the shelf */}
      <rect x="534" y="70" width="24" height="19" rx="4" fill="var(--art-pot)" />
      <path d="M546 70 C544 58 532 52 524 54 M546 70 C550 54 562 50 570 55 M546 70 C546 54 546 46 543 38" fill="none" stroke="var(--art-plant-dark)" strokeWidth="2.8" strokeLinecap="round" />
      <ellipse cx="524" cy="54" rx="9" ry="5" transform="rotate(-28 524 54)" fill="var(--art-plant)" />
      <ellipse cx="568" cy="55" rx="9" ry="5" transform="rotate(26 568 55)" fill="var(--art-plant)" />
      <ellipse cx="544" cy="37" rx="5.5" ry="9" fill="var(--art-plant)" />
      <path d="M562 88 C574 104 564 118 574 132" fill="none" stroke="var(--art-plant)" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="570" cy="106" rx="7" ry="4" transform="rotate(32 570 106)" fill="var(--art-plant)" />
      <ellipse cx="573" cy="123" rx="6.5" ry="4" transform="rotate(-36 573 123)" fill="var(--art-plant)" />
      <ellipse cx="577" cy="138" rx="6" ry="4" transform="rotate(30 577 138)" fill="var(--art-plant)" />

      {/* a postcard pinned to the wall */}
      <g transform="rotate(-4 318 138)">
        <rect x="286" y="114" width="64" height="48" rx="3" fill="var(--art-cream)" />
        <rect x="306" y="109" width="24" height="8" rx="1" fill="var(--art-book-mustard)" opacity="0.8" />
        <path d="M295 130 H316 M295 138 H322 M295 146 H310" stroke="var(--art-ink)" strokeWidth="1.6" strokeLinecap="round" opacity="0.38" />
        <path d="M326 148 C330 136 336 132 342 126" fill="none" stroke="var(--art-book-red)" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
        <circle cx="322" cy="122" r="2" fill="var(--art-book-red)" opacity="0.7" />
      </g>

      {/* warm lamp halo (behind desk objects) */}
      <g className="art-halo">
        <circle cx="556" cy="228" r="150" fill="url(#artHalo)" />
        <ellipse cx="544" cy="300" rx="106" ry="26" fill="#FFD48E" opacity="0.28" filter="url(#artBlur)" />
      </g>

      {/* rug on the floor */}
      <ellipse cx="150" cy="478" rx="138" ry="30" fill="var(--art-book-red)" opacity="0.3" />
      <ellipse cx="150" cy="478" rx="112" ry="21" fill="none" stroke="var(--art-cream)" strokeWidth="2" opacity="0.42" strokeDasharray="3 9" />

      {/* desk */}
      <ellipse cx="478" cy="458" rx="160" ry="12" fill="#190E06" opacity="0.24" filter="url(#artBlur)" />
      <rect x="326" y="320" width="12" height="130" rx="3" fill="var(--art-wood-dark)" />
      <rect x="584" y="320" width="12" height="130" rx="3" fill="var(--art-wood-dark)" />
      <rect x="566" y="320" width="7" height="116" rx="2" fill="var(--art-wood-dark)" opacity="0.55" />
      <rect x="326" y="320" width="4" height="130" fill="#FFFFFF" opacity="0.06" />
      <rect x="468" y="330" width="108" height="60" rx="4" fill="var(--art-wood)" />
      <rect x="474" y="336" width="96" height="18" rx="2" fill="#3D2816" opacity="0.16" />
      <rect x="504" y="372" width="36" height="6" rx="3" fill="var(--art-wood-dark)" />
      <circle cx="522" cy="360" r="2.6" fill="var(--art-wood-dark)" opacity="0.8" />
      <rect x="316" y="304" width="288" height="17" rx="5" fill="var(--art-wood-dark)" />
      <rect x="316" y="304" width="288" height="4" rx="2" fill="#FFFFFF" opacity="0.13" />

      {/* objects on the desk: book stack, mug, notebook, pen */}
      <rect x="334" y="292" width="46" height="12" rx="2.5" fill="var(--art-book-blue)" />
      <rect x="338" y="282" width="40" height="11" rx="2.5" fill="var(--art-book-red)" />
      <rect x="343" y="273" width="32" height="10" rx="2.5" fill="var(--art-cream)" />
      <path d="M341 297 H359 M345 287 H363" stroke="var(--art-cream)" strokeWidth="1.2" opacity="0.6" />
      {/* mug */}
      <path d="M392 288 H402 V303 H392 Z" fill="var(--art-cream)" />
      <path d="M402 292 C409 292 409 300 402 300" fill="none" stroke="var(--art-cream)" strokeWidth="2.4" />
      <path d="M392 295 H402" stroke="var(--art-book-red)" strokeWidth="2" opacity="0.8" />
      <path d="M397 285 C394 281 400 279 397 275 M401 285 C404 281 398 279 401 275" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.36" />
      {/* open notebook */}
      <ellipse cx="464" cy="307" rx="62" ry="5" fill="#2A170A" opacity="0.2" />
      <path d="M404 304 Q460 312 522 303 L521 282 Q462 290 407 281 Z" fill="var(--art-wood)" opacity="0.9" />
      <path d="M410 301 Q460 307 516 300 L515 282 Q462 288 412 280 Z" fill="var(--art-cream)" />
      <path d="M464 284 V305" stroke="var(--art-wood)" strokeWidth="1.4" opacity="0.6" />
      <path d="M420 286 Q439 288 456 290 M420 292 Q439 294 454 296 M420 297 Q437 299 448 300" fill="none" stroke="var(--art-ink)" strokeWidth="1.3" strokeLinecap="round" opacity="0.34" />
      <path d="M472 290 Q490 289 507 286 M472 296 Q492 294 508 292 M472 300 Q486 300 498 298" fill="none" stroke="var(--art-ink)" strokeWidth="1.3" strokeLinecap="round" opacity="0.3" />
      <g transform="rotate(-24 534 302)">
        <rect x="521" y="299" width="26" height="4.5" rx="2" fill="var(--art-book-red)" />
        <path d="M547 300 L552 301.2 L547 302.5 Z" fill="var(--art-wood-dark)" />
      </g>

      {/* the desk lamp */}
      <ellipse cx="572" cy="303" rx="30" ry="6" fill="var(--art-wood-dark)" />
      <ellipse cx="572" cy="301" rx="24" ry="4" fill="#FFFFFF" opacity="0.08" />
      <path d="M572 299 C576 270 566 250 556 226" fill="none" stroke="var(--art-wood-dark)" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="556" cy="227" r="5.5" fill="var(--art-wood-dark)" />
      <path d="M530 228 L552 186 C554 181 564 179 572 180 L594 228 Z" fill="var(--art-lamp)" />
      <path d="M554 186 L562 181 L570 181 L562 228 L552 228 Z" fill="#FFF3D2" opacity="0.18" />
      <ellipse className="art-lamp-inner" cx="562" cy="227" rx="31" ry="7" fill="#FFF1CC" />
      <path d="M530 228 H594" stroke="var(--art-wood-dark)" strokeWidth="2" opacity="0.25" />

      {/* floor plant */}
      <ellipse cx="576" cy="508" rx="48" ry="8" fill="#180D05" opacity="0.25" filter="url(#artBlur)" />
      <path d="M578 456 C578 432 566 412 550 398 M582 456 C584 426 590 402 602 386 M580 456 C574 424 568 398 570 372" fill="none" stroke="var(--art-plant-dark)" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="548" cy="396" rx="17" ry="8" transform="rotate(-36 548 396)" fill="var(--art-plant)" />
      <ellipse cx="604" cy="386" rx="18" ry="8.5" transform="rotate(32 604 386)" fill="var(--art-plant)" />
      <ellipse cx="570" cy="370" rx="10" ry="19" transform="rotate(-8 570 370)" fill="var(--art-plant)" />
      <ellipse cx="588" cy="414" rx="15" ry="7" transform="rotate(-52 588 414)" fill="var(--art-plant-dark)" />
      <ellipse cx="556" cy="424" rx="14" ry="7" transform="rotate(38 556 424)" fill="var(--art-plant-dark)" />
      <path d="M556 452 H604 L595 506 H565 Z" fill="var(--art-pot)" />
      <rect x="552" y="447" width="56" height="12" rx="5" fill="var(--art-pot)" />
      <rect x="552" y="447" width="56" height="4" rx="2" fill="#FFFFFF" opacity="0.14" />
      <path d="M572 462 C572 474 572 486 570 498" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.12" />

      {/* soft wall vignette */}
      <rect width="640" height="520" fill="none" />
    </svg>
  );
}

export default function HomePage() {
  const now = useClock();
  const [lightsOn, setLightsOn] = useState(true);

  const hour = now.getHours();
  const isNight = hour >= 19 || hour < 6;
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const clock = `${String(hour).padStart(2, '0')}:${minutes}`;
  const dateLabel = `${now.getMonth() + 1} 月 ${now.getDate()} 日 · 星期${WEEKDAYS[now.getDay()]}`;
  const timeWord = hour < 5 ? '深夜' : hour < 8 ? '清晨' : hour < 12 ? '上午' : hour < 14 ? '午后' : hour < 18 ? '傍晚' : hour < 23 ? '夜里' : '深夜';

  return (
    <div className="home">
      <header className="site-head">
        <Link to="/" className="mast__brand" aria-label="留灯 · 首页">
          <span className="mast__mark" aria-hidden="true">
            <LampIcon size={19} />
          </span>
          <span className="mast__name">
            留灯<em>四号房</em>
          </span>
        </Link>
        <nav className="site-head__nav" aria-label="站内导航">
          <a href="#room">房间里有什么</a>
          <a href="#inside">四个角落</a>
          <a href="#rituals">今晚的小事</a>
        </nav>
        <Link to="/room" className="site-head__cta">
          推门进去
          <ArrowRightIcon size={16} />
        </Link>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <p className="eyebrow">
              <span className="eyebrow__dot" />
              A SMALL ROOM THAT WAITS · 留灯
            </p>
            <h1 id="hero-title">
              给还没睡的人，
              <br />
              留一间<span className="hero__accent">不催你</span>的小屋。
            </h1>
            <p className="hero__lede">
              这里是四号房，一间开在浏览器里的小宿舍。不用打卡，也不用假装元气满满。把灯打开，在书桌前坐一会儿就好。
            </p>
            <div className="hero__actions">
              <Link to="/room" className="btn-main">
                推门，去四号房
                <span className="btn-main__icon">
                  <ArrowRightIcon size={18} />
                </span>
              </Link>
              <a href="#inside" className="btn-quiet">
                先看看屋里
                <span aria-hidden="true">↓</span>
              </a>
            </div>
            <ul className="hero__promises">
              <li>
                <CheckIcon size={14} /> 无需注册登录
              </li>
              <li>
                <CheckIcon size={14} /> 数据只存在这台设备
              </li>
              <li>
                <CheckIcon size={14} /> 断网也能亮灯
              </li>
            </ul>
            <div className="hero__now">
              <span className="hero__now-date">{dateLabel}</span>
              <span className="hero__now-sep" aria-hidden="true" />
              <span>
                此刻是 {timeWord} <strong>{clock}</strong>
              </span>
            </div>
          </div>

          <div className="hero__visual hero-visual" data-lights={lightsOn ? 'on' : 'off'} data-time={isNight ? 'night' : 'day'}>
            <div className="hero-frame">
              <div className="hero-stage">
                <RoomArt />
                <div className="art-chip art-chip--sky">
                  {isNight ? <MoonIcon size={14} /> : <SunIcon size={14} />}
                  <span>{isNight ? '窗外 · 夜里' : '窗外 · 白天'}</span>
                </div>
                <div className={`art-chip art-chip--lamp${lightsOn ? ' is-on' : ''}`}>
                  <i aria-hidden="true" />
                  <span>{lightsOn ? '台灯亮着' : '台灯关了'}</span>
                </div>
              </div>
            </div>
            <p className="hero-note" aria-live="polite">
              {lightsOn ? '灯亮着的时候，屋子好像会轻轻呼吸。' : '灯关了，窗外的光还替你留着。'}
            </p>
            <div className="hero-visual__bar">
              <span className="hero-visual__caption">四号房 · 书桌的一角</span>
              <button
                type="button"
                className={`art-toggle${lightsOn ? ' is-on' : ''}`}
                aria-pressed={lightsOn}
                onClick={() => setLightsOn((v) => !v)}
              >
                <LampIcon size={15} />
                {lightsOn ? '关掉台灯试试' : '重新把灯点亮'}
              </button>
            </div>
          </div>
        </section>

        <div className="ticker" aria-hidden="true">
          <div className="ticker__track">
            {[0, 1].map((half) => (
              <div className="ticker__half" key={half}>
                {TICKER.map((word) => (
                  <span className="ticker__item" key={`${half}-${word}`}>
                    {word}
                    <i>✦</i>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section className="section features" id="room" aria-labelledby="features-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">WHAT&apos;S IN THE ROOM</p>
              <h2 id="features-title">
                一间很小的房间，
                <br />
                装得下你一整个晚上。
              </h2>
            </div>
            <p className="section-head__desc">
              它不吵，也不急着让你变好。只是在你想停一会儿的时候，亮着一盏暖黄的灯，窗外下一点雨，桌上的本子还翻开着。
            </p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f) => {
              const Icon = f.Icon;
              return (
                <article className="feature-card" key={f.no}>
                  <div className="feature-card__top">
                    <span className="feature-card__no">{f.no}</span>
                    <span className="feature-card__icon">
                      <Icon size={22} />
                    </span>
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                  <div className="feature-card__tags">
                    {f.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="inside" id="inside" aria-labelledby="inside-title">
          <div className="inside__inner">
            <div className="inside__intro">
              <p className="eyebrow eyebrow--light">FOUR VIEWS · ONE ROOM</p>
              <h2 id="inside-title">
                换个角度，
                <br />
                看看这间房。
              </h2>
              <p>拖一拖，转一转。四个机位会平滑地走到你身边，想自己动手的时候，镜头会马上把方向还给你。</p>
              <a href="#inside-views" className="inside__arrow" aria-label="查看四个机位">
                <span>四个机位</span>
                <i>
                  <ArrowRightIcon size={16} />
                </i>
              </a>
            </div>
            <div className="view-list" id="inside-views">
              {VIEWS.map((v) => (
                <article className="view-row" key={v.no}>
                  <span className="view-row__no">{v.no}</span>
                  <div className="view-row__copy">
                    <h3>
                      {v.title}
                      <em>{v.en}</em>
                    </h3>
                    <p>{v.body}</p>
                  </div>
                  <span className="view-row__key" aria-hidden="true">
                    按 {v.key}
                  </span>
                </article>
              ))}
              <Link to="/room" className="btn-light inside__cta">
                自己走进去看看
                <span className="btn-main__icon">
                  <ArrowRightIcon size={17} />
                </span>
              </Link>
            </div>
          </div>
        </section>

        <section className="quiet" id="rituals" aria-labelledby="quiet-title">
          <div className="quiet__inner">
            <div className="quiet__mark" aria-hidden="true">
              <SparkIcon size={24} />
            </div>
            <blockquote id="quiet-title">
              <span className="quiet__quote">“</span>
              房间不问你今天做了多少，
              <br />
              它只负责在你回来的时候，还亮着。
              <span className="quiet__quote quiet__quote--end">”</span>
            </blockquote>
            <p className="quiet__by">—— 留灯 · 住在四号房的一句话</p>
            <div className="quiet__notes">
              {QUIET_NOTES.map((n) => {
                const Icon = n.Icon;
                return (
                  <article className="quiet-note" key={n.title}>
                    <span className="quiet-note__icon">
                      <Icon size={19} />
                    </span>
                    <h3>{n.title}</h3>
                    <p>{n.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-foot__inner">
          <div className="site-foot__brand">
            <Link to="/" className="mast__brand mast__brand--light" aria-label="留灯 · 首页">
              <span className="mast__mark mast__mark--light" aria-hidden="true">
                <LampIcon size={19} />
              </span>
              <span className="mast__name mast__name--light">
                留灯<em>四号房</em>
              </span>
            </Link>
            <p>给还没睡的人，留一间不催你的小屋。它在浏览器里，也在你回家的那条路上。</p>
          </div>
          <div className="site-foot__col">
            <h4>房间里</h4>
            <Link to="/room">走进四号房</Link>
            <a href="#room">房间里有什么</a>
            <a href="#inside">四个角落</a>
            <a href="#rituals">今晚的小事</a>
          </div>
          <div className="site-foot__col site-foot__col--privacy">
            <h4>
              <LockIcon size={14} /> 关于你的东西
            </h4>
            <p>
              不用账户，也不会上传。手记、时间胶囊和成长记录都留在本浏览器的 IndexedDB 里；换设备前，记得在房间的「主人菜单」里导出一份 JSON 备份。
            </p>
          </div>
        </div>
        <div className="site-foot__base">
          <span>© {now.getFullYear()} 留灯 · 四号房</span>
          <span className="site-foot__motto">
            <ShelfIcon size={14} /> 在浏览器里，为你留了一盏灯。
          </span>
        </div>
      </footer>
    </div>
  );
}
