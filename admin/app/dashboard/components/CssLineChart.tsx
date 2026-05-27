type LineData = { label: string; value: number }[];

type Props = {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  formatValue?: (v: number) => string;
  showDots?: boolean;
  gradient?: boolean;
};

export default function CssLineChart({
  data,
  height = 200,
  color = "#005C99",
  formatValue,
  showDots = true,
  gradient = true,
}: Props) {
  if (data.length === 0) return null;

  const w = 100;
  const h = 100;
  const padL = 4;
  const padR = 4;
  const padT = 6;
  const padB = 12;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const points = data.map((d, i) => {
    const x = padL + (i / (data.length - 1)) * innerW;
    const y = padT + innerH - (d.value / maxVal) * innerH;
    return `${x},${y}`;
  });

  const linePath = points.map((p, i) => (i === 0 ? `M${p}` : `L${p}`)).join(" ");
  const areaPath = `${linePath} L${padL + innerW},${padT + innerH} L${padL},${padT + innerH} Z`;

  return (
    <div className="relative" style={{ height: `${height}px` }}>
      {/* Y-axis labels */}
      <div className="absolute left-0 top-0 bottom-0 w-10 flex flex-col justify-between text-[10px] font-label text-on-surface-variant/60 select-none">
        <span>{formatValue ? formatValue(maxVal) : maxVal}</span>
        <span>{formatValue ? formatValue(Math.round(maxVal / 2)) : Math.round(maxVal / 2)}</span>
        <span>0</span>
      </div>

      {/* SVG Chart */}
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        style={{ marginLeft: "40px", width: "calc(100% - 40px)" }}
      >
        {/* Grid lines */}
        <line x1={padL} y1={padT} x2={padL + innerW} y2={padT} stroke="currentColor" strokeOpacity={0.06} strokeWidth={0.3} />
        <line x1={padL} y1={padT + innerH / 2} x2={padL + innerW} y2={padT + innerH / 2} stroke="currentColor" strokeOpacity={0.06} strokeWidth={0.3} />
        <line x1={padL} y1={padT + innerH} x2={padL + innerW} y2={padT + innerH} stroke="currentColor" strokeOpacity={0.06} strokeWidth={0.3} />

        {/* Area fill */}
        {gradient && (
          <>
            <defs>
              <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#lineGrad)" />
          </>
        )}

        {/* Line */}
        <path d={linePath} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />

        {/* Dots */}
        {showDots &&
          points.map((p, i) => {
            const [cx, cy] = p.split(",");
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={2.5} fill="white" stroke={color} strokeWidth={1.2} />
                <circle cx={cx} cy={cy} r={1.2} fill={color} />
              </g>
            );
          })}
      </svg>

      {/* X-axis labels */}
      <div
        className="flex justify-between text-[10px] font-label text-on-surface-variant/60 select-none px-1"
        style={{ marginLeft: "40px", width: "calc(100% - 40px)" }}
      >
        {data.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}
