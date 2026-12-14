// Fixed seed keeps the forest stable across rerenders.
function forest(count: number, offset: number, height: number, shade: string, phase: number) {
  let seed = 137 + phase
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const level = (x: number) =>
    offset + 35 * Math.sin(x / 170 + phase) + 8 * Math.cos(x / 64) - Math.max(0, x - 690) * 0.26
  const points = Array.from({ length: 101 }, (_, i) => i * 11 + ',' + level(i * 11))
  return (
    <g fill={shade}>
      <polygon points={points.join(' ') + ' 1100,360 0,360'} />
      {Array.from({ length: count }, (_, i) => {
        const x = ((i + rand()) / count) * 1100,
          y = level(x),
          h = (0.12 + rand() ** 2) * height
        return (
          <use
            key={i}
            href="#fir"
            transform={'translate(' + x + ' ' + (y + 6) + ') scale(' + h / 100 + ')'}
          />
        )
      })}
    </g>
  )
}
const art = (
  <svg viewBox="0 0 1100 360" preserveAspectRatio="xMidYMid slice" role="presentation">
    <defs>
      <linearGradient id="sky" x2="0.05" y2="1">
        <stop stopColor="#526950" />
        <stop offset=".58" stopColor="#dee99b" />
        <stop offset="1" stopColor="#e4ec93" />
      </linearGradient>
      <radialGradient id="halo">
        <stop stopColor="#ffffba" stopOpacity=".84" />
        <stop offset="1" stopColor="#ebff81" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="slope" x2="0" y2="1">
        <stop stopColor="#465d46" />
        <stop offset="1" stopColor="#a1af64" />
      </linearGradient>
      <path
        id="fir"
        d="M-1 0v-12l-18 2 6-7-8 1 11-11-8 2 9-12-6 2 8-13-6 3 6-12-4 2 6-13-4 3 6-16-2 1 5-20 5 21-2-2 5 15-3-2 6 13-4-1 6 11-5-2 7 12-6-2 9 12-7-2 9 12-8-3 6 9-17-3v12Z"
      />
    </defs>
    <rect width="1100" height="360" fill="url(#sky)" />
    <circle cx="775" cy="147" r="290" fill="url(#halo)" />
    <circle cx="775" cy="147" r="82" fill="#edff99" />
    <g fill="none" stroke="#f8ffd0" opacity=".22">
      {[110, 144, 185, 234, 292, 359].map((r) => (
        <circle key={r} cx="775" cy="147" r={r} />
      ))}
    </g>
    <path
      fill="#92a366"
      d="M220 180 480 74l50 18 42-7 58 31 16-2 81 49 14-9 22 2 40-24 13 1 38-27 21 3 36-21 72-40 117 30v282H200Z"
    />
    <path
      fill="#768f58"
      d="M1100 26 1050 51 987 54 948 96 918 91 856 137 790 155 722 203 670 209 570 278 1100 360Z"
    />
    <path
      fill="url(#slope)"
      d="M0 0H330L480 69 518 57 536 72 551 73 624 143 642 147 718 197 802 234 1100 275V360H0Z"
    />
    <path
      fill="#b9c877"
      opacity=".5"
      d="M518 57 536 72 551 73 624 143 642 147 718 197 619 151 574 121 552 110 533 86 542 108 507 79 472 97Z"
    />
    <path
      fill="#435e46"
      d="M1100 13 1045 56 1001 78 972 115 938 116 905 146 827 174 775 218 665 263 596 282 1100 350Z"
    />
    <path fill="#304e3e" d="M163 60 458 121 552 163 585 169 644 201 680 211 761 254 953 320 0 360Z" />
    {forest(250, 254, 26, '#274637', 2)}
    {forest(180, 296, 53, '#172f27', 1)}
    {forest(110, 346, 110, '#0e201c', 0)}
    <g fill="#091613">
      <use href="#fir" transform="translate(1075 287) scale(2.65)" />
      <use href="#fir" transform="translate(1018 321) scale(2.2)" />
      <use href="#fir" transform="translate(934 344) scale(1.6)" />
    </g>
    <g fill="none" stroke="#273d2d" strokeWidth="2" strokeLinecap="round">
      <path d="M642 62q9-2 15 5 3-9 13-11M688 88q5-1 10 3 3-6 9-6M616 86q5 0 8 3 4-5 10-6" />
    </g>
  </svg>
)
export function Landscape() {
  return (
    <div aria-hidden className="landscape">
      {art}
    </div>
  )
}
